
import "dotenv/config";

import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

import { inspectForm } from "./form-inspector.js";
import {
  mapFieldsDeterministically,
  mapFieldsWithAI
} from "../ai/field-mapper.js";
import {
  fillFormFields,
  verifyFormFields
} from "./form-filler.js";
import type {
  SubmissionData,
  FieldMapping
} from "../ai/schemas.js";
import { navigateToNextStep } from "./step-navigator.js";

const companyProfile: SubmissionData = {
  businessName: "Demo Technologies",
  website: "https://example.com",
  category: "Software Company",

  contactPerson: "Demo User",
  contactEmail: "demo@example.com",
  phone: "9876543210"
};

async function processCurrentStep(
  page: import("playwright").Page,
  stepName: string
) {
  console.log(`\n========== ${stepName} ==========`);

  // Inspect only visible, interactive fields on this step.
  const detectedFields = await inspectForm(page);

  const fields = detectedFields.filter(
    field => field.visible && field.canInteract
  );

  console.log(`Interactive fields: ${fields.length}`);

  // Deterministic mapping first.
  const deterministicMappings = mapFieldsDeterministically(
    fields,
    companyProfile
  );

  let aiMappings: FieldMapping[] = [];

  // AI can identify semantic fields that deterministic mapping misses.
  try {
    aiMappings = await mapFieldsWithAI(fields, companyProfile);
  } catch (error) {
    console.log("AI mapping unavailable; using deterministic mappings.");
    console.error(error);
  }

  // Prefer deterministic mappings when the same field is mapped twice.
  const mappingByField = new Map(
    deterministicMappings.map(mapping => [
      mapping.fieldId,
      mapping
    ])
  );

  for (const mapping of aiMappings) {
    if (!mappingByField.has(mapping.fieldId)) {
      mappingByField.set(mapping.fieldId, mapping);
    }
  }

  const mappings = [...mappingByField.values()];

  console.log(`Mappings: ${mappings.length}`);

  const fillReport = await fillFormFields(
    page,
    fields,
    mappings,
    companyProfile
  );

  console.log("Fill report:", fillReport);

  const verificationReport = await verifyFormFields(
    page,
    fields,
    mappings,
    companyProfile
  );

  console.log("Verification report:", verificationReport);

  const allVerified =
    mappings.length > 0 &&
    fillReport.failed === 0 &&
    fillReport.skipped === 0 &&
    fillReport.filled === mappings.length &&
    verificationReport.verified === mappings.length &&
    verificationReport.mismatched === 0 &&
    verificationReport.failed === 0;

  if (!allVerified) {
    throw new Error(
      `${stepName} could not be completely filled and verified.`
    );
  }

  console.log(`${stepName}: All mapped fields verified.`);
}

async function runMultiStepAutomation() {
  const browser = await chromium.launch({
    headless: false
  });

  const page = await browser.newPage();

  try {
    console.log("Starting multi-step form automation.");

    await page.goto("http://127.0.0.1:4175/", {
      waitUntil: "domcontentloaded",
      timeout: 30000
    });

    // STEP 1: Business information
    await page.waitForFunction(
      () =>
        document.querySelector("#progress")?.textContent ===
        "Step 1 of 3"
    );

    await processCurrentStep(page, "Step 1 - Business Information");

const step1Navigation = await navigateToNextStep(page);

if (!step1Navigation.navigated) {
  throw new Error("Could not navigate from Step 1.");
}

await page.waitForFunction(
  () =>
    document.querySelector("#progress")?.textContent ===
    "Step 2 of 3"
);

    // STEP 2: Contact information
    await processCurrentStep(page, "Step 2 - Contact Information");

const step2Navigation = await navigateToNextStep(page);

if (!step2Navigation.navigated) {
  throw new Error("Could not navigate from Step 2.");
}

await page.waitForFunction(
  () =>
    document.querySelector("#progress")?.textContent ===
    "Step 3 of 3"
);

    // STEP 3: Verify the review page.
    console.log("\n========== STEP 3 - REVIEW ==========");

    const reviewText = await page.locator("#reviewDetails").innerText();

    const expectedValues = [
      "Demo Technologies",
      "https://example.com",
      "Software Company",
      "Demo User",
      "demo@example.com",
      "9876543210"
    ];

    const missingValues = expectedValues.filter(
      value => !reviewText.includes(value)
    );

    if (missingValues.length > 0) {
      throw new Error(
        `Review page is missing values: ${missingValues.join(", ")}`
      );
    }

    console.log("All six company profile values are visible on the review page.");

    // Save screenshot of the completed review.
    const screenshotDirectory = path.resolve(
      "artifacts",
      "screenshots"
    );

    await mkdir(screenshotDirectory, { recursive: true });

    const screenshotPath = path.join(
      screenshotDirectory,
      "multi-step-review.png"
    );

    await page.screenshot({
      path: screenshotPath,
      fullPage: true
    });

    console.log(`Screenshot saved: ${screenshotPath}`);

    console.log("\n========== FINAL RESULT ==========");
    console.log("Step 1: Verified");
    console.log("Step 2: Verified");
    console.log("Step 3: Review values verified");
    console.log("Form submitted: No");

    console.log("\nMulti-step automation completed successfully.");
  } catch (error) {
    console.error("\nMulti-step automation failed:", error);
    throw error;
  } finally {
    await browser.close();
  }
}

runMultiStepAutomation().catch(() => {
  process.exitCode = 1;
});
