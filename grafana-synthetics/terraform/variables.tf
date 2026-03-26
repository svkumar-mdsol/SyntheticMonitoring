# Grafana Cloud Configuration
variable "grafana_api_key" {
  description = "Grafana service token for authentication"
  type        = string
  sensitive   = true
}

variable "grafana_sm_api_key" {
  description = "Synthetic Monitoring API key (optional - uses grafana_api_key if not provided)"
  type        = string
  sensitive   = true
  default     = null
}

variable "grafana_url" {
  description = "Grafana instance URL"
  type        = string
  default     = "https://medidatasandbox.grafana.net/"
}

variable "grafana_sm_api_url" {
  description = "Synthetic Monitoring API URL"
  type        = string
  default     = "https://synthetic-monitoring-api-us-east-0.grafana.net"
}

# Synthetic Monitoring Configuration
variable "frequency_ms" {
  description = "Frequency of synthetic checks in milliseconds"
  type        = number
  default     = 1800000 # 30 minutes (1800 seconds * 1000ms)
  validation {
    condition     = var.frequency_ms >= 60000 && var.frequency_ms <= 3600000
    error_message = "Frequency must be between 1 minute (60000ms) and 1 hour (3600000ms)."
  }
}

variable "timeout_ms" {
  description = "Timeout for synthetic browser checks in milliseconds"
  type        = number
  default     = 180000 # 3 minutes
  validation {
    condition     = var.timeout_ms >= 1000 && var.timeout_ms <= 180000
    error_message = "Timeout must be between 1 second (1000ms) and 3 minutes (180000ms)."
  }
}

variable "api_timeout_ms" {
  description = "Timeout for synthetic api checks in milliseconds"
  type        = number
  default     = 60000 # 1 minute
  validation {
    condition     = var.api_timeout_ms >= 1000 && var.api_timeout_ms <= 600000
    error_message = "Timeout must be between 1 second (1000ms) and 1 min (60000ms)."
  }
}

variable "probe_region_id" {
  description = "Probe region ID for synthetic monitoring"
  type        = number
  default     = 19 # Ohio, US (AWS) - based on your import
}

# Environment and Deployment Configuration
variable "environment" {
  description = "Environment name (dev, staging, production)"
  type        = string
  default     = "production"
  validation {
    condition     = contains(["dev", "staging", "production"], var.environment)
    error_message = "Environment must be one of: dev, staging, production."
  }
}
