terraform {
  required_providers {
    # AWS by default reads env variables in the executing environment
    # AWS when doing this will look for a access key
    # You can use assume roles with IAM if you have a beta working on the terraform
    aws = {
      source = "hashicorp/aws"
      version = "~> 5.92"
    }
  }
  required_version = ">= 1.2"
}
