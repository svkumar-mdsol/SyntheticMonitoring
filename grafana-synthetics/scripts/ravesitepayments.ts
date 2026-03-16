// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/ravesitepayments.ts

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
  const loginUrl = "https://home.imedidata.com/?context=clients%3A8b23cdc3-d337-467d-a5f2-a75fd4934f51%2CstudyGroups%3Ab6e37283-9af0-4ec6-b4e4-cd2cf0d67012";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-ravesitepayments-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-ravesitepayments-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-ravesitepayments-otp")).trim();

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

// #################### Navigation to CTMS Home page with medidata icon ########################
    await page.locator("//a[text()='Classic CTMS']").click();
    sleep(3);
    const homeViewTitle = page.locator("//span[text()='Home - View']");
    await homeViewTitle.waitFor({ state: "visible", timeout: 30000 });
    const homeViewTitleText = await homeViewTitle.textContent();
    check(homeViewTitleText, {
      "Navigated to CTMS Home page successfully": (text) => text && text.includes("Home - View"),
    });

// #################### Navigation to CTMS Reports View page #########################
    // Mouseover on the "Reports" table cell
    const reportsTd = page.locator("//td[text()='Reports']");
    await reportsTd.waitFor({ state: "visible", timeout: 10000 });
    await reportsTd.hover();
    sleep(1);
    // Click on the "Trial Reports" option that appears after hover
    const trialReportsOption = page.locator("//td[text()='Trial Reports']");
    await trialReportsOption.waitFor({ state: "visible", timeout: 10000 });
    await trialReportsOption.click();
    sleep(3);
    const CTMSReportsViewTitle = page.locator("//span[text()='CTMS Reports - View']");
    await CTMSReportsViewTitle.waitFor({ state: "visible", timeout: 30000 });
    const CTMSReportsViewTitleText = await CTMSReportsViewTitle.textContent();
    check(CTMSReportsViewTitleText, {
      "Navigated to CTMS Reports View page successfully": (text) => text && text.includes("CTMS Reports - View"),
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