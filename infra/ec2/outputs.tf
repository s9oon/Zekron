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

output "media_upload_hint" {
  value = "scp -r backend/episodes ec2-user@${aws_eip.backend.public_ip}:/srv/zekron/"
}
