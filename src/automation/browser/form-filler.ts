import type { Page, Locator } from "playwright";

import type {
  FormField,
  FieldMapping,
  SubmissionData,
} from "../ai/schemas.js";

export interface FieldFillResult {
  fieldId: string;
  dataKey: string;
  status: "filled" | "failed" | "skipped";
  message: string;
}

export interface FormFillReport {
  total: number;
  filled: number;
  failed: number;
  skipped: number;
  results: FieldFillResult[];
}

export interface FieldVerificationResult {
  fieldId: string;
  dataKey: string;
  status: "verified" | "mismatch" | "failed";
  expected: string;
  actual: string;
  message: string;
}

export interface FormVerificationReport {
  total: number;
  verified: number;
  mismatched: number;
  failed: number;
  results: FieldVerificationResult[];
}

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function escapeCssAttribute(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\a ")
    .replace(/\r/g, "\\d ");
}

/**
 * Get the mapping identifier for a form field.
 */
function getMappingFieldId(field: FormField): string | null {
  if (field.fieldType === "radio" || field.fieldType === "checkbox") {
    return field.groupName ?? field.fieldName ?? field.fieldId;
  }

  return field.fieldId ?? field.fieldName;
}

/**
 * Find a website field or a radio/checkbox group.
 * Supports DOM id, name, placeholder, aria-label, and visible element resolution.
 */
async function findFieldLocator(
  page: Page,
  field: FormField,
  mappedFieldId: string
): Promise<Locator | null> {
  if (field.fieldType === "radio" || field.fieldType === "checkbox") {
    const groupName =
      field.groupName ?? field.fieldName ?? mappedFieldId;

    const selector =
      `input[type="${field.fieldType}"]` +
      `[name="${escapeCssAttribute(groupName)}"]`;

    const group = page.locator(selector);

    return (await group.count()) > 0 ? group : null;
  }

  const selectors: string[] = [];

  // 1. By fieldId if it's a real DOM id
  if (field.fieldId && !field.fieldId.startsWith("field-")) {
    selectors.push(`[id="${escapeCssAttribute(field.fieldId)}"]`);
  }

  // 2. By DOM name attribute
  if (field.fieldName) {
    selectors.push(`[name="${escapeCssAttribute(field.fieldName)}"]`);
  }

  // 3. By placeholder attribute
  if (field.placeholder) {
    selectors.push(
      `input[placeholder="${escapeCssAttribute(field.placeholder)}"]`,
      `textarea[placeholder="${escapeCssAttribute(field.placeholder)}"]`
    );
  }

  // 4. By aria-label attribute
  if (field.accessibleName) {
    selectors.push(`[aria-label="${escapeCssAttribute(field.accessibleName)}"]`);
  }

  // 5. Fallback for synthetic field IDs (field-<placeholder-slug>)
  if (field.fieldId && field.fieldId.startsWith("field-")) {
    selectors.push(`[id="${escapeCssAttribute(field.fieldId)}"]`);
  }

  for (const selector of selectors) {
    const locator = page.locator(selector);
    const count = await locator.count().catch(() => 0);

    if (count === 1) {
      return locator;
    }

    if (count > 1) {
      // Find the first visible element among duplicates
      for (let i = 0; i < count; i++) {
        const item = locator.nth(i);
        const isVis = await item.isVisible().catch(() => false);
        if (isVis) {
          return item;
        }
      }
      return locator.first();
    }
  }

  return null;
}

/**
 * Select a radio option using its value or associated label.
 */
async function selectRadioOption(
  locator: Locator,
  value: unknown
): Promise<void> {
  if (typeof value !== "string") {
    throw new Error("Radio value must be a string.");
  }

  const options = await locator.evaluateAll((elements) => {
    return elements.map((element: Element) => {
      const input = element as HTMLInputElement;

      return {
        value: input.value,
        labels: Array.from(input.labels ?? []).map(
          (label: HTMLLabelElement) => label.innerText.trim()
        ),
      };
    });
  });

  const target = normalize(value);

  const index = options.findIndex((option) => {
    return (
      normalize(option.value) === target ||
      option.labels.some((label: string) => normalize(label) === target)
    );
  });

  if (index === -1) {
    throw new Error(`No radio option matches "${value}".`);
  }

  const selectedRadio = locator.nth(index);

  await selectedRadio.check();

  if (!(await selectedRadio.isChecked())) {
    throw new Error(`Radio option "${value}" could not be selected.`);
  }
}

/**
 * Set checkbox state.
 */
async function setCheckbox(
  locator: Locator,
  value: unknown
): Promise<void> {
  if (typeof value !== "boolean") {
    throw new Error("Checkbox value must be true or false.");
  }

  if ((await locator.count()) !== 1) {
    throw new Error("Expected exactly one checkbox.");
  }

  await locator.setChecked(value);
}

