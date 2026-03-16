// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/intelligenttrails_studyfeasibility.ts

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
  const loginUrl = "https://home.imedidata.com/apps/Overview?context=clients%3Ae5de55d5-a414-4bd1-9abe-18e96fd5475d%2CstudyGroups%3Add0c6dbf-85f0-433a-b08e-85d7afa40f93";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-studyfeasibility-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-studyfeasibility-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-studyfeasibility-otp")).trim();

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
    sleep(5);

// #################### Navigation to Study Feasibility (Explore Data) default landing page ########################
    await page.locator("//a[text()='Study Feasibility']").click();
    sleep(3);
    const StudyFeasibilityTitle = page.locator("//h2[text()='Study Feasibility']");
    await StudyFeasibilityTitle.waitFor({ state: 'visible', timeout: 20000 });
    const StudyFeasibilityTitleText = await StudyFeasibilityTitle.innerText();
    check(StudyFeasibilityTitleText, {
        'Navigation to Study Feasibility (Explore Data) default landing page is successful': (text) => text.includes('Study Feasibility'),
    });

// #################### Navigation to View Forecasts page########################
    await page.locator("//a[text()='View Forecasts']").click();
    const ForecastsTitle = page.locator("//div[text()='Forecasts']");
    await ForecastsTitle.waitFor({ state: 'visible', timeout: 20000 });
    const ForecastsTitleText = await ForecastsTitle.innerText();
    check(ForecastsTitleText, {
        'Navigation to Forecasts page is successful': (text) => text.includes('Forecasts'),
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
