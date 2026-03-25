locals {
  synthetic_checks_api = csvdecode(file("../data/api-checks.csv"))
}

resource "grafana_synthetic_monitoring_check" "synthetic_checks_api" {
  for_each = { for check in local.synthetic_checks_api : check.job => check }

  job       = each.value.job
  target    = each.value.target
  enabled   = each.value.enabled == "true"
  frequency = tonumber(each.value.frequency_ms)
  timeout   = var.api_timeout_ms
  probes    = [var.probe_region_id]
  labels = {
    app_name    = each.value.application
    environment = var.environment
    github      = each.value.github
    runbook     = each.value.runbook
    team        = each.value.team
    managed_by  = "terraform"
  }
  settings {
    http {
      method = "GET"
      valid_status_codes = [
        200,
        201,
      ]
    }
  }
  lifecycle {
    create_before_destroy = true
  }
}
