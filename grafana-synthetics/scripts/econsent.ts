// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/econsent.ts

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
  const loginUrl = "https://home.imedidata.com/?context=clients%3A8b23cdc3-d337-467d-a5f2-a75fd4934f51%2Cstudies%3A99e52eaf-f145-4580-a34b-37424c765212%2CstudyEnvironments%3A31537592-8525-4456-833b-c0698e6fe733%2CstudyGroups%3A781c1a61-4cde-4ea1-a1b6-4d630dc80478";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-econsent-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-econsent-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-econsent-otp")).trim();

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
    sleep(10);

  // #################### Navigate to eConsent Configurator (Study App Settings) app ########################
    await page.locator("//a[contains(text(),'eConsent Configurator')]").click();
    sleep(5);
    const StudyAppSettings = await page.locator("//h1/span[text()='Study App Settings']").innerText();
    check(StudyAppSettings, {
      'eConsent Configurator (Study App Settings) page is loaded': (text) => text === 'Study App Settings',
    });
   // Check Site Admin navigation
    await page.locator("//span[contains(text(),'Site Admin')]").click();
    sleep(2);
    const SiteAdminText = await page.locator("//h1/span[text()='Site Admin']").innerText();
    check(SiteAdminText, {
      'Site Admin page is loaded': (text) => text === 'Site Admin',
    });
   // Check Asset Library navigation
    await page.locator("//span[contains(text(),'Asset Library')]").click();
    sleep(2);
    const AssetLibraryText = await page.locator("//h1/span[text()='Asset Library']").innerText();
    check(AssetLibraryText, {
      'Asset Library page is loaded': (text) => text === 'Asset Library',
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