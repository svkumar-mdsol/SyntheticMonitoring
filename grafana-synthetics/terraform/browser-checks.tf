locals {
  synthetic_checks_browser = csvdecode(file("../data/browser-checks.csv"))
}

resource "grafana_synthetic_monitoring_check" "synthetic_checks_http" {
  for_each = { for check in local.synthetic_checks_browser : check.job => check }

  job       = each.value.job
  target    = each.value.target
  enabled   = each.value.enabled == "true"
  frequency = tonumber(each.value.frequency_ms)
  timeout   = tonumber(each.value.timeout_ms)
  probes    = [tonumber(each.value.probe_region_id)]
  labels = {
    app_name    = each.value.application
    environment = each.value.environment
    github      = each.value.github
    runbook     = each.value.runbook
    team        = each.value.team
    managed_by  = "terraform"
  }
  settings {
    browser {
      script = file(each.value.script_path)
    }
  }
  lifecycle {
    create_before_destroy = true
  }
}
