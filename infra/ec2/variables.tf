variable "aws_region" {
  description = "AWS region to deploy into."
  type        = string
  default     = "eu-west-1"
}

variable "instance_type" {
  description = "EC2 instance type. ffmpeg re-encodes clips, so t3.small is the floor."
  type        = string
  default     = "t3.small"
}

variable "root_volume_size" {
  description = "Root EBS volume size in GiB (OS + image + episode files)."
  type        = number
  default     = 30
}

variable "key_name" {
  description = "Existing EC2 key pair name, used for scp. Empty means SSM-only access."
  type        = string
  default     = ""
}

variable "ssh_cidr" {
  description = "CIDR allowed to SSH, e.g. 203.0.113.5/32. Empty keeps port 22 closed."
  type        = string
  default     = ""
}

variable "backend_image" {
  description = "Container image to pull and run at boot. Empty installs Docker only."
  type        = string
  default     = ""
}

variable "subnet_id" {
  description = "Subnet to launch into. Empty uses the default VPC."
  type        = string
  default     = ""
}

variable "ami_id" {
  description = "AMI to use. Empty resolves the latest AL2023 via SSM; set for accounts where that lookup is denied."
  type        = string
  default     = ""
}

variable "media_bucket_name" {
  description = "S3 bucket for episode files. Empty uses zekron-media-<account-id>."
  type        = string
  default     = ""
}
