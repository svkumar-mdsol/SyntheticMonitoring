// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/ecoainstrumentservices.ts

import { browser } from "k6/browser";
import crypto from "k6/crypto";
import { check, sleep } from "k6";
import secrets from "k6/secrets";
import exec from "k6/execution";

// ----------------- TOTP (pyotp-compatible) -----------------
function generateTotp(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = secret.replace(/=+$/g, "").toUpperCase();

  let bits = 0;
  let value = 0;
  const bytes = [];

  for (const c of clean) {
    const idx = alphabet.indexOf(c);
    if (idx >= 0) {
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        bytes.push((value >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }
  }

  let counter = Math.floor(Date.now() / 1000 / 30);
  const counterBytes = new Uint8Array(8);

  for (let i = 7; i >= 0; i--) {
    counterBytes[i] = counter & 0xff;
    counter >>>= 8;
  }

  const hmacHex = crypto.hmac(
    "sha1",
    new Uint8Array(bytes).buffer,
    counterBytes.buffer,
    "hex"
  );
  const hmac = new Uint8Array(
    hmacHex.match(/.{1,2}/g).map((b) => parseInt(b, 16))
  );

  const offset = hmac[hmac.length - 1] & 0xf;
  const full =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return (full % 1_000_000).toString().padStart(6, "0");
}

// ----------------- k6 SCENARIO -----------------
export const options = {
  scenarios: {
    default: {
      executor: "shared-iterations",
      vus: 1,
      iterations: 1,
      options: { browser: { type: "chromium" } },
    },
  },
};

// ----------------- TEST FLOW -----------------
export default async function() {
  const loginUrl = "https://home.imedidata.com/?context=clients%3A8b23cdc3-d337-467d-a5f2-a75fd4934f51%2CstudyGroups%3A781c1a61-4cde-4ea1-a1b6-4d630dc80478";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-ecoainstrumentservices-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-ecoainstrumentservices-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-ecoainstrumentservices-otp")).trim();

  const context = await browser.newContext();
  const page = await context.newPage();

  // Helper for consistent screenshot names
  const baseName = `imedidata-${exec.vu.idInTest}-${exec.vu.iterationInScenario}`;

  try {
    // Go to login page
    await page.goto(loginUrl, {
      waitUntil: "networkidle",
      timeout: 20000
    });

    // Username / password
    await page.locator("input[placeholder='Enter username']").fill(USERNAME);
    await page.locator("input[placeholder='Enter password']").fill(PASSWORD);
    await page.getByTestId("sign_in_button").click();

    // MFA screen
    const otpInput = page.getByTestId("2fa-code-input");
    await otpInput.waitFor({ state: "visible", timeout: 15000 });
  
    // Generate & submit OTP
    const otp = generateTotp(TOTP_SECRET);
    await otpInput.fill(otp);
    const otpSubmit = page.getByTestId("2fa-submit-button");
    await otpSubmit.waitFor({ state: "visible", timeout: 10000 });
    await otpSubmit.click();
    
    // Wait for navigation after OTP
    await page.waitForLoadState('domcontentloaded', { timeout: 30000 });

// #################### Navigation to Rave Translations landing page ########################
   // Waiting for navigation dropdown to be visible and clicking it
    const navDropdown = page.locator("//button[@id='nav-dropdown']");
    await navDropdown.waitFor({ state: "visible", timeout: 30000 });
    await navDropdown.click();
    sleep(2);
    await page.locator("//a[contains(@class,'dropdown-item')]//span[contains(text(),'Rave Modules')]").click();
    sleep(3);
    // Click on Translation Workbench link
    await page.locator("//a[normalize-space()='Translation Workbench']").waitFor({ state: 'visible', timeout: 10000 });
    await page.locator("//a[normalize-space()='Translation Workbench']").click();
    sleep(3);
    const ravetranslationstitle = page.locator("//label[text()='Rave Translations']");
    await ravetranslationstitle.waitFor({ state: "visible", timeout: 15000 });
    const ravetranslationstitleText = await ravetranslationstitle.textContent();
    check(ravetranslationstitleText, {
      "Navigated to Rave Translations page successfully": (text) => text && text.includes("Rave Translations"),
    });

// #################### Navigation to eCOA Translations landing page ########################
    await page.locator("//input[@id='rbtnViewing_1']").waitFor({ state: 'visible', timeout: 10000 });
    await page.locator("//input[@id='rbtnViewing_1']").click();
    
    // Use sleep instead of networkidle (avoids timeout issues with persistent connections)
    sleep(5);
    
    const projecttitle = page.locator("(//span[text()='Project'])[2]");
    await projecttitle.waitFor({ state: "visible", timeout: 20000 });
    
    // Wait for dropdown to be visible
    const dropdownSelector = "//select[@id='_ctl0_Content_TranslationWorkbenchForm_ProjectID']";
    await page.locator(dropdownSelector).waitFor({ state: 'visible', timeout: 20000 });
    sleep(3);
    // Use JavaScript to select the option (more reliable than selectOption)
    await page.evaluate((selector) => {
      const select = document.evaluate(selector, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
      if (select) {
        for (let i = 0; i < select.options.length; i++) {
          if (select.options[i].text.includes("Synthetic Study R4")) {
            select.selectedIndex = i;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            break;
          }
        }
      }
    }, dropdownSelector);
    sleep(3);
    const targetlocaletitle = page.locator("//span[text()='Target locale (154)']");
    await targetlocaletitle.waitFor({ state: "visible", timeout: 15000 });
    const targetlocaletitleText = await targetlocaletitle.textContent();
    check(targetlocaletitleText, {
        "Navigated to eCOA Translations page successfully": (text) => text && text.includes("Target locale"),
    });


// ---- FINAL SUCCESS screenshot (after last step) ----
    await page.screenshot({
      path: `${baseName}-final.png`,
      fullPage: true,
    });
  } catch (err) {
    // ---- ERROR screenshot ----
    try {
      await page.screenshot({
        path: `${baseName}-error.png`,
        fullPage: true,
      });
    } catch (_) {
      // ignore screenshot failures
    }
    // Re-throw so k6 / Grafana marks run as FAILED
    throw err;
  } finally {
    await page.close();
    await context.close();
  }
}