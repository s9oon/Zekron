# Create the OIDC identity provider
resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

# Create a IAM role that trusts github
resource "aws_iam_role" "github_deploy" {
  name = "zekron-github-deploy"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Federated = aws_iam_openid_connect_provider.github.arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          # LOOK it's my repo, this is where we declare who is allowed to assume the role "token.actions.githubusercontent.com:sub"
          # And if you check github actions, you'll spot that we assume the role "token.actions.githubusercontent.com:sub"
          # You may not see it directly since we hide it as a secret
          # YOU GET IT NOW???
          "token.actions.githubusercontent.com:sub" = "repo:s9oon/Zekron:ref:refs/heads/main"
        }
      }
    }]
  })
}

# Actually give the IAM role perms bro
resource "aws_iam_role_policy" "github_deploy_ssm" {
  name = "zekron-github-deploy-ssm"
  role = aws_iam_role.github_deploy.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = ["ssm:SendCommand"]
        Resource = [
          "arn:aws:ssm:eu-west-1::document/AWS-RunShellScript",
          "arn:aws:ec2:eu-west-1:${data.aws_caller_identity.current.account_id}:instance/<INSTANCE_ID>"
        ]
      },
      {
        Effect   = "Allow"
        Action   = ["ssm:GetCommandInvocation"]
        Resource = "*"
      }
    ]
  })
}

output "github_deploy_role_arn" {
  value = aws_iam_role.github_deploy.arn
}

# TODO: Same as the main.tf, but we probably should factor out variables and version into they're own file