/**
 * Fill one supported field.
 * Handles masked inputs (such as react-international-phone-input with prefilled +91)
 * using real keypress events when standard fill is ignored.
 */
async function fillOneField(
  locator: Locator,
  field: FormField,
  value: unknown
): Promise<void> {
  if (field.fieldType === "radio") {
    await selectRadioOption(locator, value);
    return;
  }

  if (field.fieldType === "checkbox") {
    await setCheckbox(locator, value);
    return;
  }

  if (value === null || value === undefined) {
    throw new Error("Supplied value is empty.");
  }

  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error("Only string and number values are supported.");
  }

  const stringValue = String(value);

  if (field.fieldType === "select") {
    const matchingOption = field.options.find(
      (option) => normalize(option) === normalize(stringValue)
    );

    if (!matchingOption) {
      throw new Error(`Dropdown option "${stringValue}" was not found.`);
    }

    await locator.selectOption({ label: matchingOption });
    return;
  }

  const supportedTypes = [
    "text",
    "email",
    "url",
    "tel",
    "search",
    "number",
    "password",
    "date",
    "textarea",
  ];

  if (!supportedTypes.includes(field.fieldType)) {
    throw new Error(`Unsupported field type: ${field.fieldType}`);
  }

  // Special handling for Phone / Tel inputs (handles masked inputs like react-international-phone-input)
  const isPhoneField =
    field.fieldType === "tel" ||
    /phone|mobile/i.test(field.fieldName || "") ||
    /phone|mobile/i.test(field.fieldId || "");

  if (isPhoneField) {
    await locator.click();
    const existingVal = await locator.inputValue().catch(() => "");
    const digitsOnly = stringValue.replace(/\D/g, "");

    // If already prefilled with country code prefix (e.g. "+91 " or "+1 "), type the subscriber digits
    if (existingVal && existingVal.trim().startsWith("+") && !stringValue.startsWith("+")) {
      await locator.pressSequentially(digitsOnly, { delay: 25 });
    } else {
      // Clear and fill
      await locator.press("ControlOrMeta+A").catch(() => {});
      await locator.fill(stringValue).catch(async () => {
        await locator.pressSequentially(stringValue, { delay: 25 });
      });
    }

    // Check if value settled properly; if reverted to just prefix, retry with pressSequentially
    const afterFill = await locator.inputValue().catch(() => "");
    if (!afterFill.includes(digitsOnly) && afterFill.trim().startsWith("+")) {
      await locator.click();
      await locator.pressSequentially(digitsOnly, { delay: 25 });
    }
  } else {
    // Standard text / textarea / email / url / number
    await locator.click().catch(() => {});
    await locator.fill(stringValue);
  }
}

/**
 * Fill website fields using validated mappings.
 * Does not submit the form.
 */
export async function fillFormFields(
  page: Page,
  fields: FormField[],
  mappings: FieldMapping[],
  data: SubmissionData
): Promise<FormFillReport> {
  const results: FieldFillResult[] = [];

  const seenFieldIds = new Set<string>();
  const seenDataKeys = new Set<string>();

  for (const mapping of mappings) {
    const { fieldId, dataKey } = mapping;

    if (seenFieldIds.has(fieldId) || seenDataKeys.has(dataKey)) {
      results.push({
        fieldId,
        dataKey,
        status: "skipped",
        message: "Duplicate mapping ignored.",
      });
      continue;
    }

    seenFieldIds.add(fieldId);
    seenDataKeys.add(dataKey);

    const matchingFields = fields.filter(
      (field) => getMappingFieldId(field) === fieldId
    );

    if (matchingFields.length === 0) {
      results.push({
        fieldId,
        dataKey,
        status: "failed",
        message: "No matching inspected field found.",
      });
      continue;
    }

    const field = matchingFields[0];

    if (!matchingFields.some((item) => item.canInteract)) {
      results.push({
        fieldId,
        dataKey,
        status: "skipped",
        message: "Field is hidden or disabled.",
      });
      continue;
    }

    if (!(dataKey in data)) {
      results.push({
        fieldId,
        dataKey,
        status: "failed",
        message: "Data key does not exist.",
      });
      continue;
    }

    try {
      const locator = await findFieldLocator(page, field, fieldId);

      if (!locator) {
        throw new Error("Could not locate the website field.");
      }

      if (field.fieldType !== "radio" && field.fieldType !== "checkbox") {
        if (!(await locator.isVisible())) {
          throw new Error("Field is not visible.");
        }

        if (!(await locator.isEnabled())) {
          throw new Error("Field is disabled.");
        }
      }

      await fillOneField(locator, field, data[dataKey]);

      results.push({
        fieldId,
        dataKey,
        status: "filled",
        message: "Field filled successfully.",
      });
    } catch (error) {
      results.push({
        fieldId,
        dataKey,
        status: "failed",
        message:
          error instanceof Error
            ? error.message
            : "Unknown filling error.",
      });
    }
  }

  const filled = results.filter((item) => item.status === "filled").length;
  const failed = results.filter((item) => item.status === "failed").length;
  const skipped = results.filter((item) => item.status === "skipped").length;

  return {
    total: results.length,
    filled,
    failed,
    skipped,
    results,
  };
}

