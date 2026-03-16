import { browser } from "k6/browser";
import crypto from "k6/crypto";
import { check } from "k6";
import { expect } from "https://jslib.k6.io/k6-testing/0.5.0/index.js";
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
    new Uint8Array(bytes),
    counterBytes,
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
  

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-csa-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-csa-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-csa-otp")).trim();
 

  const context = await browser.newContext();
  const page = await context.newPage();

  // Helper for consistent screenshot names
  const baseName = `imedidata-${exec.vu.idInTest}-${exec.vu.iterationInScenario}`;

  try {
    // Go to login page
    await page.goto("https://login.imedidata.com/login", {
      waitUntil: "networkidle",
    });

    // Username / password
    await page.locator("input[placeholder='Enter username']").fill(USERNAME);
    await page.locator("input[placeholder='Enter password']").fill(PASSWORD);

    await page.getByTestId("sign_in_button").click();

    // MFA screen
    const otpInput = page.getByTestId("2fa-code-input");
    await otpInput.waitFor({ state: "visible", timeout: 15000 });

    const mfaVisible = check(otpInput, {
      "MFA field visible": (el) => el !== null,
    });
    if (!mfaVisible) {
      throw new Error("MFA field not visible");
    }

    // Generate & submit OTP
    const otp = generateTotp(TOTP_SECRET);
    await otpInput.fill(otp);

    const otpSubmit = page.getByTestId("2fa-submit-button");
    await otpSubmit.waitFor({ state: "visible", timeout: 10000 });
    await otpSubmit.click();

    // Successful login check – throws if "Hello" not found
    const helloElement = page.getByTestId("welcome-message");
    await helloElement.waitFor({ state: "visible", timeout: 10000 });

    await expect(helloElement).toContainText("Hello");

    //---------------------------------------
    // CLICK "Study groups"
    //---------------------------------------
    // Select by visible text instead of CSS :text()
    const studyGroupsToggle = page.getByText("Study groups", { exact: true });
    await studyGroupsToggle.waitFor({ state: "visible", timeout: 15000 });
    await studyGroupsToggle.click();

    //---------------------------------------
    // CLICK "CSA Developers"
    //---------------------------------------
    // 2) Click CSA Developers option (the real dropdown item)
    const csaDevelopers = page.getByRole("option", { name: /CSA Developers/ });
    await csaDevelopers.waitFor({ state: "visible", timeout: 15000 });
    await csaDevelopers.click();

    await page.waitForTimeout(5000);
    //---------------------------------------
    // CLICK "CSA Classic"
    //---------------------------------------

    // 1) Wait for the tab list to be there
    const appTabs = page.getByTestId("application-tabs-test-id");
    await appTabs.waitFor({ state: "visible", timeout: 20000 });

    // 2) Find the tab by role + name
    const csaClassicTab = page.getByRole("tab", { name: "CSA Classic" });

    // Be a bit looser on visibility: just attached in DOM is fine
    await csaClassicTab.waitFor({ state: "attached", timeout: 30000 });

    // 3) Click it, even if Playwright thinks something is overlapping
    await csaClassicTab.click({ force: true });

    //---------------------------------------
    // WAIT FOR TABLE
    //---------------------------------------
    const table = page.locator("table.table.table-hover");
    await table.waitFor({ state: "visible", timeout: 20000 });

    //---------------------------------------
    // CLICK ROW: CSA Product-Engineering Test Project (DEV)
    //---------------------------------------
    // This will click inside that row (e.g., the name cell)
    const projectRowCell = page.getByText(
      "CSA Product-Engineering Test Project (DEV)",
      { exact: true }
    );
    await projectRowCell.waitFor({ state: "visible", timeout: 20000 });
    await projectRowCell.click();

    // Allow any navigation after clicking the project row to complete
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500); // tiny pause so DOM stabilizes

    // FINAL VALIDATION — Ensure the project header exists
    const projectHeader = page.getByRole("heading", {
      name: "CSA Product-Engineering Test Project (DEV)",
      level: 3,
    });

    // Wait until visible (throws if not found within 20s)
    await projectHeader.waitFor({ state: "visible", timeout: 20000 });

    // Optional assertion for safety
    const headerOk = check(projectHeader, {
      "Project header is visible": (el) => el !== null,
    });
    if (!headerOk) throw new Error("Final project header not visible");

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
