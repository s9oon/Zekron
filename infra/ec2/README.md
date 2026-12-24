# EC2 deployment (single instance)

One EC2 box running Docker + the backend image. Episode files live in S3 and
are synced to the instance's EBS volume on every boot.

## Cost (eu-west-1, on-demand, approximate)

| Item | Monthly |
|---|---|
| t3.small | ~$15 |
| 30 GB gp3 | ~$2.60 |
| Elastic IP | ~$3.65 |
| **Total** | **~$22** |

`t3.medium` (~$30) makes 30–60 s clips noticeably faster.

## 1. Apply

```powershell
cd infra/ec2
terraform init
terraform apply
```

Useful variables:

| Variable | Default | Notes |
|---|---|---|
| `instance_type` | `t3.small` | `t3.medium` for faster encoding |
| `root_volume_size` | `30` | OS + image + ~6 GB media |
| `key_name` | `""` | set to an existing key pair to allow scp |
| `ssh_cidr` | `""` | e.g. `203.0.113.5/32`; empty = no SSH |
| `backend_image` | `""` | image to pull/run at boot; empty = Docker only |
| `subnet_id` | `""` | empty = default VPC |
| `media_bucket_name` | `""` | empty = `zekron-media-<account-id>` |

Example with SSH from your current IP and an image:

```powershell
terraform apply `
  -var="key_name=my-key" `
  -var="ssh_cidr=$((Invoke-RestMethod https://api.ipify.org).Trim())/32" `
  -var="backend_image=<dockerhub-user>/zekron-backend:latest"
```

## 2. Upload the episodes

Upload once to the media bucket (created by `terraform apply`):

```powershell
aws s3 sync backend/episodes s3://<media_bucket>/episodes
```

On every boot the instance runs `aws s3 sync s3://<bucket>/episodes /srv/zekron/episodes`
using its read-only IAM role. To re-sync without rebooting:

```powershell
aws ssm send-command --instance-ids <instance_id> `
  --document-name AWS-RunShellScript `
  --parameters commands='aws s3 sync s3://<media_bucket>/episodes /srv/zekron/episodes --delete'
```

The backend rescans the folder per request, so no restart is needed after upload.

## 3. Run the backend (if `backend_image` was empty)

```bash
docker run -d --name zekron-backend --restart unless-stopped \
  -p 3000:3000 \
  -e EPISODES_DIR=/media \
  -v /srv/zekron/episodes:/media:ro \
  <image>
```

## 4. Verify

```powershell
curl.exe http://<public_ip>:3000/api/health
```

Expect `{"status":"ok","episodes":24,...,"ffmpeg":true}`.

## 5. Front the API with HTTPS

The instance serves plain HTTP on 3000. Put API Gateway (HTTP API, `$default`
route, HTTP_PROXY integration) or a Cloudflare Tunnel in front, then point the
frontend's `BACKEND_URL` at the HTTPS endpoint.

## Access without SSH

```powershell
aws ssm start-session --target <instance_id>
```

Requires the AWS CLI and the SSM agent (included in Amazon Linux 2023).

## Destroy

```powershell
terraform destroy
```
