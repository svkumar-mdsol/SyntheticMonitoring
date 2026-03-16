# Terraform Backend Configuration
# Currently using local state - S3 backend can be configured later if needed

terraform {
  # Uncomment and configure for S3 backend:
  # backend "s3" {
  #   bucket = "your-terraform-state-bucket"
  #   key    = "grafana-synthetics/terraform.tfstate"
  #   region = "us-east-1"
  # }
}