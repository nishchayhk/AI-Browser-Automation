
import "dotenv/config";

import { chromium } from "playwright";

import { inspectForm } from "./form-inspector";
import {
  mapFieldsDeterministically,
  mapFieldsWithAI
} from "../ai/field-mapper";
import {
  fillFormFields,
  verifyFormFields
} from "./form-filler";

import type { SubmissionData } from "../ai/schemas";

const TEST_URL = "http://127.0.0.1:4174";

// Sample data supplied by the user.
const testData = {
  fullName: "Demo User",
  contactEmail: "demo@example.com",
  department: "Engineering",
  contactMethod: "phone",
  newsletter: true,
  message: "I am interested in your services."
} satisfies SubmissionData;

async function main(): Promise<void> {
  const browser = await chromium.launch({
    headless: false
  });

  const page = await browser.newPage();

  try {
    console.log("Opening variation demo website...");

    await page.goto(TEST_URL, {
      waitUntil: "domcontentloaded"
    });

    // Step 1: Inspect website fields.
    console.log("\nInspecting form fields...");

    const fields = await inspectForm(page);

    console.log(`Detected ${fields.length} fields.`);

    // Step 2: Generate deterministic mappings first.
    const deterministicMappings =
      mapFieldsDeterministically(fields, testData);

    console.log("\nDeterministic mappings:");
    console.table(deterministicMappings);

    // Step 3: Use AI only if ordinary fields remain unmapped.
    const mappedFieldIds = new Set(
      deterministicMappings.map((item) => item.fieldId)
    );

    const mappedDataKeys = new Set(
      deterministicMappings.map((item) => item.dataKey)
    );

    const hasUnmappedFields = fields.some((field) => {
      if (!field.canInteract) return false;

      if (
        field.fieldType === "radio" ||
        field.fieldType === "checkbox"
      ) {
        return false;
      }

      const id = field.fieldId ?? field.fieldName;

      return Boolean(id && !mappedFieldIds.has(id));
    });

    const hasUnusedData = Object.keys(testData).some(
      (key) => !mappedDataKeys.has(key)
    );

    let mappings = deterministicMappings;

    if (hasUnmappedFields && hasUnusedData) {
      console.log("\nCalling AI mapper...");

      mappings = await mapFieldsWithAI(fields, testData);
    }

    console.log("\nFinal mappings:");
    console.table(mappings);

    // Step 4: Fill website fields.
    console.log("\nFilling form fields...");

    const report = await fillFormFields(
      page,
      fields,
      mappings,
      testData
    );

    console.log("\nForm filling report:");
    console.table(report.results);

    console.log("\nSummary:");
    console.log(`Total: ${report.total}`);
    console.log(`Filled: ${report.filled}`);
    console.log(`Failed: ${report.failed}`);
    console.log(`Skipped: ${report.skipped}`);

    if (report.failed > 0) {
      throw new Error(
        `${report.failed} field(s) failed to fill.`
      );
    }

    // Step 5: Verify actual browser values.
console.log("\nVerifying browser form values...");

const verification = await verifyFormFields(
  page,
  fields,
  mappings,
  testData
);

console.log("\nVerification report:");
console.table(verification.results);

console.log("\nVerification summary:");
console.log(`Total: ${verification.total}`);
console.log(`Verified: ${verification.verified}`);
console.log(`Mismatched: ${verification.mismatched}`);
console.log(`Failed: ${verification.failed}`);

if (
  verification.mismatched > 0 ||
  verification.failed > 0
) {
  throw new Error("Form verification failed.");
}

    // Step 5: Take a screenshot.
    await page.screenshot({
      path: "artifacts/screenshots/variation-filled.png",
      fullPage: true
    });

    console.log("\nForm filling test completed successfully.");
    console.log("The form has NOT been submitted.");
  } catch (error) {
    console.error("\nTest failed:", error);

    await page.screenshot({
      path: "artifacts/screenshots/variation-failure.png",
      fullPage: true
    }).catch(() => undefined);

    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error("Unexpected test error:", error);
  process.exitCode = 1;
});
