# Synthetic Check Outputs
output "synthetic_checks" {
  description = "Details of created synthetic checks"
  value = {
    for name, check in grafana_synthetic_monitoring_check.synthetic_checks : name => {
      id        = check.id
      job       = check.job
      target    = check.target
      frequency = check.frequency
      timeout   = check.timeout
      enabled   = check.enabled
      probes    = check.probes
    }
  }
}

output "synthetic_check_ids" {
  description = "IDs of all synthetic monitoring checks"
  value       = { for name, check in grafana_synthetic_monitoring_check.synthetic_checks : name => check.id }
}

output "synthetic_check_jobs" {
  description = "Job names of all synthetic monitoring checks"
  value       = { for name, check in grafana_synthetic_monitoring_check.synthetic_checks : name => check.job }
}

# Configuration Summary
output "monitoring_summary" {
  description = "Summary of monitoring configuration"
  value = {
    checks_created    = length(grafana_synthetic_monitoring_check.synthetic_checks)
    frequency_minutes = var.frequency_ms / 60000
    timeout_minutes   = var.timeout_ms / 60000
    probe_region      = var.probe_region_id
    environment       = var.environment
  }
}

# Health Check Information
output "health_check_info" {
  description = "Information for browser health checks and monitoring"
  value = {
    check_names = [for name, check in grafana_synthetic_monitoring_check.synthetic_checks : check.job]
    targets     = [for name, check in grafana_synthetic_monitoring_check.synthetic_checks : check.target]
    labels = {
      for name, check in grafana_synthetic_monitoring_check.synthetic_checks : name => check.labels
      for name, check in grafana_synthetic_monitoring_check.synthetic_checks : name => check.labels
    }
  }
}
output "api_health_check_info" {
  description = "Information for API health checks and monitoring"
  value = {
    check_names = [for name, check in grafana_synthetic_monitoring_check.synthetic_checks_api : check.job]
    targets     = [for name, check in grafana_synthetic_monitoring_check.synthetic_checks_api : check.target]
    labels = {
      for name, check in grafana_synthetic_monitoring_check.synthetic_checks_api : name => check.labels
    }
  }
}