/**
 * Verify actual browser values after filling.
 * Does not modify or submit the form.
 */
export async function verifyFormFields(
  page: Page,
  fields: FormField[],
  mappings: FieldMapping[],
  data: SubmissionData
): Promise<FormVerificationReport> {
  const results: FieldVerificationResult[] = [];

  for (const mapping of mappings) {
    const { fieldId, dataKey } = mapping;

    const matchingFields = fields.filter(
      (field) => getMappingFieldId(field) === fieldId
    );

    const expectedValue = data[dataKey];

    if (matchingFields.length === 0 || !(dataKey in data)) {
      results.push({
        fieldId,
        dataKey,
        status: "failed",
        expected: String(expectedValue ?? ""),
        actual: "",
        message: "Field or data key not found.",
      });
      continue;
    }

    const field = matchingFields[0];

    try {
      const locator = await findFieldLocator(page, field, fieldId);

      if (!locator) {
        throw new Error("Could not locate the website field.");
      }

      let actualValue = "";
      let matches = false;

      if (field.fieldType === "radio") {
        if (typeof expectedValue !== "string") {
          throw new Error("Radio expected value must be a string.");
        }

        const radioOptions = await locator.evaluateAll((elements: Element[]) => {
          return elements.map((element) => {
            const input = element as HTMLInputElement;

            return {
              value: input.value,
              checked: input.checked,
              labels: Array.from(input.labels ?? []).map(
                (label: HTMLLabelElement) => label.innerText.trim()
              ),
            };
          });
        });

        const checkedOption = radioOptions.find((opt) => opt.checked);

        if (checkedOption) {
          actualValue = checkedOption.value;

          const target = normalize(expectedValue);
          matches =
            normalize(checkedOption.value) === target ||
            checkedOption.labels.some(
              (label: string) => normalize(label) === target
            );
        } else {
          actualValue = "none";
          matches = false;
        }
      } else if (field.fieldType === "checkbox") {
        if (typeof expectedValue !== "boolean") {
          throw new Error("Checkbox expected value must be a boolean.");
        }

        if ((await locator.count()) !== 1) {
          throw new Error("Expected exactly one checkbox.");
        }

        const checked = await locator.isChecked();

        actualValue = String(checked);
        matches = checked === expectedValue;
      } else if (field.fieldType === "select") {
        if (typeof expectedValue !== "string") {
          throw new Error("Select expected value must be a string.");
        }

        actualValue = await locator.inputValue();

        matches =
          normalize(actualValue) === normalize(expectedValue);

        if (!matches) {
          const selectedOption = locator.locator("option:checked");
          actualValue = await selectedOption.first().innerText();

          matches =
            normalize(actualValue) === normalize(expectedValue);
        }
      } else {
        actualValue = await locator.inputValue();

        // 1. Direct normalized match
        matches =
          normalize(actualValue) === normalize(String(expectedValue));

        // 2. Phone number match (comparing digit sequences with country codes like +91)
        const isPhoneField =
          field.fieldType === "tel" ||
          /phone|mobile/i.test(field.fieldName || "") ||
          /phone|mobile/i.test(field.fieldId || "");

        if (!matches && isPhoneField) {
          const expectedDigits = String(expectedValue).replace(/\D/g, "");
          const actualDigits = actualValue.replace(/\D/g, "");

          matches =
            (expectedDigits.length >= 7 && actualDigits.endsWith(expectedDigits)) ||
            (actualDigits.length >= 7 && expectedDigits.endsWith(actualDigits));
        }

        // 3. Textarea / whitespace normalized match
        if (!matches && (field.fieldType === "textarea" || actualValue.includes("\n"))) {
          matches =
            actualValue.replace(/\s+/g, " ").trim() ===
            String(expectedValue).replace(/\s+/g, " ").trim();
        }
      }

      results.push({
        fieldId,
        dataKey,
        status: matches ? "verified" : "mismatch",
        expected: String(expectedValue),
        actual: actualValue,
        message: matches
          ? "Browser value verified successfully."
          : "Browser value does not match expected value.",
      });
    } catch (error) {
      results.push({
        fieldId,
        dataKey,
        status: "failed",
        expected: String(expectedValue ?? ""),
        actual: "",
        message:
          error instanceof Error
            ? error.message
            : "Unknown verification error.",
      });
    }
  }

  const verified = results.filter((item) => item.status === "verified").length;
  const mismatched = results.filter((item) => item.status === "mismatch").length;
  const failed = results.filter((item) => item.status === "failed").length;

  return {
    total: results.length,
    verified,
    mismatched,
    failed,
    results,
  };
}
