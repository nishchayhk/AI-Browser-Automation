
import "dotenv/config";

import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs/promises";

import { inspectForm } from "./form-inspector";
import {
  mapFieldsDeterministically,
  mapFieldsWithAI
} from "../ai/field-mapper";
import { fillFormFields } from "./form-filler";

import type { SubmissionData } from "../ai/schemas";

const BASE_URL = "http://127.0.0.1:4173";

// Company information supplied by the user.
// Later, this will come from the frontend and database.
const businessData = {
  businessName: "ABC Technologies",
  website: "https://example.com",
  category: "Software Company",
  contactName: "Demo User",
  email: "demo@example.com"
} satisfies SubmissionData;

/**
 * Inspect the current page, map its fields to user data,
 * and fill the fields using Playwright.
 */
async function inspectMapAndFill(
  page: import("playwright").Page,
  data: SubmissionData
): Promise<void> {
  console.log("\nInspecting current form...");

  const fields = await inspectForm(page);

  console.log(`Detected ${fields.length} form fields.`);

  // First try deterministic mapping.
  const deterministicMappings =
    mapFieldsDeterministically(fields, data);

  console.log(
    `Deterministic mappings: ${deterministicMappings.length}`
  );

  // Call AI only if some interactable fields remain unmapped.
  const deterministicFieldIds = new Set(
    deterministicMappings.map((mapping) => mapping.fieldId)
  );

  const deterministicDataKeys = new Set(
    deterministicMappings.map((mapping) => mapping.dataKey)
  );

  const hasUnmappedFields = fields.some((field) => {
    if (!field.canInteract) return false;

    if (
      field.fieldType === "radio" ||
      field.fieldType === "checkbox"
    ) {
      return false;
    }

    const fieldId = field.fieldId ?? field.fieldName;

    return Boolean(
      fieldId && !deterministicFieldIds.has(fieldId)
    );
  });

  const hasUnusedData = Object.keys(data).some(
    (key) => !deterministicDataKeys.has(key)
  );

  let mappings = deterministicMappings;

  if (hasUnmappedFields && hasUnusedData) {
    console.log("Some fields need semantic matching. Calling AI...");

    mappings = await mapFieldsWithAI(fields, data);
  } else {
    console.log("All eligible fields matched without AI.");
  }

  console.log("\nFinal field mappings:");
  console.table(mappings);

  // Fill fields using the final mappings.
  const report = await fillFormFields(
    page,
    fields,
    mappings,
    data
  );

  console.log("\nField filling report:");
  console.table(report.results);

  console.log(
    `Filled: ${report.filled}, Failed: ${report.failed}, Skipped: ${report.skipped}`
  );

  if (report.failed > 0) {
    throw new Error(
      `${report.failed} field(s) could not be filled. Check the filling report.`
    );
  }
}

async function runDemo(): Promise<void> {
  const screenshotDirectory = path.resolve(
    "artifacts/screenshots"
  );

  await fs.mkdir(screenshotDirectory, {
    recursive: true
  });

  const browser = await chromium.launch({
    headless: false
  });

  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    console.log("Opening the business directory demo...");

    await page.goto(`${BASE_URL}/directory/submit`, {
      waitUntil: "domcontentloaded"
    });

    // STEP 1: Inspect and automatically fill business details.
    console.log("\n========== STEP 1 ==========");

    const step1Data: SubmissionData = {
      businessName: businessData.businessName,
      website: businessData.website,
      category: businessData.category
    };

    await inspectMapAndFill(page, step1Data);

    await page.screenshot({
      path: path.join(
        screenshotDirectory,
        "step-1-filled.png"
      ),
      fullPage: true
    });

    console.log(
      "\nStep 1 completed. Moving to contact details..."
    );

    await page
      .getByRole("button", {
        name: "Continue to Contact Details"
      })
      .click();

    await page.waitForURL("**/directory/step2");

    // STEP 2: Inspect and automatically fill contact details.
    console.log("\n========== STEP 2 ==========");

    const step2Data: SubmissionData = {
      contactName: businessData.contactName,
      email: businessData.email
    };

    await inspectMapAndFill(page, step2Data);

    await page.screenshot({
      path: path.join(
        screenshotDirectory,
        "step-2-filled.png"
      ),
      fullPage: true
    });

    console.log(
      "\nStep 2 completed. Ready to submit the listing."
    );

    // For this local demo, submission is performed automatically.
    // In a real application, add a human approval step here.
    await page
      .getByRole("button", {
        name: "Submit Business Listing"
      })
      .click();

    // VERIFY SUBMISSION.
    const confirmation = page.getByRole("heading", {
      name: "Registration Submitted Successfully"
    });

    await confirmation.waitFor({
      state: "visible",
      timeout: 10000
    });

    const confirmationText =
      await page.locator("main").innerText();

    if (
      !confirmationText.includes(
        businessData.businessName
      )
    ) {
      throw new Error(
        "Confirmation did not contain the expected business name."
      );
    }

    const reference = await page
      .locator("main p")
      .filter({
        hasText: "Reference:"
      })
      .innerText();

    await page.screenshot({
      path: path.join(
        screenshotDirectory,
        "submission-confirmed.png"
      ),
      fullPage: true
    });

    console.log("\nAutomation completed successfully!");
    console.log(reference);

    console.log(
      `Screenshots saved in: ${screenshotDirectory}`
    );
  } catch (error) {
    console.error("\nAutomation failed:", error);

    await page
      .screenshot({
        path: path.join(
          screenshotDirectory,
          "failure.png"
        ),
        fullPage: true
      })
      .catch(() => undefined);

    process.exitCode = 1;
  } finally {
    await context.close();
    await browser.close();
  }
}

runDemo().catch((error) => {
  console.error(
    "Unexpected automation error:",
    error
  );

  process.exitCode = 1;
});
