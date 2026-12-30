# Zekron EC2 deployment

One EC2 running Docker Compose (backend + Redis), with media and the compose file in S3. API Gateway sits in front; GitHub Actions deploys via SSM. The frontend is deployed separately on Vercel.

Run commands from the repo root unless a `cd` says otherwise. Default region is `eu-west-1`.

## Environment variables

Set these in the shell only when the table says so:

| Where | Variable | When |
| --- | --- | --- |
| shell | `AWS_REGION=eu-west-1` | before any `aws` command (must match Terraform's region) |
| shell | `AWS_PROFILE` | only if you are not using the default AWS CLI profile |
| shell | `GHCR_TOKEN` | only for `docker login ghcr.io`; a PAT with `write:packages` |
| Vercel | `NEXT_PUBLIC_BACKEND_URL` | set to `terraform output -raw api_invoke_url` (includes `/prod`) |
| GitHub secret | `AWS_ROLE_ARN` | workflow assumes this role |
| GitHub secret | `INSTANCE_ID` | workflow targets this instance |
| GitHub secret | `S3_BUCKET` | bucket the workflow deploys from |

Prerequisites: authenticated AWS CLI (for Terraform and `aws` commands), Docker, Terraform >= 1.2, and episodes in `backend/media/<show>/<season>/<episode-file>`.

## First-time deploy

### 1. Create the AWS resources

```bash
export AWS_REGION=eu-west-1
cd infra/EC2
terraform init
terraform apply

INSTANCE_ID=$(terraform output -raw instance_id)
ROLE_ARN=$(terraform output -raw github_deploy_role_arn)
BUCKET=$(terraform output -raw media_bucket_name)
API_URL=$(terraform output -raw api_invoke_url)
```

Terraform launches the EC2; cloud-init installs Docker, the compose plugin and AWS CLI. Wait until the instance is managed by SSM (about 1-2 minutes):

```bash
aws ssm describe-instance-information --region "$AWS_REGION" \
  --query 'InstanceInformationList[].{Id:InstanceId,Status:PingStatus}' --output table
```

### 2. Build and push the backend image

```bash
cd ../..
export GHCR_TOKEN=...   # PAT with write:packages; only needed for this step
echo "$GHCR_TOKEN" | docker login ghcr.io -u s9oon --password-stdin
docker build -t ghcr.io/s9oon/zekron:latest backend
docker push ghcr.io/s9oon/zekron:latest
```

Make the GHCR package public (GitHub -> Packages -> zekron -> Package settings -> Change visibility), otherwise the instance cannot pull it. If you keep it private, log in once on the instance through SSM before deploying.

### 3. Upload media and the compose file to S3

```bash
aws s3 sync backend/media "s3://$BUCKET/episodes/" --region "$AWS_REGION"
aws s3 cp infra/EC2/docker-compose.yml "s3://$BUCKET/deploy/docker-compose.yml" --region "$AWS_REGION"
```

### 4. Add the GitHub Actions secrets

Repo -> Settings -> Secrets and variables -> Actions -> New repository secret:

| Name | Value |
| --- | --- |
| `AWS_ROLE_ARN` | output of `terraform output -raw github_deploy_role_arn` |
| `INSTANCE_ID` | output of `terraform output -raw instance_id` |
| `S3_BUCKET` | output of `terraform output -raw media_bucket_name` |

The values are the **actual ARN / instance ID / bucket name**, not the literal `$ROLE_ARN`, `$INSTANCE_ID`, `$BUCKET` text. Those dollar names are just shell variables from step 1; the GitHub CLI commands below expand them. If you're using the GitHub UI and lost the shell values, rerun the three `terraform output` commands.

Or with the GitHub CLI:

```bash
gh secret set AWS_ROLE_ARN --repo s9oon/Zekron --body "$ROLE_ARN"
gh secret set INSTANCE_ID --repo s9oon/Zekron --body "$INSTANCE_ID"
gh secret set S3_BUCKET --repo s9oon/Zekron --body "$BUCKET"
```

### 5. Deploy

Run the workflow manually: GitHub -> Actions -> **AWS SSM Deploy** -> **Run workflow**, or:

```bash
gh workflow run "AWS SSM Deploy" --repo s9oon/Zekron
```

It sends one SSM command that downloads `deploy/docker-compose.yml` and `episodes/` from S3 into `/srv/zekron`, then runs `docker compose pull && docker compose up -d`. The job waits for the SSM command and prints its stdout/stderr; a non-`Success` status fails the job.

Check the API (short clip; API Gateway has a 29s/10MB limit):

```bash
curl -sS -D - "$API_URL/api/clip?show=mdud&seconds=5" -o /tmp/clip.mp4
```

Expect HTTP 200, `content-type: video/mp4`, and an `x-clip-id` header.

### 6. Frontend

In the Vercel project, set `NEXT_PUBLIC_BACKEND_URL=$API_URL` and redeploy the frontend. `NEXT_PUBLIC_*` is baked at build time, so a redeploy is required after changing it.

## Updating

If you opened a new shell, reload the values first:

```bash
export AWS_REGION=eu-west-1
INSTANCE_ID=$(terraform -chdir=infra/EC2 output -raw instance_id)
ROLE_ARN=$(terraform -chdir=infra/EC2 output -raw github_deploy_role_arn)
BUCKET=$(terraform -chdir=infra/EC2 output -raw media_bucket_name)
API_URL=$(terraform -chdir=infra/EC2 output -raw api_invoke_url)
```

**Backend code changes**

```bash
export GHCR_TOKEN=...   # only if you need to log in again
echo "$GHCR_TOKEN" | docker login ghcr.io -u s9oon --password-stdin
docker build -t ghcr.io/s9oon/zekron:latest backend
docker push ghcr.io/s9oon/zekron:latest
gh workflow run "AWS SSM Deploy" --repo s9oon/Zekron
```

The workflow always re-fetches compose and media from S3, so code, compose and media changes all go through the same deploy.

**Compose file changes**

```bash
aws s3 cp infra/EC2/docker-compose.yml "s3://$BUCKET/deploy/docker-compose.yml" --region "$AWS_REGION"
gh workflow run "AWS SSM Deploy" --repo s9oon/Zekron
```

**Media changes**

```bash
aws s3 sync backend/media "s3://$BUCKET/episodes/" --region "$AWS_REGION"
cd backend
npm run generate:library    # updates ../shared/library.generated.ts
cd ..
git add shared/library.generated.ts
git commit -m "Update media library"
git push
gh workflow run "AWS SSM Deploy" --repo s9oon/Zekron
```

Pushing `shared/library.generated.ts` makes Vercel rebuild the frontend so the show/season/episode dropdowns include the new media. S3 is the source of truth: the workflow runs `aws s3 sync ... --delete` over `/srv/zekron/episodes`, so do not run a deploy before uploading the episodes you want.

**Terraform changes**

```bash
cd infra/EC2
terraform apply
```

`cloud-init.yaml` only runs when the instance is *created*. If you change it and need it to run on the current instance, replace it deliberately (this destroys the instance; media lives in S3, and the workflow re-fetches compose/media):

```bash
terraform apply -replace=aws_instance.backend
```

Then run the deploy workflow once the replacement is SSM-managed again.

If you change the AWS region, update `variables.tf` and the hardcoded `eu-west-1` values in `.github/workflows/deploy.yml`, then recreate the stack.

## Destroy everything

From the repo root:

```bash
cd infra/EC2
terraform destroy
```

This removes everything Terraform created: the EC2 instance (and its 30 GB EBS disk), EIP, security group, API Gateway REST API and stage, S3 bucket, IAM roles/policies/instance profile, and the GitHub OIDC provider. It asks for confirmation; `terraform destroy -auto-approve` skips it.

The S3 bucket has `force_destroy = true`, so **all objects in it (media and compose files) are deleted automatically**; no separate `aws s3 rb` needed. This is irreversible.

Check nothing is left:

```bash
aws s3api list-buckets --query 'Buckets[].Name' --output text
aws apigateway get-rest-apis --region eu-west-1 --query 'items[].name' --output text
aws ec2 describe-instances --region eu-west-1 \
  --filters 'Name=tag:Name,Values=zekron-backend' \
  --query 'Reservations[].Instances[].InstanceId' --output text
```

Terraform does not delete things outside its state: GitHub Actions secrets, Vercel environment/frontend, and GHCR images (including the old `zekron-backend` package) remain. Those are safe to remove manually; local shell environment variables disappear with the shell.
