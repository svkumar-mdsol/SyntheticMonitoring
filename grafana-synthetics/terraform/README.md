# Grafana Synthetic Monitoring with Terraform

This Terraform configuration sets up synthetic monitoring in Grafana Cloud for CSA, MHRC, and eUnity applications with automated duplicate detection and comprehensive monitoring.

## Overview

- **Uptime Timeout**: 3 minutes (180,000ms)
- **Execution Region**: Ohio, US (AWS)
- **Execution Frequency**: 5 minutes (300,000ms)
- **Duplicate Prevention**: Automatically detects existing checks to avoid conflicts
- **Scripts Location**: `../scripts/` directory

## Prerequisites

1. **Grafana Cloud Account**: Active Grafana Cloud subscription
2. **API Keys**: Grafana Cloud API key with appropriate permissions
3. **Terraform**: Version >= 1.0
4. **Synthetic Monitoring**: Enabled in your Grafana Cloud stack

## Required Permissions

Your Grafana Cloud API key needs the following permissions:
- Synthetic Monitoring: Admin
- Dashboards: Admin  
- Folders: Admin
- Alerting: Admin

## Quick Start

### 1. Clone and Navigate
```bash
cd grafana-synthetics/terraform
```

### 2. Configure Variables
Create a `terraform.tfvars` file:

```hcl
# Required - Grafana Cloud Configuration
grafana_cloud_api_key         = "your-grafana-cloud-api-key"
grafana_url                   = "https://your-stack.grafana.net"
grafana_stack_id              = "your-stack-id"
grafana_metrics_publisher_key = "your-metrics-publisher-key"
grafana_logs_publisher_key    = "your-logs-publisher-key"
prometheus_datasource_uid     = "your-prometheus-datasource-uid"

# Required - Authentication for Synthetic Tests
csa_password    = "your-csa-password"
mhrc_password   = "your-mhrc-password"
enunity_password = "your-enunity-password"

# Optional - Customize Settings
frequency_ms    = 300000  # 5 minutes
timeout_ms      = 180000  # 3 minutes
probe_region_id = 1       # Ohio, US (AWS)
environment     = "production"
```

### 3. Initialize and Deploy
```bash
# Initialize Terraform
terraform init

# Plan deployment (review changes)
terraform plan

# Apply configuration
terraform apply
```

### 4. Access Monitoring
After deployment, access your monitoring resources:
- **Dashboard**: Output provides direct URL
- **Alerts**: Available in Grafana alerting section
- **Synthetic Monitoring**: Check status in SM section

## Configuration Details

### Synthetic Checks

The configuration creates three synthetic monitoring checks:

| Check | Script | Target | Purpose |
|-------|--------|---------|---------|
| CSA Synthetic Test | `csa-syntheticworkflow.ts` | login.imedidata.com | CSA application monitoring |
| MHRC Synthetic Test | `mhrc-syntheticworkflow.ts` | login.imedidata.com | MHRC application monitoring |
| eUnity Synthetic Test | `enunity-syntheticworkflow.ts` | login.imedidata.com | eUnity application monitoring |

### Duplicate Prevention

The configuration includes intelligent duplicate detection:

```hcl
# Automatically checks existing synthetic checks
data "grafana_synthetic_monitoring_checks" "existing" {
  depends_on = [grafana_synthetic_monitoring_installation.stack_sm_metrics]
}

# Only creates new checks that don't already exist
local {
  new_checks = {
    for name, config in local.synthetic_checks :
    name => config
    if !contains([for check in data.grafana_synthetic_monitoring_checks.existing.checks : check.job], config.job)
  }
}
```

### Resources Created

1. **Synthetic Monitoring Installation**: Enables SM on your stack
2. **Synthetic Checks**: Three monitoring checks with scripts
3. **Alert Rules**: Failure detection and notification
4. **Dashboard**: Visual monitoring interface
5. **Folder**: Organized resource management

## Variables Reference

### Required Variables

