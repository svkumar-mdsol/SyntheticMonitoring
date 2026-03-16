
import { browser } from "k6/browser";
import crypto from "k6/crypto";
import secrets from "k6/secrets";
import exec from "k6/execution";
import { check } from "k6";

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
  thresholds: {
    // If any check fails, mark run as failed in Grafana
    checks: ["rate==1"],
  },
};

// ----------------- TEST FLOW -----------------
export default async function () {
  
  const USERNAME = (await secrets.get("mdsolmonitoring-mhrc-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-mhrc-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-mhrc-otp")).trim();


  const context = await browser.newContext({
    viewport: { width: 1980, height: 1080 },
  });

  const page = await context.newPage();

  const baseName = `imedidata-${exec.vu.idInTest}-${exec.vu.iterationInScenario}`;

  try {
    // ----------------- LOGIN -----------------
    await page.goto("https://login.imedidata.com/login", {
      waitUntil: "networkidle",
    });

    await page.locator("input[placeholder='Enter username']").fill(USERNAME);
    await page.locator("input[placeholder='Enter password']").fill(PASSWORD);
    await page.getByTestId("sign_in_button").click();

    const otpInput = page.getByTestId("2fa-code-input");
    await otpInput.waitFor({ state: "visible", timeout: 15000 });
    let isMfaVisible = await otpInput.isVisible();
    check(null, { "MFA input visible": () => isMfaVisible });

    const otp = generateTotp(TOTP_SECRET);
    await otpInput.fill(otp);

    const otpSubmit = page.getByTestId("2fa-submit-button");
    await otpSubmit.waitFor({ state: "visible", timeout: 10000 });
    let is2faButtonVisible = await otpSubmit.isVisible();
    check(null, { "2FA submit button visible": () => is2faButtonVisible });
    await otpSubmit.click();

    const helloElement = page.getByTestId("welcome-message");
    await helloElement.waitFor({ state: "visible", timeout: 20000 });
    const helloText = (await helloElement.textContent()) || "";
    check(null, {
      "Logged in (Hello message present)": () => helloText.includes("Hello"),
    });

    // ----------------- NAVIGATION TO RAVE EDC -----------------
    const studyToggle = page.getByText("Studies", { exact: true }).first();
    await studyToggle.waitFor({ state: "visible", timeout: 15000 });
    let isStudyToggleVisible = await studyToggle.isVisible();
    check(null, { '"Studies" toggle visible': () => isStudyToggleVisible });
    await studyToggle.click();

    const studyName = page.getByRole("option", {
      name: /Production Rave Imaging Integration/,
    });
    await studyName.waitFor({
      state: "visible",
      timeout: 15000,
    });
    let isStudyOptionVisible = await studyName.isVisible();
    check(null, {
      'Study option "Production Rave Imaging Integration" visible': () =>
        isStudyOptionVisible,
    });
    await studyName.click();

    await page.waitForTimeout(3000);

    const appTabs = await page.getByTestId("application-tabs-test-id");
    await appTabs.waitFor({ state: "visible", timeout: 20000 });
    let areTabsVisible = await appTabs.isVisible();
    check(null, {
      "Application tabs container visible": () => areTabsVisible,
    });

    const raveEdcTab = await page.getByRole("tab", {
      name: "Rave EDC",
      exact: true,
    });

    const raveTabVisible = await raveEdcTab.isVisible();
    check(null, {
      '"Rave EDC" tab visible (outside / inside More)': () => raveTabVisible,
    });

    if (raveTabVisible) {
      console.log(
        "Rave EDC tab visible outside More dropdown, clicking it directly"
      );
      await raveEdcTab.click();
    } else {
      console.log("Rave EDC tab not visible, using More dropdown");
      const dropdown = page.getByTestId("application-tabs-dropdown-test-id");
      const moreButton = dropdown.getByRole("button", { name: "More" });

      await moreButton.waitFor({ state: "visible", timeout: 10000 });
      let isMoreVisible = await moreButton.isVisible();
      check(null, { '"More" button visible': () => isMoreVisible });
      await moreButton.click();

      const dropdownMenu = dropdown.locator(".onex-dropdown-menu");
      await dropdownMenu.waitFor({ state: "visible", timeout: 10000 });

      const raveEdcTabLink = dropdownMenu.getByText("Rave EDC", {
        exact: true,
      });
      await raveEdcTabLink.waitFor({ state: "visible", timeout: 10000 });
      let isRaveEdcInDropdownVisible = await raveEdcTabLink.isVisible();
      check(null, {
        '"Rave EDC" tab visible in More dropdown': () =>
          isRaveEdcInDropdownVisible,
      });
      await raveEdcTabLink.click();
    }

    await page.waitForLoadState("networkidle");

    // ---- ASSERTION 1 (as check): Navigated successfully to Rave EDC ----
    const patientsGrid = page.locator(
      'table[data-testid="site-level-patients-grid"]'
    );
    await patientsGrid.waitFor({ state: "visible", timeout: 60000 });
    let isPatientsGridVisible = await patientsGrid.isVisible();
    check(null, {
      "Patients grid visible (Rave EDC loaded)": () => isPatientsGridVisible,
    });

    // ----------------- PATIENT SEARCH -----------------
    const searchInput = page.locator('input[placeholder="Search"]');
    await searchInput.waitFor({ state: "visible", timeout: 30000 });
    let isSearchInputVisible = await searchInput.isVisible();
    check(null, { "Search input visible": () => isSearchInputVisible });

    await searchInput.fill("Monitor_01");
    await searchInput.press("Enter");

    await page.waitForTimeout(2000);

    const monitorLink = page.getByRole("link", {
      name: "Monitor_01",
      exact: true,
    });
    await monitorLink.waitFor({ state: "visible", timeout: 30000 });
    let isMonitorLinkVisible = await monitorLink.isVisible();
    check(null, {
      'Patient "Monitor_01" visible in grid': () => isMonitorLinkVisible,
    });

    // ----------------- OPEN PATIENT RECORD -----------------
    await monitorLink.click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(10000);

    // ----------------- EHR BADGE -----------------
    const target = page.locator('[data-testid="status-text-badge-idsuccess"]');

    await page.waitForTimeout(5000);

    /// ----------------- SIDEBAR: Screening → Vital Signs -----------------
    const screeningFolder = page.locator(
      "xpath=//a[contains(@class,'mcc-collapse-toggle')][.//span[normalize-space()='Screening']]"
    );

    await screeningFolder.waitFor({ state: "visible", timeout: 15000 });
    let isScreeningVisible = await screeningFolder.isVisible();
    check(null, {
      '"Screening" folder visible in sidebar': () => isScreeningVisible,
    });
    await screeningFolder.click();

    const vitalSignsLink = await page.locator(
      "xpath=//a[contains(@class,'crfLink')][.//span[normalize-space()='Vital Signs']]"
    );
    await vitalSignsLink.waitFor({ state: "visible", timeout: 30000 });
    let isVitalSignsVisible = await vitalSignsLink.isVisible();
    check(null, {
      '"Vital Signs" link visible under Screening': () => isVitalSignsVisible,
    });

    await vitalSignsLink.click();
    await page.waitForTimeout(3000);

   
    // Verify Temperature label is visible
    const temperatureLabel = page.getByText("Temperature:", { exact: true });
    await temperatureLabel.waitFor({ state: "visible", timeout: 10000 });
    let isTempLabelVisible = await temperatureLabel.isVisible();
    check(null, {
      '"Temperature:" label visible in Vital Signs form': () =>
        isTempLabelVisible,
    });

    // --- click EHR dropdown ---
    const ehrDropdownBtn = page.locator("#emr-dropdown-items");
    await ehrDropdownBtn.waitFor({ state: "visible", timeout: 15000 });
    let isEhrDropdownVisible = await ehrDropdownBtn.isVisible();
    check(null, {
      "EHR Data dropdown button visible": () => isEhrDropdownVisible,
    });
    await ehrDropdownBtn.click();

    // --- Click "View patient record" ---
    const viewPatientRecordBtn = page.locator("#ViewPatientRecordItem");
    await viewPatientRecordBtn.waitFor({ state: "visible", timeout: 15000 });
    let isViewPatientRecordVisible = await viewPatientRecordBtn.isVisible();
    check(null, {
      '"View patient record" menu item visible': () =>
        isViewPatientRecordVisible,
    });
    await viewPatientRecordBtn.click();

    // --- Wait for right-side slider ---
    const slider = page.getByTestId("ccda-offcanvas");
    await slider.waitFor({ state: "visible", timeout: 20000 });
    let isSliderVisible = await slider.isVisible();
    check(null, {
      "CCDA offcanvas slider visible": () => isSliderVisible,
    });

    // --- Wait for iframe inside the slider ---
    const iframeElement = page.locator("#ccdaIFrame");
    await iframeElement.waitFor({ state: "visible", timeout: 20000 });
    let isIframeVisible = await iframeElement.isVisible();
    check(null, {
      "CCDA iframe inside slider visible": () => isIframeVisible,
    });

    // --- Switch to iframe context ---
    const frame = await iframeElement.contentFrame();
    check(null, {
      "CCDA iframe content frame attached": () => frame !== null,
    });
    if (!frame) {
      throw new Error("Unable to get CCDA iframe content frame");
    }

    // --- Locate pseudonym value inside the iframe ---
    const pseudonymValue = frame
      .getByText("pseudonym:", { exact: false })
      .first();

    await pseudonymValue.waitFor({ state: "visible", timeout: 15000 });
    let isPseudonymVisible = await pseudonymValue.isVisible();
    check(null, {
      "Pseudonym value visible inside slider iframe": () => isPseudonymVisible,
    });

    await page.waitForTimeout(1500);

    await page.waitForTimeout(5000);
    await page.waitForLoadState("networkidle");

    await page.screenshot({
      path: `${baseName}-final.png`,
      fullPage: true,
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
    await page.close();
    await context.close();
  }
}
