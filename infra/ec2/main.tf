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

# API Gateway's published IP ranges for this region, so the security group can
# allow :3000 from API Gateway without opening it to the whole internet.
data "aws_ip_ranges" "api_gateway" {
  regions  = [var.aws_region]
  services = ["api_gateway"]
}

resource "aws_security_group" "backend" {
  name        = "zekron-backend"
  description = "Zekron backend API, reachable from API Gateway"

  ingress {
    description      = "Backend API from API Gateway"
    from_port        = 3000
    to_port          = 3000
    protocol         = "tcp"
    cidr_blocks      = data.aws_ip_ranges.api_gateway.cidr_blocks
    ipv6_cidr_blocks = data.aws_ip_ranges.api_gateway.ipv6_cidr_blocks
  }

  # The instance still needs outbound access (Docker pull, AWS APIs, etc.).
  egress {
    from_port        = 0
    to_port          = 0
    protocol         = "-1"
    cidr_blocks      = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  tags = {
    Name = "zekron-backend"
  }
}

resource "aws_instance" "backend" {
  ami           = data.aws_ami.ubuntu.id
  instance_type = var.instance_type # The actual hardware spec

  vpc_security_group_ids = [aws_security_group.backend.id]
  iam_instance_profile   = aws_iam_instance_profile.backend.name

  user_data = file("${path.module}/cloud-init.yaml")

  root_block_device {
    volume_size = 30
    volume_type = "gp3"
  }

  tags = {
    Name = "zekron-backend"
  }
}

resource "aws_eip_association" "backend" {
  instance_id   = aws_instance.backend.id
  allocation_id = aws_eip.backend.id
}

resource "aws_api_gateway_rest_api" "zekron" {
  name = "zekron-api"

  # REST APIs treat responses as text unless the content type is listed here.
  # The clip endpoint returns an MP4, so it must pass through as binary.
  binary_media_types = ["video/mp4"]

  body = jsonencode({
    openapi = "3.0.1"

    info = {
      title   = "Zekron API"
      version = "1.0"
    }

    paths = {
      "/{proxy+}" = {
        x-amazon-apigateway-any-method = {
          parameters = [
            {
              name     = "proxy"
              in       = "path"
              required = true
              schema = {
                type = "string"
              }
            }
          ]

          x-amazon-apigateway-integration = {
            # The method API Gateway sends to the backend. ANY forwards whatever
            # the client used (GET, POST, ...) instead of forcing GET.
            httpMethod          = "ANY"
            type                = "HTTP_PROXY"
            connectionType      = "INTERNET"
            uri                 = "http://${aws_eip.backend.public_ip}:3000/{proxy}"
            timeoutMilliseconds = 29000

            # Map the greedy path parameter into the integration URI. Without
            # this, API Gateway sends the literal "{proxy}" and returns 500.
            requestParameters = {
              "integration.request.path.proxy" = "method.request.path.proxy"
            }
          }
        }
      }
    }
  })

  endpoint_configuration {
    types = ["REGIONAL"]
  }

  tags = {
    Project     = "Zekron"
    Environment = "Production"
    ManagedBy   = "Terraform"
  }
}

# An API Gateway REST API definition isn't callable until it's deployed to a stage.
resource "aws_api_gateway_deployment" "zekron" {
  rest_api_id = aws_api_gateway_rest_api.zekron.id

  triggers = {
    redeployment = sha1(jsonencode([
      aws_api_gateway_rest_api.zekron.body,
      aws_api_gateway_rest_api.zekron.binary_media_types
    ]))
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_api_gateway_stage" "zekron" {
  rest_api_id   = aws_api_gateway_rest_api.zekron.id
  deployment_id = aws_api_gateway_deployment.zekron.id
  stage_name    = "prod"
}

output "api_invoke_url" {
  value = aws_api_gateway_stage.zekron.invoke_url
}

output "instance_id" {
  value = aws_instance.backend.id
}

output "media_bucket_name" {
  value = aws_s3_bucket.media_bucket.bucket
}

data "aws_caller_identity" "current" {}

resource "aws_s3_bucket" "media_bucket" {
  bucket        = "zekron-media-${data.aws_caller_identity.current.account_id}"
  force_destroy = true
  tags = {
    Name        = "zekron-media"
    Environment = "prod"
  }
}

resource "aws_s3_bucket_public_access_block" "media" {
  bucket                  = aws_s3_bucket.media_bucket.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "media" {
  bucket = aws_s3_bucket.media_bucket.id
  versioning_configuration { status = "Enabled" }
}


