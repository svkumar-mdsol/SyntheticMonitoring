import { browser } from "k6/browser";
import crypto from "k6/crypto";
import { check } from "k6";
import exec from "k6/execution";
import secrets from "k6/secrets";

// ----------------- TOTP (pyotp-compatible, JS) -----------------
function generateTotp(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = secret.replace(/=+$/g, "").toUpperCase();

  let bits = 0;
  let value = 0;
  const bytes = [];

  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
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

  const hmacHex = crypto.hmac("sha1", new Uint8Array(bytes), counterBytes, "hex");
  const hexPairs = hmacHex.match(/.{1,2}/g) || [];
  const hmac = new Uint8Array(hexPairs.map((b) => parseInt(b, 16)));

  const offset = hmac[hmac.length - 1] & 0xf;
  const full =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(full % 1_000_000).padStart(6, "0");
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
  thresholds: {
    // If any check fails, mark run as failed in Grafana
    checks: ["rate==1"],
  },
};

// ----------------- TEST FLOW -----------------
export default async function () {

 

 //Get Secrets
 const USERNAME = (await secrets.get("mdsolmonitoring-rcm-username")).trim();
 const PASSWORD = (await secrets.get("mdsolmonitoring-rcm-pwd")).trim();
 const TOTP_SECRET = (await secrets.get("mdsolmonitoring-rcm-otp")).trim();

  const context = await browser.newContext();
  const page = await context.newPage();
  page.setViewportSize({ width: 1920, height: 1080 });

  const baseName = `imedidata-${exec.vu.idInTest}-${exec.vu.iterationInScenario}`;

  // Step helper: emits pass/fail as k6 checks tagged with step=<name>
  async function step(name, fn) {
    try {
      await fn();
      check(null, { [name]: () => true }, { step: name });
    } catch (e) {
      check(null, { [name]: () => false }, { step: name });
      throw e;
    }
  }

   try {
    //////////////////////////////////////////// Step 1 LoginToiMedidataWithMFA //////////////////////////////
   
      // Go to login page
      await page.goto("https://mcc.imedidata.com/apps/edge-rcm/app?c_selections=com:mdsol:configuration_type_roles:fdcc47df-1400-4097-a422-02bf491ac3f6,com:mdsol:study_collections:1f1479b5-19fb-4863-9855-14bd6acc7dc2,com:mdsol:client_divisions:781c1a61-4cde-4ea1-a1b6-4d630dc80478,com:mdsol:client_division_schemes:781c1a61-4cde-4ea1-a1b6-4d630dc80478,com:mdsol:actions:edge-rcm-dashboard#!/app/Home", { waitUntil: "networkidle" });

      // Username / password
      await page.locator("input[placeholder='Enter username']").fill(USERNAME);
      await page.locator("input[placeholder='Enter password']").fill(PASSWORD);

      await page.getByTestId("sign_in_button").click();
      await page.waitForLoadState("networkidle", { timeout: 30000 });

      // MFA screen
      const otpInput = page.getByTestId("2fa-code-input");
      await otpInput.waitFor({ state: "visible", timeout: 15000 });

      // Generate & submit OTP
      const otp = generateTotp(TOTP_SECRET);
      await otpInput.fill(otp);

      const otpSubmit = page.getByTestId("2fa-submit-button");
      await otpSubmit.waitFor({ state: "visible", timeout: 10000 });
      await otpSubmit.click();

      // Wait for navigation after login and verify page loaded
      await page.waitForLoadState("networkidle", { timeout: 30000 });
      console.log("Login completed, current URL:", page.url());

    ///////////////////// STEP 2 CheckRCM /////////////////////////////////////////////////////
    await step("CheckRCM", async () => {
      // The direct URL goes to RCM, but we need to click Documents tab first
      console.log("Waiting for RCM to load...");
      await page.waitForTimeout(3000);
      
      // Click Documents tab/button in Rave RCM
      console.log("Looking for Documents button...");
      const documentsLink = page.locator("a[data-test-id='main-nav-documents']");
      await documentsLink.waitFor({ state: "visible", timeout: 15000 });
      console.log("Documents button found, clicking...");
      await documentsLink.click();
      await page.waitForLoadState("networkidle", { timeout: 30000 });
      
      // Now click All Folders/Documents link
      console.log("Looking for 'All Folders/Documents' link...");
      const allFoldersDocumentsLink = page.getByRole("link", { name: "All Folders/Documents" });
      await allFoldersDocumentsLink.waitFor({ state: "visible", timeout: 15000 });
      console.log("'All Folders/Documents' link found, clicking...");
      await allFoldersDocumentsLink.click();
      await page.waitForLoadState("networkidle", { timeout: 15000 });

      // Click site-level-doc.xlsx link
      const siteLevelDocLink = page.getByRole("link", { name: "site-level-doc.xlsx" });
      await siteLevelDocLink.waitFor({ state: "visible", timeout: 10000 });
      await siteLevelDocLink.click();
      console.log("site-level-doc.xlsx link clicked.");

      // Click Document Details tab
      const documentDetailsTab = page.getByRole("tab", { name: "Document Details" });
      await documentDetailsTab.waitFor({ state: "visible", timeout: 10000 });
      await documentDetailsTab.click();
      console.log("Document Details tab clicked.");

      // Verify that the document details show the correct document name
      const tdValue = page.locator("td.value.whitespaceprewrap");
      await tdValue.waitFor({ state: "visible", timeout: 10000 });

      // Records pass/fail in K6 metrics for Grafana alerts
      const docText = await tdValue.textContent();
      console.log("Document Details text content:", docText);
      check(docText, { "RCM-DocumentLoadVerification": (t) => !!t && t.includes("site-level-doc") }, { step: "CheckRCM" });
    });
  } catch (err) {
    try {
      await page.screenshot({
        path: `${baseName}-error.png`,
        fullPage: true,
      });
    } catch (_) {
      // ignore screenshot failures
    }
    throw err;
  } finally {
    await context.close();
  }
}
