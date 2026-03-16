#!/bin/bash
set -e

echo "Apply failed, attempting to import existing resources..."

# Get list of all synthetic monitoring checks from Grafana SM API
SM_API_URL="https://synthetic-monitoring-api-us-east-0.grafana.net"

# Debug: Show raw API response first
echo "Raw API response from $SM_API_URL/api/v1/check:"
curl -s -H "Authorization: Bearer $TF_VAR_grafana_sm_api_key" "$SM_API_URL/api/v1/check"
echo ""

EXISTING_CHECKS=$(curl -s -H "Authorization: Bearer $TF_VAR_grafana_sm_api_key" \
  "$SM_API_URL/api/v1/check" | jq -r '.[]? // [] | "\(.job):\(.id)"' 2>/dev/null)

# If that fails, try alternative formats
if [ -z "$EXISTING_CHECKS" ]; then
  echo "Trying alternative API endpoint..."
  EXISTING_CHECKS=$(curl -s -H "Authorization: Bearer $TF_VAR_grafana_sm_api_key" \
    "$SM_API_URL/api/v1/checks" | jq -r '.[]? // [] | "\(.job):\(.id)"' 2>/dev/null)
fi

# Debug: Show what we got from API
echo "Found existing checks: $EXISTING_CHECKS"

# Get list of terraform resources that need to be created
TF_RESOURCES=$(terraform plan -no-color 2>/dev/null | grep "will be created" | grep "synthetic_checks\[" | sed 's/.*synthetic_checks\["\([^"]*\)"\].*/\1/')

# Import existing resources that match terraform config
for tf_key in $TF_RESOURCES; do
  # Get the job name from terraform config for this resource
  JOB_NAME=$(terraform show -json terraform.tfplan 2>/dev/null | jq -r --arg key "$tf_key" '.planned_values.root_module.resources[] | select(.address == "grafana_synthetic_monitoring_check.synthetic_checks[\($key)]") | .values.job' 2>/dev/null || \
    grep -A 20 "\"$tf_key\"" main.tf | grep "job.*=" | sed 's/.*job.*=.*"\([^"]*\)".*/\1/' | head -1)
  
  if [ ! -z "$JOB_NAME" ]; then
    # Find matching check ID in existing checks
    CHECK_ID=$(echo "$EXISTING_CHECKS" | grep "^$JOB_NAME:" | cut -d: -f2)
    
    if [ ! -z "$CHECK_ID" ]; then
      echo "Importing $tf_key (job: $JOB_NAME, id: $CHECK_ID)"
      terraform import "grafana_synthetic_monitoring_check.synthetic_checks[\"$tf_key\"]" "$CHECK_ID" || true
    fi
  fi
done

# Try apply again after imports
echo "Retrying terraform apply after imports..."
terraform apply -auto-approve