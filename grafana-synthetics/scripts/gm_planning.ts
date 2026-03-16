// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/gm_planning.ts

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
  const loginUrl = "https://home.imedidata.com/?context=clients%3Ab578ac27-21f1-41be-b3ab-d2127e5c5b5b%2CstudyGroups%3A732be725-bec5-408f-b814-063180a3ce1f";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-grantsmanager-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-grantsmanager-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-grantsmanager-otp")).trim();

  const context = await browser.newContext();
  const page = await context.newPage();
  
  // Helper for consistent screenshot names
  const baseName = `imedidata-${exec.vu.idInTest}-${exec.vu.iterationInScenario}`;

  try {
    // Go to login page
    console.log("Navigating to login page");
    await page.goto(loginUrl, {
      waitUntil: "networkidle",
      timeout: 10000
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
    
    // Wait for navigation after OTP
    await page.waitForLoadState('networkidle', { timeout: 30000 });
    sleep(3);

// #################### Navigation to Grants manager planning default landing (My Trials) page ########################
    const gmPlanningLink = page.locator("//a[text()='Grants Manager Planning']");
    await gmPlanningLink.waitFor({ state: "visible", timeout: 30000 });
    await gmPlanningLink.click();
    sleep(5);
    
    await page.locator("//td[text()='Trial Name']").waitFor({ state: 'visible', timeout: 20000 });
    const MyTrialNamecolumnheaderTitleText = await page.locator("//td[text()='Trial Name']").innerText();
    check(MyTrialNamecolumnheaderTitleText, {
        'My Trials List page loaded': (text) => text === 'Trial Name',
    });

// Check Navigation to All Trials page
    await page.locator("//a[text()='All Trials']").click();
    const AllTrialNamecolumnheaderTitle = page.locator("//td[text()='Trial Name']").waitFor({ state: 'visible', timeout: 10000 });
    const AllTrialNamecolumnheaderTitleText = await page.locator("//td[text()='Trial Name']").innerText();
    check(await AllTrialNamecolumnheaderTitleText, {
        'All Trials List page loaded': (text) => text === 'Trial Name',
    });
// Check Navigation to Archived Trials page
    await page.locator("//a[text()='Archived Trials']").click();
    const ArchivedTrialNamecolumnheaderTitle = page.locator("//td[text()='Trial Name']").waitFor({ state: 'visible', timeout: 10000 });
    const ArchivedTrialNamecolumnheaderTitleText = await page.locator("//td[text()='Trial Name']").innerText();
    check(await ArchivedTrialNamecolumnheaderTitleText, {
        'Archived Trials List page loaded': (text) => text === 'Trial Name',
    });
// Check Navigation to My Forecasts page
    await page.locator("//a[text()='My Forecasts']").click();
    const CreateNewForecastTitle = page.locator("(//span[text()='Create New Forecast'])[1]").waitFor({ state: 'visible', timeout: 10000 });
    const CreateNewForecastTitleText = await page.locator("(//span[text()='Create New Forecast'])[1]").innerText();
    check(await CreateNewForecastTitleText, {
        'My Forecasts page loaded': (text) => text === 'Create New Forecast',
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