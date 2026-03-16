// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/deviceprovisioning.ts

import { browser } from "k6/browser";
import { check, sleep } from "k6";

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

// Helper function to wait for field to be cleared with polling
async function waitForFieldCleared(field, maxWaitMs = 5000) {
  const startTime = Date.now();
  let value = await field.inputValue();
  while (value !== "" && Date.now() - startTime < maxWaitMs) {
    await new Promise(resolve => setTimeout(resolve, 200));
    value = await field.inputValue();
  }
  return value;
}

// ----------------- TEST FLOW -----------------
export default async function () {
  const returnportal = "https://medidataportal.c3isolutions.com/medidatadevicereturn/login-home.php";
  const replacementportal = "https://medidataportal.c3isolutions.com/medidatareplacement/login-home.php";
  const baseName = "deviceprovisioning";

  const context = await browser.newContext();
  const page = await context.newPage();

  try {
// #################### Navigation to Medidata Device Return Portal page ########################
    await page.goto(returnportal, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    sleep(3);
    const returnPortalTitle = page.locator("//h2[text()='Medidata Device Return Portal']");
    await returnPortalTitle.waitFor({ state: "visible", timeout: 20000 });
    const isReturnPortalVisible = await returnPortalTitle.isVisible();
    check(isReturnPortalVisible, {
      "Navigation to Medidata Device Return Portal page successful": isReturnPortalVisible,
    });
    // Check enter value in study field and clear fields on Medidata Device Return Portal page
    const studyField = page.locator("//input[@placeholder='Enter Study']");
    await studyField.fill("Test Study");
    const studyValue = await studyField.inputValue();
    check(studyValue === "Test Study", {
      "Study field accepts input on Medidata Device Return Portal page": studyValue === "Test Study",
    });
    
    // Override window.confirm to auto-accept dialogs
    await page.evaluate(() => {
      window.confirm = () => true;
    });
    
    // Clear study field by click on Clear Fields button
    const clearFieldsButton = page.locator("//input[@value='Clear Fields']");
    await clearFieldsButton.click();
    sleep(1);
    const clearedStudyValue = await studyField.inputValue();
    check(clearedStudyValue === "", {
      "Study field can be cleared on Medidata Device Return Portal page": clearedStudyValue === "",
    });

// #################### Navigation to Medidata Device Replacement Portal page ########################
    await page.goto(replacementportal, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    sleep(3);
    const replacementPortalTitle = page.locator("//h2[text()='Medidata Device Replacement Portal']");
    await replacementPortalTitle.waitFor({ state: "visible", timeout: 20000 });
    const isReplacementPortalVisible = await replacementPortalTitle.isVisible();
    check(isReplacementPortalVisible, {
      "Navigation to Medidata Device Replacement Portal page successful": isReplacementPortalVisible,
    });
    // Check enter value in study field and clear fields on Medidata Device Replacement Portal page
    const replacementStudyField = page.locator("//input[@placeholder='Enter Study']");
    await replacementStudyField.fill("Test Study");
    const replacementStudyValue = await replacementStudyField.inputValue();
    check(replacementStudyValue === "Test Study", {
      "Study field accepts input on Medidata Device Replacement Portal page": replacementStudyValue === "Test Study",
    });
    
    // Override window.confirm to auto-accept dialogs
    await page.evaluate(() => {
      window.confirm = () => true;
    });
    
    // Clear study field by click on Clear Fields button
    const clearFieldsButtonReplacement = page.locator("//input[@value='Clear Fields']");
    await clearFieldsButtonReplacement.click();
    sleep(1);
    const clearedReplacementStudyValue = await replacementStudyField.inputValue();
    check(clearedReplacementStudyValue === "", {
      "Study field can be cleared on Medidata Device Replacement Portal page": clearedReplacementStudyValue === "",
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
    throw err;
  } finally {
    await page.close();
    await context.close();
  }
}