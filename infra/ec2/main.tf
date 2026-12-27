terraform {
  required_providers {
    # AWS provider uses the AWS SDK credential chain by default
    # You can use assume roles with IAM if you are a beta working on the servers
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.92"
    }
  }
  required_version = ">= 1.2"
}

provider "aws" {
  region = "eu-west-1" # Just the region
}

# ami = Amazon Machine Image, basically the OS image + shit loads of other goated software
data "aws_ami" "ubuntu" {
  most_recent = true

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }

  owners = ["099720109477"] # Canonical
}

# A stable public IP: the API Gateway integration URL embeds it, so it must not
# change when the instance is stopped/started or replaced.
resource "aws_eip" "backend" {
  domain = "vpc"

  tags = {
    Name = "zekron-backend"
  }
}

# TODO: make the API gateway
# TODO: Consider factoring variables and versions into seperate terraform files