| Variable | Type | Description |
|----------|------|-------------|
| `grafana_cloud_api_key` | string (sensitive) | Grafana Cloud API key |
| `grafana_url` | string | Your Grafana instance URL |
| `grafana_stack_id` | string | Grafana Cloud stack ID |
| `grafana_metrics_publisher_key` | string (sensitive) | Metrics publisher key |
| `grafana_logs_publisher_key` | string (sensitive) | Logs publisher key |
| `prometheus_datasource_uid` | string | Prometheus datasource UID |
| `csa_password` | string (sensitive) | CSA authentication password |
| `mhrc_password` | string (sensitive) | MHRC authentication password |
| `enunity_password` | string (sensitive) | eUnity authentication password |

### Optional Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `frequency_ms` | 300000 | Check frequency (5 minutes) |
| `timeout_ms` | 180000 | Check timeout (3 minutes) |
| `probe_region_id` | 1 | Ohio, US (AWS) region |
| `environment` | "production" | Environment designation |

## Outputs

Key outputs after successful deployment:

```hcl
# Access URLs
monitoring_urls = {
  dashboard = "https://your-stack.grafana.net/d/uid/synthetic-monitoring-dashboard"
  alerts = "https://your-stack.grafana.net/alerting/groups"
  synthetic_monitoring = "https://your-stack.grafana.net/monitoring/synthetic-monitoring"
}

# Check details
synthetic_checks = {
  csa-synthetic = { id = "...", job = "CSA Synthetic Test", ... }
  mhrc-synthetic = { id = "...", job = "MHRC Synthetic Test", ... }
  enunity-synthetic = { id = "...", job = "eUnity Synthetic Test", ... }
}
```

## Management Commands

### View Current State
```bash
terraform show
```

### Update Configuration
```bash
terraform plan
terraform apply
```

### Remove Resources
```bash
terraform destroy
```

### Import Existing Resources
If you have existing synthetic checks:
```bash
terraform import grafana_synthetic_monitoring_check.synthetic_checks["csa-synthetic"] <check-id>
```

## File Structure

```
grafana-synthetics/
├── scripts/
│   ├── csa-syntheticworkflow.ts
│   ├── mhrc-syntheticworkflow.ts
│   └── eunity-syntheticworkflow.ts
└── terraform/
    ├── main.tf           # Main configuration
    ├── variables.tf      # Input variables
    ├── outputs.tf        # Output values
    ├── providers.tf      # Provider configuration
    ├── terraform.tfvars  # Your configuration values
    └── README.md         # This file
```

## Troubleshooting

### Common Issues

1. **API Key Permissions**
   ```
   Error: insufficient permissions
   Solution: Ensure API key has Synthetic Monitoring Admin access
   ```

2. **Duplicate Checks**
   ```
   Error: check already exists
   Solution: The configuration handles this automatically, but you can manually remove duplicates
   ```

3. **Script Path Issues**
   ```
   Error: cannot read script file
   Solution: Ensure TypeScript files are in ../scripts/ directory
   ```

4. **Region ID Invalid**
   ```
   Error: invalid probe region
   Solution: Check available regions in your Grafana Cloud instance
   ```

### Getting Help

1. Check Terraform logs: `terraform apply -debug`
2. Verify Grafana Cloud status: Check your stack health
3. Validate API key: Test with Grafana API directly
4. Review script syntax: Ensure TypeScript files are valid

## Security Considerations

- Store sensitive variables in `terraform.tfvars` (excluded from git)
- Use environment variables for CI/CD: `TF_VAR_grafana_cloud_api_key`
- Consider using HashiCorp Vault for secret management
- Regularly rotate API keys and passwords

## Next Steps

1. **State Management**: Configure remote state backend (S3, etc.)
2. **CI/CD Integration**: Automate deployments with GitHub Actions
3. **Monitoring Enhancement**: Add custom metrics and alerts
4. **Script Updates**: Maintain and update synthetic test scripts
5. **Cost Optimization**: Monitor usage and adjust frequencies

## Support

For issues related to:
- **Terraform**: Check Terraform Grafana provider documentation
- **Grafana Cloud**: Contact Grafana support
- **Scripts**: Review K6 browser documentation
- **Infrastructure**: Contact your DevOps team