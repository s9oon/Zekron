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

# EKS is AWS's Elastic Kubernetes Service, it's really good so use it fam
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 20.0"

  cluster_name    = "my-cluster"
  cluster_version = "1.31"

  # More configuration here
}

# VPC (Virtual Private Cloud), defines the isolated network environment for our EKS infrastructure.
module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 6.0"

  # Need to define private public subnets, idk what intra subnets are tbh
  #
  # Also needa define the NAT gateway and shit, that is if im using it
  # It isn't free however, it costs a bit extra (0.045$ hourly...)
}
