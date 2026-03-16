# Grafana Synthetic Monitoring for Medidata Applications

This project manages synthetic monitoring checks for Medidata applications using Grafana Cloud Synthetic Monitoring.

## Overview

The synthetic monitoring setup includes browser-based checks for:
- **CSA (Clinical Study Administration)** - csa-syntheticworkflow
- **MHRC (Medical Health Record Connection)** - mhrc-syntheticworkflow  
- **eUnity** - eunity-syntheticworkflow

All checks run hourly (3600000ms) and perform end-to-end user journeys including login, navigation, and core functionality testing.

## Project Structure

```
grafana-synthetics/
├── scripts/                          # TypeScript browser scripts
│   ├── csa-syntheticworkflow.ts      # CSA application test
│   ├── mhrc-syntheticworkflow.ts     # MHRC application test
│   └── eunity-syntheticworkflow.ts   # eUnity application test
├── terraform/                        # Infrastructure as Code
│   ├── main.tf                      # Main Terraform configuration
│   ├── variables.tf                 # Input variables
│   ├── outputs.tf                   # Output values
│   ├── providers.tf                 # Provider configuration
│   ├── backend.tf                   # Backend configuration
│   ├── import-existing-resources.sh # Import helper script
│   ├── terraform.tfvars.example     # Example variables file
│   └── README.md                    # Detailed Terraform documentation
└── .github/workflows/
    └── tf-plan-apply.yml            # CI/CD workflow
```

## Quick Start

### 1. Configure Variables
```bash
cd terraform/
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your Grafana credentials
```

### 2. Deploy Locally
```bash
terraform init
terraform plan
terraform apply
```

### 3. CI/CD Deployment
Push changes to trigger automated deployment:
- **Pull Requests** → Deploy to sandbox environment
- **Main Branch** → Deploy to production environment

## Configuration

### Required Secrets (GitHub Actions)
- `GRAFANA_SERVICE_ACCOUNT_TOKEN_SBX` - Sandbox Grafana service token
- `GRAFANA_SERVICE_ACCOUNT_TOKEN_PROD` - Production Grafana service token
- `GRAFANA_SYNTHETICS_ACCESS_TOKEN_SBX` - Sandbox SM API token  
- `GRAFANA_SYNTHETICS_ACCESS_TOKEN_PROD` - Production SM API token

### Key Settings
- **Frequency**: 1 hour (3600000ms)
- **Timeout**: 3 minutes (180000ms)
- **Probe Region**: Ohio, US (AWS)
- **Target**: https://login.imedidata.com/login

## Adding New Synthetic Checks

1. Create TypeScript script in `scripts/` directory
2. Add configuration to `locals.synthetic_checks` in `main.tf`
3. Commit and push - CI will automatically deploy

## Import Handling

The CI workflow automatically handles existing resources:
- Detects 409 conflicts when resources already exist
- Queries Grafana SM API to find existing checks
- Imports matching resources into Terraform state
- Continues with normal deployment

## Monitoring & Alerts

Synthetic checks integrate with Grafana Cloud:
- **Dashboards**: View check results and performance metrics
- **Alerting**: Configure notifications for failed checks
- **Logs**: Browser screenshots and execution logs on failures

## Troubleshooting

### Common Issues
1. **409 Conflicts**: Automatically resolved by import script
2. **Authentication**: Verify Grafana tokens have SM permissions
3. **Script Errors**: Check browser scripts for syntax/logic issues

### Local Testing
```bash
# Test import script
cd terraform/
./import-existing-resources.sh

# Validate Terraform
terraform validate
terraform plan
```

## Documentation

- [Detailed Terraform Documentation](terraform/README.md)
- [Grafana Synthetic Monitoring Docs](https://grafana.com/docs/grafana-cloud/synthetic-monitoring/)
- [k6 Browser API Reference](https://k6.io/docs/javascript-api/k6-browser/)

## Support

For issues or questions:
1. Check existing GitHub Issues
2. Review Grafana Cloud logs and metrics
3. Contact the Operations team