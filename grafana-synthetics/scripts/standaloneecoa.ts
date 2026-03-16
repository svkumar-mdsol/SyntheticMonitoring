// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/standaloneecoa.ts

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
  const loginUrl = "https://home.imedidata.com/?context=clients%3A8b23cdc3-d337-467d-a5f2-a75fd4934f51%2Cstudies%3Afbd0529b-32cc-46ae-a0ec-169313689e63%2CstudyEnvironments%3A61a76c06-b14a-4a29-b6b4-3431514cfb1d%2CstudyGroups%3A781c1a61-4cde-4ea1-a1b6-4d630dc80478";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-standaloneecoa-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-standaloneecoa-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-standaloneecoa-otp")).trim();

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

// #################### Navigation to Study Project Settings page ########################
    // Waiting for navigation dropdown to be visible and clicking it
    const navDropdown = page.locator("//button[@id='nav-dropdown']");
    await navDropdown.waitFor({ state: "visible", timeout: 60000 });
    await navDropdown.click();
    sleep(2);
    // Clicking Rave Modules option from dropdown
    const raveModulesLink = page.locator("//a[contains(@class,'dropdown-item')]//span[contains(text(),'Rave Modules')]");
    await raveModulesLink.waitFor({ state: "visible", timeout: 15000 });
    await raveModulesLink.click();
    sleep(3);
    // Click on Architect link
    await page.locator("//a[normalize-space()='Architect']").waitFor({ state: 'visible', timeout: 10000 });
    await page.locator("//a[normalize-space()='Architect']").click();
    sleep(3);
    // Click on "Synthetic Study R4" study from the studies list
    const syntheticStudyLink = page.locator("//a[text()='Synthetic Study R4']");
    await syntheticStudyLink.waitFor({ state: "visible", timeout: 15000 });
    await syntheticStudyLink.click();
    sleep(3);
    const projectsettingsTitle = page.locator("//span[text()='Project Settings']");
    await projectsettingsTitle.waitFor({ state: "visible", timeout: 15000 });
    const projectsettingsTitleText = await projectsettingsTitle.textContent();
    check(projectsettingsTitleText, {
      "Navigation to Study Project Settings page successful": (text) => text && text.includes("Project Settings"),
    });
// #################### Navigation to Rave EDC Patients page ########################
    await page.goto(loginUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    // Waiting for navigation dropdown to be visible and clicking it
    const navDropdown2 = page.locator("//button[@id='nav-dropdown']");
    await navDropdown2.waitFor({ state: "visible", timeout: 60000 });
    await navDropdown2.click();
    sleep(2);
    // Clicking Rave EDC option from dropdown
    const raveEdcLink = page.locator("//a[contains(@class,'dropdown-item')]//span[contains(text(),'Rave EDC')]");
    await raveEdcLink.waitFor({ state: "visible", timeout: 15000 });
    await raveEdcLink.click();
    sleep(3);
    const patientnameTitle = page.locator("//a[text()='Test01']");
    await patientnameTitle.waitFor({ state: "visible", timeout: 15000 });
    const patientnameTitleText = await patientnameTitle.textContent();
    check(patientnameTitleText, {
      "Navigation to Rave EDC Patients page successful": (text) => text && text.includes("Test01"),
    });

// #################### Navigation to Patient Cloud Registration / Management page ########################
    await page.goto(loginUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    // Waiting for navigation dropdown to be visible and clicking it
    const navDropdown3 = page.locator("//button[@id='nav-dropdown']");
    await navDropdown3.waitFor({ state: "visible", timeout: 60000 });
    await navDropdown3.click();
    sleep(2);
    // Clicking Patient Cloud Registration option from dropdown
    const patientCloudregistrationsLink = page.locator("//a[contains(@class,'dropdown-item')]//span[contains(text(),'Patient Cloud Registration')]");
    await patientCloudregistrationsLink.waitFor({ state: "visible", timeout: 15000 });
    await patientCloudregistrationsLink.click();
    sleep(3);
    await page.locator("//h3[text()='Please choose a study and a site']").waitFor({ state: 'visible', timeout: 15000 });
    const siteDropdown = page.locator("//select[@id='patient_management_study_site' and @class='form-control']");
    await siteDropdown.waitFor({ state: 'visible', timeout: 15000 });
    await siteDropdown.click();
    sleep(2);
    await siteDropdown.selectOption({ label: "Synthetic Study R4 Site" });
    sleep(2);
    await page.locator("//input[@id='launch-patient-management']").click();
    sleep(3);
    const patientCloudactivationTitle = page.locator("//h3[text()='Create Patient Cloud activation codes for subjects at Synthetic Study R4 Site.']");
    await patientCloudactivationTitle.waitFor({ state: "visible", timeout: 15000 });
    const patientCloudactivationTitleText = await patientCloudactivationTitle.textContent();
    check(patientCloudactivationTitleText, {
      "Navigation to Patient Cloud Registration / Management page successful": (text) => text && text.includes("Create Patient Cloud activation codes for subjects at Synthetic Study R4 Site."),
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
