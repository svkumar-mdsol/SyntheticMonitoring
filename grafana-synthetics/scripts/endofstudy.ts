// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/endofstudy.ts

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
  const loginUrl = "https://mcc.imedidata.com/apps/site-cloud-eos/app?c_selections=com:mdsol:configuration_type_roles:9e32ed4c-077b-4cb6-83a9-e91891225445,com:mdsol:study_collections:9fb96292-101c-4e56-a9d1-d3535c173726,com:mdsol:client_divisions:28e3705d-fc7c-40cf-8472-f35b411412dd,com:mdsol:client_division_schemes:28e3705d-fc7c-40cf-8472-f35b411412dd,com:mdsol:actions:site-cloud-eos-dashboard#!/app/Home";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-endofstudy-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-endofstudy-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-endofstudy-otp")).trim();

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

// #################### Navigation to Site Cloud EOS (My Tasks) default landing page ########################
    const MyTasksTitle = page.locator("//h2[text()='My Tasks']");
    await MyTasksTitle.waitFor({ state: 'visible', timeout: 20000 });
    const MyTasksTitleText = await MyTasksTitle.innerText();
    check(MyTasksTitleText, {
        'Navigation to Site Cloud EOS (My Tasks) page successful': (text) => text.includes('My Tasks'),
    });

// #################### Navigation to End of Study Overview page ########################
    sleep(3);
    await page.locator("//span[text()='Site Cloud: End of Study']").click();
    sleep(2);
    await page.locator("//a[text()='Study Overview']").click();
    sleep(2);
    const endofStudyOverviewTitle = page.locator("//h1[text()='End of Study Overview']");
    await endofStudyOverviewTitle.waitFor({ state: 'visible', timeout: 20000 });
    const endofStudyOverviewTitleText = await endofStudyOverviewTitle.innerText();
    check(endofStudyOverviewTitleText, {
        'Navigation to End of Study Overview page successful': (text) => text.includes('End of Study Overview'),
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