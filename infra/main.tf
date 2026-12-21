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

  name = "deoxys"
  cidr = "10.0.0.0/16"

  azs = ["us-west-2a", "us-west-2b"]

  # Private subnets for EKS worker nodes.
  private_subnets = [
    "10.0.1.0/24",
    "10.0.2.0/24"
  ]

  # Public subnets for internet-facing resources, such as Load Balancers and NAT Gateways.
  public_subnets = [
    "10.0.101.0/24",
    "10.0.102.0/24"
  ]

  # Provision a NAT Gateway in a public subnet for outbound internet access from private subnets.
  enable_nat_gateway = true

  # Use one NAT Gateway across all private subnets to reduce costs.
  single_nat_gateway = true
}
