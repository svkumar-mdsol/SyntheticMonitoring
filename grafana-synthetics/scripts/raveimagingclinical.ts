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
  
  const USERNAME = (await secrets.get("mdsolmonitoring-eunity-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-eunity-pwd")).trim();
  const TOTP_SECRET = (await secrets.get("mdsolmonitoring-eunity-otp")).trim();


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
    const isMfaVisible = await otpInput.isVisible();
    check(null, { "MFA input visible": () => isMfaVisible });

    const otp = generateTotp(TOTP_SECRET);
    await otpInput.fill(otp);

    const otpSubmit = page.getByTestId("2fa-submit-button");
    await otpSubmit.waitFor({ state: "visible", timeout: 10000 });
    const is2faButtonVisible = await otpSubmit.isVisible();
    check(null, { "2FA submit button visible": () => is2faButtonVisible });
    await otpSubmit.click();

    const helloElement = page.getByTestId("welcome-message");
    await helloElement.waitFor({ state: "visible", timeout: 10000 });
    const helloText = (await helloElement.textContent()) || "";
    check(null, {
      "Logged in (Hello message present)": () => helloText.includes("Hello"),
    });

    // ----------------- NAVIGATION -----------------
    await page
      .getByRole("button", { name: "Study groups expand_more", exact: true })
      .click();

    await page
      .getByRole("option", {
        name: "Medidata(ICRaveX) Medidata Solutions Worldwide",
        exact: true,
      })
      .click();

    await Promise.all([
      page.waitForNavigation(),
      page
        .getByRole("tab", {
          name: "Medical Imaging Clinical Trials",
          exact: true,
        })
        .click(),
    ]);

    const eunityLink = page.getByText("eUnity Monitoring", { exact: true });
    await eunityLink.waitFor({ state: "visible", timeout: 10000 });
    const isEunityVisible = await eunityLink.isVisible();
    check(null, { "eUnity Monitoring visible": () => isEunityVisible });
    await eunityLink.click();

    // Click subject '1178975'
    const subject = page.getByText("1178975", { exact: true });
    await subject.waitFor({ state: "visible", timeout: 20000 });
    const isSubjectVisible = await subject.isVisible();
    check(null, { "Subject 1178975 visible": () => isSubjectVisible });
    await subject.click();

    // Click Visits/Events 'eUnity Test 1'
    const visit = page.getByText("eUnity Test 1", { exact: true });
    await visit.waitFor({ state: "visible", timeout: 20000 });
    const isVisitVisible = await visit.isVisible();
    check(null, { "Visit eUnity Test 1 visible": () => isVisitVisible });
    await visit.click();

    // ----------------- Open In PACS (NEW TAB) -----------------
    const [pacsTab] = await Promise.all([
      context.waitForEvent("page"), // new tab
      (async () => {
        const openInPACS = page
          .getByText("Open In PACS", { exact: true })
          .first();
        await openInPACS.waitFor({ state: "visible", timeout: 10000 });
        const isOpenInPacsVisible = await openInPACS.isVisible();
        check(null, { "Open In PACS button visible": () => isOpenInPacsVisible });
        await openInPACS.click();
      })(),
    ]);

    await pacsTab.waitForLoadState("domcontentloaded");
    await pacsTab.waitForTimeout(4000);

    // Basic check that we actually got to the PACS viewer
    const pacsUrl = await pacsTab.url();
    check(null, {
      "PACS viewer opened": () =>
        pacsUrl.includes("imaging-viewer-clinical.imedidata.com"),
    });

    // ----------------- Reveal footer & pin tray -----------------
    await pacsTab.mouse.move(1980 / 2, 1080 - 5); // move to bottom
    await pacsTab.waitForTimeout(1200);

    const pinButton = pacsTab.locator(
      'button.pinBtn[title="Toggle series tray docking"]'
    );
    await pinButton.waitFor({ state: "visible", timeout: 5000 });
    const isPinVisible = await pinButton.isVisible();
    check(null, { "Series tray pin button visible": () => isPinVisible });
    await pinButton.click({ force: true });

    // ----------------- Click thumbnail by title SAG3.0 -----------------
    const sagThumb = pacsTab.locator('thumbnail-image-panel[title="SAG3.0"]');
    await sagThumb.waitFor({ state: "visible", timeout: 8000 });
    const isSagVisible = await sagThumb.isVisible();
    check(null, { "SAG3.0 thumbnail visible": () => isSagVisible });
    await sagThumb.click({ force: true });

    // ----------------- Advanced Visualization → 3D -----------------
    const advVizBtn = pacsTab.locator(
      'button.advancedVisualizationModeBtn[title="Advanced Visualization"]'
    );
    await advVizBtn.waitFor({ state: "visible", timeout: 8000 });
    const isAdvVizVisible = await advVizBtn.isVisible();
    check(null, {
      "Advanced Visualization button visible": () => isAdvVizVisible,
    });
    await advVizBtn.click({ force: true });

    await pacsTab.waitForTimeout(500);

    const opt3D = pacsTab.locator('a.dropdown-item[title="3D"]');
    await opt3D.waitFor({ state: "visible", timeout: 8000 });
    const is3DVisible = await opt3D.isVisible();
    check(null, { "3D mode option visible": () => is3DVisible });
    await opt3D.click({ force: true });

    await pacsTab.waitForTimeout(800);

    // ----------------- Warning modal: OK -----------------
    const okBtn = pacsTab.locator("button.popupBtn", { hasText: "OK" });
    await okBtn.waitFor({ state: "visible", timeout: 8000 });
    const isOkVisible = await okBtn.isVisible();
    check(null, { "Warning OK button visible": () => isOkVisible });
    await okBtn.click({ force: true });

    await pacsTab.waitForTimeout(1500);

    // ----------------- VERIFY THE 3D CANVAS IS VISIBLE -----------------
    const stageCanvas = pacsTab.locator("#mdiStage");
    await stageCanvas.waitFor({ state: "visible", timeout: 10000 });
    const isCanvasVisible = await stageCanvas.isVisible();
    check(null, { "3D Canvas #mdiStage visible": () => isCanvasVisible });

    await stageCanvas.focus();

    await pacsTab.screenshot({
      path: `${baseName}-pacs-3d-success.png`,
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