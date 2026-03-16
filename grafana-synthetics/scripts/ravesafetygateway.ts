// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/ravesafetygateway.ts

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
  const loginUrl = "https://home.imedidata.com/?context=clients%3A8b23cdc3-d337-467d-a5f2-a75fd4934f51%2Cstudies%3A1a409377-95a0-405e-a74a-5d812433bd83%2CstudyEnvironments%3A9ae4d34d-02d9-4a6e-9568-6f11da7f8771%2CstudyGroups%3A781c1a61-4cde-4ea1-a1b6-4d630dc80478";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-safetyevents-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-safetyevents-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-safetyevents-otp")).trim();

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

// #################### Navigation to Rave Safety Gateway Mapping landing page ########################
    console.log("Waiting for navigation dropdown (first navigation)");
    const navDropdown = page.locator("//button[@id='nav-dropdown']");
    await navDropdown.waitFor({ state: "visible", timeout: 60000 });
    await navDropdown.click();
    sleep(2);
    
    console.log("Clicking Safety Gateway Mapping link");
    const safetyMappingLink = page.locator("//a[contains(@class,'dropdown-item')]//span[contains(text(),'Safety Gateway Mapping')]");
    await safetyMappingLink.waitFor({ state: "visible", timeout: 15000 });
    await safetyMappingLink.click();
    sleep(3);
    
    console.log("Verifying Project title");
    const ProjectTitle = page.locator("//th[text()='Project']");
    await ProjectTitle.waitFor({ state: "visible", timeout: 15000 });
    const isProjectTitleVisible = await ProjectTitle.isVisible();
    check(isProjectTitleVisible, {
      "Navigation to Rave Safety Gateway Mapping landing page successful": (visible) => visible,
    });

// #################### Navigation to a Rave Safety Gateway Management landing page ########################
    console.log("Navigating back to login URL");
    await page.goto(loginUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    
    console.log("Waiting for navigation dropdown (second navigation)");
    const navDropdown2 = page.locator("//button[@id='nav-dropdown']");
    await navDropdown2.waitFor({ state: "visible", timeout: 60000 });
    await navDropdown2.click();
    sleep(2);
    
    console.log("Clicking Safety Gateway Management link");
    const safetyManagementLink = page.locator("//a[contains(@class,'dropdown-item')]//span[contains(text(),'Safety Gateway Management')]");
    await safetyManagementLink.waitFor({ state: "visible", timeout: 15000 });
    await safetyManagementLink.click();
    sleep(3);
    
    // Select Role - handle Select2 dropdown
    console.log("Selecting role from dropdown");
    const dropdownSelector = "//span[@id='select2-userRoleId-container']";
    await page.locator(dropdownSelector).waitFor({ state: "visible", timeout: 15000 });
    await page.locator(dropdownSelector).click();
    sleep(1);
    // Click on the option in the opened dropdown
    await page.locator("//li[contains(text(), 'mdsolmonitoring-safetyevents1')]").click();
    sleep(1);
    await page.locator("//button[text()='OK']").click();
    sleep(3);
    const TasksTabTitle = page.locator("//li[normalize-space()='Tasks']");
    await TasksTabTitle.waitFor({ state: "visible", timeout: 15000 });
    const TasksTabTitleText = await TasksTabTitle.innerText();
    check(TasksTabTitleText, {
        'Navigation to Rave Safety Gateway Management Tasks page successful': (text) => text.includes('Tasks'),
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