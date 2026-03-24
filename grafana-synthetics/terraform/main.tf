
# Grafana Synthetic Monitoring Configuration
# This configuration manages synthetic monitoring checks for Medidata applications

# Local to define synthetic check configurations
locals {
  synthetic_checks = {
    "mhrc" = {
      job          = "mhrc"
      target       = "mhrc-syntheticworkflow"
      script_path  = "../scripts/mhrc.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Health Record Connect"
        environment = var.environment
        team        = "operations"
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/mhrcworkflows/Step%20-%20CheckPatientSummaryDocument.md"
      }
    }
    "raveimagingclinical" = {
      job          = "raveimagingclinical"
      target       = "raveimagingclinical-syntheticworkflow"
      script_path  = "../scripts/raveimagingclinical.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Imaging"
        environment = var.environment
        team        = "operations"
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "mmi-aws/eunity/eunity_synthetic_monitoring_clinical.md"
      }
    }
    "rcm" = {
      job          = "rcm"
      target       = "rcm-syntheticworkflow"
      script_path  = "../scripts/rcm.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "RCM"
        environment = var.environment
        team        = "operations"
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/rcmworkflows/Step%20-%20CheckRCMFolderNavAndDocumentPreview.md"
      }
    }
    "datasurveillance" = {
      job          = "datasurveillance"
      target       = "datasurveillance-syntheticworkflow"
      script_path  = "../scripts/datasurveillance.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "CDS - Data Surveillance"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/datasurveillance-syntheticworkflows/datasurveillance1-syntheticworkflow.md"
      }
    }
    "ecoa" = {
      job          = "ecoa"
      target       = "ecoa-syntheticworkflow"
      script_path  = "../scripts/ecoa.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "eCOA"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/ecoa-syntheticworkflow/ecoa-syntheticworkflow.md"
      }
    }
    "econsent" = {
      job          = "econsent"
      target       = "econsent-syntheticworkflow"
      script_path  = "../scripts/econsent.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "eConsent"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/econsent-syntheticworkflow/econsent-syntheticworkflow.md"
      }
    }
    "endofstudy" = {
      job          = "endofstudy"
      target       = "endofstudy-syntheticworkflow"
      script_path  = "../scripts/endofstudy.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "End of Study"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/endofstudy-syntheticworkflow/endofstudy-syntheticworkflow.md"
      }
    }
    "fs_planning" = {
      job          = "fs_planning"
      target       = "fs_planning-syntheticworkflow"
      script_path  = "../scripts/fs_planning.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Financial Scenario Planning"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/fsplanning-syntheticworkflow/fsplanning-syntheticworkflow.md"
      }
    }
    "gm_contracting" = {
      job          = "gm_contracting"
      target       = "gm_contracting-syntheticworkflow"
      script_path  = "../scripts/gm_contracting.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Grants Manager Contracting"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/gmcontracting-syntheticworkflow/gmcontracting-syntheticworkflow.md"
      }
    }
    "gm_planning" = {
      job          = "gm_planning"
      target       = "gm_planning-syntheticworkflow"
      script_path  = "../scripts/gm_planning.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Grants Manager Planning"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/gmplanning-syntheticworkflow/gmplanning-syntheticworkflow.md"
      }
    }
    "tsdv" = {
      job          = "tsdv"
      target       = "tsdv-syntheticworkflow"
      script_path  = "../scripts/tsdv.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "TSDV"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/tsdv-syntheticworkflow/tsdv-syntheticworkflow.md"
      }
    }
    "adjudicate" = {
      job          = "adjudicate"
      target       = "adjudicate-syntheticworkflow"
      script_path  = "../scripts/adjudicate.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Adjudicate"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/adjudicate-syntheticworkflow/adjudicate-syntheticworkflow.md"
      }
    }
    "coderplus" = {
      job          = "coderplus"
      target       = "coderplus-syntheticworkflow"
      script_path  = "../scripts/coderplus.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Coder +"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/coderplus-syntheticworkflows/coderplus-syntheticworkflow.md"
      }
    }
    "ctms" = {
      job          = "ctms"
      target       = "ctms-syntheticworkflow"
      script_path  = "../scripts/ctms.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "CTMS"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/ctms-syntheticworkflow/ctms-syntheticworkflow.md"
      }
    }
    "designer" = {
      job          = "designer"
      target       = "designer-syntheticworkflow"
      script_path  = "../scripts/designer.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Designer"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/designer-syntheticworkflow/designer-syntheticworkflow.md"
      }
    }
    "mymedidatalive" = {
      job          = "mymedidatalive"
      target       = "mymedidatalive-syntheticworkflow"
      script_path  = "../scripts/mymedidatalive.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "MyMedidata Live"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/mymedidatalive-syntheticworkflow/mymedidatalive-syntheticworkflow.md"
      }
    }
    "raveedc" = {
      job          = "raveedc"
      target       = "raveedc-syntheticworkflow"
      script_path  = "../scripts/raveedc.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Rave EDC"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/raveedc-syntheticworkflow/raveedc-syntheticworkflow.md"
      }
    }
    "ravesafetygateway" = {
      job          = "ravesafetygateway"
      target       = "ravesafetygateway-syntheticworkflow"
      script_path  = "../scripts/ravesafetygateway.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Rave Safety Gateway"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/ravesafetygateway-syntheticworkflow/ravesafetygateway-syntheticworkflow.md"
      }
    }
    "rtsm" = {
      job          = "rtsm"
      target       = "rtsm-syntheticworkflow"
      script_path  = "../scripts/rtsm.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "RTSM"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/rtsm-syntheticworkflow/rtsm-syntheticworkflow.md"
      }
    }
    "sensorcloud" = {
      job          = "sensorcloud"
      target       = "sensorcloud-syntheticworkflow"
      script_path  = "../scripts/sensorcloud.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Sensor Cloud"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/sensorcloud-syntheticworkflow/sensorcloud-syntheticworkflow.md"
      }
    }
    "simulants" = {
      job          = "simulants"
      target       = "simulants-syntheticworkflow"
      script_path  = "../scripts/simulants.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Simulants"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/simulants-syntheticworkflow/simulants-syntheticworkflow.md"
      }
    }
    "deviceprovisioning" = {
      job          = "deviceprovisioning"
      target       = "deviceprovisioning-syntheticworkflow"
      script_path  = "../scripts/deviceprovisioning.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Device Provisioning"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/deviceprovisioning-syntheticworkflow/deviceprovisioning-syntheticworkflow.md"
      }
    }
    "ecoainstrumentservices" = {
      job          = "ecoainstrumentservices"
      target       = "ecoainstrumentservices-syntheticworkflow"
      script_path  = "../scripts/ecoainstrumentservices.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "eCOA Instrument Services"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/ecoainstrumentservices-syntheticworkflow/ecoainstrumentservices-syntheticworkflow.md"
      }
    }
    "standaloneecoa" = {
      job          = "standaloneecoa"
      target       = "standaloneecoa-syntheticworkflow"
      script_path  = "../scripts/standaloneecoa.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Stand-alone eCOA"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/standaloneecoa-syntheticworkflow/standaloneecoa-syntheticworkflow.md"
      }
    }
    "medidatalink" = {
      job          = "medidatalink"
      target       = "medidatalink-syntheticworkflow"
      script_path  = "../scripts/medidatalink.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Medidata Link"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/medidatalink-syntheticworkflow/medidatalink-syntheticworkflow.md"
      }
    }
    "ravesitepayments" = {
      job          = "ravesitepayments"
      target       = "ravesitepayments-syntheticworkflow"
      script_path  = "../scripts/ravesitepayments.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Rave Site Payments"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/ravesitepayments-syntheticworkflow/ravesitepayments-syntheticworkflow.md"
      }
    }
    "patientpayments" = {
      job          = "patientpayments"
      target       = "patientpayments-syntheticworkflow"
      script_path  = "../scripts/patientpayments.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Patient Payments"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "Synthetic%20Transactions/patientpayments-syntheticworkflow/patientpayments-syntheticworkflow.md"
      }
    }
    "intelligenttrials_studyfeasibility" = {
      job          = "intelligenttrials_studyfeasibility"
      target       = "intelligenttrials_studyfeasibility-syntheticworkflow"
      script_path  = "../scripts/intelligenttrials_studyfeasibility.ts"
      enabled      = true
      frequency_ms = 900000 # 15 minutes
      labels = {
        application = "Intelligent Trials - Study Feasibility"
        environment = var.environment
        github      = "https://github.com/mdsol/gnoc-runbook/blob/master/"
        runbook     = "tobeadded"
      }
    }
  }
}

# Create synthetic monitoring checks (aligned with your import structure)
resource "grafana_synthetic_monitoring_check" "synthetic_checks" {
  for_each = local.synthetic_checks

  job       = each.value.job
  target    = each.value.target
  enabled   = each.value.enabled
  frequency = try(each.value.frequency_ms, var.frequency_ms)
  timeout   = var.timeout_ms        # 3 minutes = 180000ms
  probes    = [var.probe_region_id] # 19 = Ohio, US (AWS)

  labels = each.value.labels

  settings {
    browser {
      script = file(each.value.script_path)
    }
  }

  # Handle script evolution gracefully
  lifecycle {
    create_before_destroy = true
  }
}
