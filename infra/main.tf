terraform {
  required_providers {
    # AWS provider uses the AWS SDK credential chain by default
    # You can use assume roles with IAM if you are a beta working on the servers
    aws = {
      source = "hashicorp/aws"
      version = "~> 5.92"
    }
  }
  required_version = ">= 1.2"
}

resource "aws_instance" "app" {
  # hmmmmmm, idk bro
}
