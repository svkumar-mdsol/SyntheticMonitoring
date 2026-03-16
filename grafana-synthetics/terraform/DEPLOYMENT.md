# Deployment Guide: How Script Updates Work

## 🚀 **Deployment Behavior**

### **First Time Deployment**
```bash
terraform apply
```
- Creates new synthetic checks
- Uploads script content from `../scripts/*.ts` files
- Sets up monitoring with your configured frequency/timeout

### **When You Edit Scripts**
```bash
# Edit any script in ../scripts/
vim ../scripts/csa-syntheticworkflow.ts

# Apply changes
terraform plan   # Shows script content will change
terraform apply  # Updates the synthetic check with new script
```

**✅ RESULT**: Terraform detects script changes via `file()` function and updates existing checks

### **If Synthetics Already Exist**
- **New Checks**: Creates in `synthetic_checks` resource
- **Existing Checks**: Detects via data source and manages in `existing_checks` resource
- **No Duplicates**: Smart logic prevents creating duplicate job names

## 📝 **Script Evolution Workflow**

### **Recommended Development Process**
1. **Edit Scripts Locally**
   ```bash
   # Make changes to your scripts
   code ../scripts/mhrc-syntheticworkflow.ts
   ```

2. **Test Changes**
   ```bash
   # Plan to see what will change
   terraform plan
   ```

3. **Deploy Updates**
   ```bash
   # Apply script updates
   terraform apply
   ```

4. **Monitor Results**
   - Check Grafana Synthetic Monitoring section
   - Verify script runs successfully
   - Monitor for any failures

### **Script Change Detection**

The configuration automatically detects script changes through:
- **Content Hashing**: `filesha256()` generates hash of script content
- **Lifecycle Management**: `replace_triggered_by` triggers updates when files change
- **Labels**: Script hash stored in labels for tracking

```hcl
labels = merge(each.value.labels, {
  script_hash = local.script_hashes[each.key]  # Tracks script changes
})

lifecycle {
  replace_triggered_by = [
    file(each.value.script_path)  # Triggers on file content change
  ]
}
```

## 🔄 **Deployment Scenarios**

### **Scenario 1: Fresh Environment**
```bash
terraform init
terraform apply
```
**Result**: Creates 3 new synthetic checks

### **Scenario 2: Script Updates**
```bash
# Edit ../scripts/csa-syntheticworkflow.ts
terraform apply
```
**Result**: Updates only the CSA synthetic check with new script

### **Scenario 3: Existing Synthetics**
```bash
# If checks already exist in Grafana
terraform import grafana_synthetic_monitoring_check.existing_checks["csa-synthetic"] <check-id>
terraform apply
```
**Result**: Manages existing check and applies script updates

### **Scenario 4: Configuration Changes**
```bash
# Change frequency or timeout in variables
terraform apply
```
**Result**: Updates all synthetic checks with new configuration

## 📊 **Monitoring Script Evolution**

### **Track Changes via Labels**
Each synthetic check includes:
- `script_hash`: SHA256 of current script content
- `managed_by`: "terraform"
- `application`: "csa", "mhrc", "enunity"
- `environment`: From `var.environment`

### **Verify Deployment Success**
```bash
# Check terraform outputs
terraform output synthetic_checks

# View in Grafana
# Navigate to: Synthetic Monitoring > Checks
# Look for your job names: "CSA Synthetic Test", etc.
```

## 🛠️ **Management Commands**

### **Import Existing Checks**
If you created checks manually before Terraform:
```bash
# Find check ID in Grafana UI
terraform import grafana_synthetic_monitoring_check.existing_checks["csa-synthetic"] <check-id>
```

### **Force Update Scripts**
```bash
# Force recreation even without file changes
terraform apply -replace=grafana_synthetic_monitoring_check.synthetic_checks["csa-synthetic"]
```

### **Check What Will Change**
```bash
terraform plan
# Look for changes to:
# - settings.scripted.script (script content)
# - labels.script_hash (script hash)
```

## ⚠️ **Important Notes**

### **Script File Management**
- Keep scripts in `../scripts/` directory
- Use consistent naming: `*-syntheticworkflow.ts`
- Test scripts locally before deployment

### **Version Control**
```bash
# Always commit script changes
git add ../scripts/
git commit -m "Update CSA synthetic script - added new validation"

# Then deploy
terraform apply
```

### **Rollback Strategy**
```bash
# Revert script changes
git revert <commit-hash>

# Apply reverted scripts
terraform apply
```

### **Monitoring Failures**
- Check Grafana Synthetic Monitoring dashboard
- Review script execution logs
- Monitor alert notifications

## 🎯 **Best Practices**

1. **Test Locally**: Validate script syntax before deploying
2. **Gradual Rollout**: Update one script at a time
3. **Monitor Impact**: Watch synthetic check results after updates
4. **Version Control**: Always commit script changes
5. **Documentation**: Update comments in scripts for major changes

This setup ensures your scripts can evolve over time while maintaining proper deployment management! 🚀