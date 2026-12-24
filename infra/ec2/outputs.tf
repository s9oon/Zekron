output "instance_id" {
  value = aws_instance.backend.id
}

output "public_ip" {
  value = aws_eip.backend.public_ip
}

output "health_url" {
  value = "http://${aws_eip.backend.public_ip}:3000/api/health"
}

output "ssm_session" {
  value = "aws ssm start-session --target ${aws_instance.backend.id}"
}

output "media_bucket" {
  value = aws_s3_bucket.media.bucket
}

output "media_upload_hint" {
  value = "aws s3 sync backend/episodes s3://${aws_s3_bucket.media.bucket}/episodes"
}

output "api_base_url" {
  value = local.api_base_url
}

output "api_health_url" {
  value = "${local.api_base_url}/api/health"
}

locals {
  api_base_url = "https://${aws_api_gateway_rest_api.backend.id}.execute-api.${var.aws_region}.amazonaws.com/${aws_api_gateway_stage.prod.stage_name}"
}
