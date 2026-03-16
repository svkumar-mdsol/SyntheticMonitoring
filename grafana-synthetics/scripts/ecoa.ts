// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/ecoa.ts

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
  const USERNAME = (await secrets.get("mdsolmonitoring-ecoa-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-ecoa-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-ecoa-otp")).trim();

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
// #################### Navigation to eCOA - Patient Cloud Settings App ########################
    const navDropdown = page.locator("//button[@id='nav-dropdown']");
    await navDropdown.waitFor({ state: "visible", timeout: 30000 });
    await navDropdown.click();
    sleep(2);
    await page.locator("//a[contains(@class,'dropdown-item')]//span[contains(text(),'Patient Cloud Settings')]").click();
    sleep(3);
    const ApplicationsTitle = page.locator("//span[text()='Applications']");
    await ApplicationsTitle.waitFor({ state: 'visible', timeout: 15000 });
    const applicationsText = await ApplicationsTitle.innerText();
    check(applicationsText, {
      'eCOA Patient Cloud Settings page loaded': (text) => text === 'Applications',
    });
    // Check Registration navigation
    await page.locator("//a/span[text()='Registration']").click();
    sleep(3);
    const registrationsettingsText =  await page.locator("//h3/span[text()='Registration Settings']").innerText();
    check(registrationsettingsText, {
      'Registration page loaded': (text) => text === 'Registration Settings',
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