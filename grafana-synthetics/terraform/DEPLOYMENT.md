# Deployment Guide: Synthetic Monitoring Checks

...

## 🚀 **Deployment Behavior**

### **Automatic Production Deployment**

- When a pull request is merged to the `main` branch, the GitHub Actions workflow triggers an automatic deployment to the **production environment**.
- No manual action is needed for production deployment after merging; the workflow handles `terraform init` and `terraform apply` using the production backend config.

### **Configuration Source**

- Synthetic checks are now defined in `data/browser-checks.csv` (not in `main.tf`)
- Each row in the CSV represents a check, with all required fields (see headers in the CSV)

## 🔄 **Deployment Scenarios**

### **Scenario 1: Fresh Environment (Sandbox)**

```bash
terraform init -backend-config=backend-configs/backend-sandbox.hcl
terraform apply
```

**Result**: Creates all synthetic checks from CSV in the sandbox environment

### **Scenario 2: Automatic Production Deployment**

- When a PR is merged to `main`, the workflow triggers:
  - `terraform init -backend-config=backend-configs/backend-production.hcl`
  - `terraform apply`
- **Result**: All synthetic checks are deployed/updated in the production environment automatically

## ⚠️ **Important Notes**

### **Production Deployment**

- **Do not run manual apply for production unless needed.**
- All production changes are handled by the workflow on merges to `main`.

### **When You Edit Scripts**

```bash
# Edit any script in ../scripts/
vim ../scripts/mhrc.ts

# Apply changes
terraform plan   # Shows script content will change
terraform apply  # Updates the synthetic check with new script
```

**✅ RESULT**: Terraform detects script changes via `file()` function and updates existing checks

### **When You Edit CSV**

```bash
# Add or update a row in browser-checks.csv
vim data/browser-checks.csv

terraform plan   # Shows new/changed checks
terraform apply  # Creates or updates checks as needed
```

**✅ RESULT**: New checks are created, existing checks updated, removed checks are destroyed

## 📝 **Script Evolution Workflow**

### **Recommended Development Process**

1. **Edit Scripts or CSV Locally**

   ```bash
   code ../scripts/mhrc.ts
   code data/browser-checks.csv
   ```

2. **Test Changes**

   ```bash
   terraform plan
   ```

3. **Deploy Updates**

   ```bash
   terraform apply
   ```

4. **Monitor Results**
   - Check Grafana Synthetic Monitoring section
   - Verify script runs successfully
   - Monitor for any failures

### **Script Change Detection**

- Script paths are referenced in the CSV and used in Terraform
- Terraform detects script changes via the `file()` function in resource blocks

## 🔄 **Deployment Scenarios**

### **Scenario 1: Fresh Environment**

```bash
terraform init -backend-config=backend-configs/backend-sandbox.hcl
terraform apply
```

**Result**: Creates all synthetic checks from CSV

### **Scenario 2: Script Updates**

```bash
# Edit ../scripts/mhrc.ts
terraform apply
```

**Result**: Updates only the affected synthetic check

### **Scenario 3: CSV Changes**

```bash
# Add, update, or remove rows in browser-checks.csv
terraform apply
```

**Result**: Creates, updates, or destroys checks as defined in CSV

### **Scenario 4: Existing Synthetics**

```bash
# Import existing checks if needed
terraform import grafana_synthetic_monitoring_check.synthetic_checks_http["mhrc"] <check-id>
terraform apply
```

**Result**: Manages imported check and applies script/CSV updates

## 📊 **Monitoring Script Evolution**

- Each synthetic check includes labels from CSV (application, environment, etc.)
- Script changes are tracked automatically

## 🛠️ **Management Commands**

### **Import Existing Checks**

If you created checks manually before Terraform:

```bash
terraform import grafana_synthetic_monitoring_check.synthetic_checks_http["job_name"] <check-id>
```

### **Force Update Scripts**

```bash
terraform apply -replace=grafana_synthetic_monitoring_check.synthetic_checks_http["job_name"]
```

### **Check What Will Change**

```bash
terraform plan
# Look for changes to:
# - settings.scripted.script (script content)
# - labels (CSV-driven metadata)
```

## ⚠️ **Important Notes**

### **Script File Management**

- Keep scripts in `../scripts/` directory
- Use consistent naming: `*-syntheticworkflow.ts`
- Test scripts locally before deployment

### **CSV Management**

- All checks are managed via `data/browser-checks.csv`
- Use the provided headers for each row
- Update CSV for new, changed, or removed checks

### **Version Control**

```bash
git add ../scripts/
git add data/browser-checks.csv
git commit -m "Update synthetic checks/scripts"
terraform apply
```

### **Rollback Strategy**

```bash
git revert <commit-hash>
terraform apply
```

### **Monitoring Failures**

- Check Grafana Synthetic Monitoring dashboard
- Review script execution logs
- Monitor alert notifications

## 🎯 **Best Practices**

1. **Test Locally**: Validate script syntax and CSV format before deploying
2. **Gradual Rollout**: Update one script or CSV row at a time
3. **Monitor Impact**: Watch synthetic check results after updates
4. **Version Control**: Always commit script and CSV changes
5. **Documentation**: Update comments in scripts and CSV for major changes
