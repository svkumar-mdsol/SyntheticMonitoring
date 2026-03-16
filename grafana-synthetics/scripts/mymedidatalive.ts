// To run:
// K6_BROWSER_HEADLESS=False k6 run -e VUS=1 grafana-synthetics/scripts/mymedidatalive.ts

import { browser } from "k6/browser";
import crypto from "k6/crypto";
import { check, sleep } from "k6";
import secrets from "k6/secrets";
import exec from "k6/execution";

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
  const loginUrl = "https://www.mymedidata.com/login";

  // Secrets (async inside default function)
  const USERNAME = (await secrets.get("mdsolmonitoring-mymedidatalive-username")).trim();
  const PASSWORD = (await secrets.get("mdsolmonitoring-mymedidatalive-pwd")).trim();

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
    await page.locator("//input[@data-testid='email-username']").fill(USERNAME);
    await page.locator("//button[text()='NEXT']").click();
    await page.locator("//input[@data-testid='password']").fill(PASSWORD);
    await page.locator("//button[text()='SUBMIT']").click();

// #################### Navigation to mymedidata (My Studies) default landing page ########################
    const myStudiesTitle = page.locator("//h3[text()='My Studies']");
    await myStudiesTitle.waitFor({ state: "visible", timeout: 30000 });
    await check(myStudiesTitle, {
      "Navigation to mymedidata (My Studies) landing page successful": (el) => el && el.isVisible(),
    });

// #################### Navigation to Read CA Bill of Rights page  ########################
    await page.locator("//h4[text()='S8J_R10_2021']").click();
    await page.locator("//button[text()='CONTINUE']").click();
    const ReadCABillOfRightsTitle = page.locator("//h2[text()='Read CA Bill of Rights']");
    await ReadCABillOfRightsTitle.waitFor({ state: "visible", timeout: 30000 });
    await check(ReadCABillOfRightsTitle, {
      "Navigation to Read CA Bill of Rights page successful": (el) => el && el.isVisible(),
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
