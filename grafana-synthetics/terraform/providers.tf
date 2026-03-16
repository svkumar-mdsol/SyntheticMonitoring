terraform {
  required_version = ">= 1.0"
  
  required_providers {
    grafana = {
      source  = "grafana/grafana"
      version = "~> 3.0"
    }
  }
}

# Grafana Provider Configuration
provider "grafana" {
  url             = var.grafana_url
  auth            = var.grafana_api_key
  sm_url          = var.grafana_sm_api_url
  sm_access_token = var.grafana_sm_api_key
}

