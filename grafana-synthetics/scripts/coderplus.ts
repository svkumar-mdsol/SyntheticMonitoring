// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/coderplus.ts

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
export default async function () {
  const loginUrl = "https://home.imedidata.com/apps/Coder+/tasks/tasklist?context=clients%3A8b23cdc3-d337-467d-a5f2-a75fd4934f51%2Cstudies%3Aa05ad4c3-99d7-40b3-a976-8e725add9b38%2CstudyEnvironments%3A6153ff12-9175-4def-8669-51dd16f3bff3%2CstudyGroups%3A781c1a61-4cde-4ea1-a1b6-4d630dc80478";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-coderplus-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-coderplus-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-coderplus-otp")).trim();

  const context = await browser.newContext();
  const page = await context.newPage();
  
  // Helper for consistent screenshot names
  const baseName = `imedidata-${exec.vu.idInTest}-${exec.vu.iterationInScenario}`;

  try {
    // Go to login page
    console.log("Navigating to login page");
    await page.goto(loginUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
  
    // Username / password
    console.log("Filling in username and password");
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
    await page.waitForLoadState('networkidle');
    sleep(5);

// #################### Navigation to Coder+ (Tasks to code) default landing page ########################
    const taskCodeTitle = page.locator("//h1[text()='Tasks to code']");
    await taskCodeTitle.waitFor({ state: 'visible', timeout: 30000 });
    const taskCodeTitleText = await taskCodeTitle.innerText();
    check(taskCodeTitleText, {
        'Navigation to Coder+ (Tasks to code) default landing page successful': (text) => text.includes('Tasks to code'),
    });

// #################### Navigation to Coded tasks page########################
    await page.locator("//a[text()='Coded tasks']").click();
    const codedTasksTitle = page.locator("//h1[text()='Coded tasks']");
    await codedTasksTitle.waitFor({ state: 'visible', timeout: 20000 });
    const codedTasksTitleText = await codedTasksTitle.innerText();
    check(codedTasksTitleText, {
        'Navigation to Coded tasks page successful': (text) => text.includes('Coded tasks'),
    });

// #################### Navigation to Synonym lists page########################
    await page.locator("//a[text()='Synonym lists']").click();
    const synonymListsTitle = page.locator("//h1[text()='Synonym lists']");
    await synonymListsTitle.waitFor({ state: 'visible', timeout: 20000 });
    const synonymListsTitleText = await synonymListsTitle.innerText();
    check(synonymListsTitleText, {
        'Navigation to Synonym lists page successful': (text) => text.includes('Synonym lists'),
    });

// #################### Navigation to Domain settings page########################
    await page.locator("//a[text()='Domain settings']").click();
    const domainSettingsTitle = page.locator("//h1[text()='Domain settings']");
    await domainSettingsTitle.waitFor({ state: 'visible', timeout: 20000 });
    const domainSettingsTitleText = await domainSettingsTitle.innerText();
    check(domainSettingsTitleText, {
        'Navigation to Domain settings page successful': (text) => text.includes('Domain settings'),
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
