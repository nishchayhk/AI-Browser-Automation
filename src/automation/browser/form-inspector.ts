import type { Page } from "playwright";

export interface DetectedFormField {
  tagName: string;
  label: string | null;
  accessibleName: string | null;
  placeholder: string | null;
  fieldId: string | null;
  fieldName: string | null;
  fieldType: string;
  required: boolean;
  disabled: boolean;
  visible: boolean;
  canInteract: boolean;
  groupName: string | null;
  options: string[];
}

/**
 * Creates a clean slug from text to serve as a synthetic fieldId.
 */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[*:]/g, "")
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Inspects the current page for form controls.
 * Supports standard forms, dynamically rendered SPAs (React/Vue/Next.js),
 * and forms without enclosing <form> tags.
 */
export async function inspectForm(
  page: Page
): Promise<DetectedFormField[]> {
  // 1. Wait up to 5s for interactive form controls to appear in DOM (handles SPA / hydration delays)
  const selector =
    "form input:not([type='hidden']):not([type='submit']):not([type='button']):not([type='reset']), " +
    "form select, form textarea, " +
    "input:not([type='hidden']):not([type='submit']):not([type='button']):not([type='reset']), " +
    "select, textarea";

  try {
    await page.waitForSelector(selector, {
      state: "attached",
      timeout: 5000,
    });
  } catch {
    // If timeout, proceed to check if any elements exist
  }

  // Brief pause to allow JavaScript-rendered masks/defaults (like +91) to settle
  await page.waitForTimeout(500);

  const elements = page.locator(selector);
  const rawCount = await elements.count();
  const fields: DetectedFormField[] = [];
  const seenElements = new Set<string>();

  for (let index = 0; index < rawCount; index++) {
    const locator = elements.nth(index);

    const metadata = await locator.evaluate((element, idx) => {
      const control = element as
        | HTMLInputElement
        | HTMLSelectElement
        | HTMLTextAreaElement;

      // Extract explicit <label> associations
      const labels = Array.from(control.labels ?? [])
        .map((label) => label.innerText.trim())
        .filter(Boolean);

      const ariaLabel = control.getAttribute("aria-label")?.trim();
      const ariaLabelledBy = control.getAttribute("aria-labelledby");

      const referencedLabel = ariaLabelledBy
        ? ariaLabelledBy
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.innerText.trim())
            .filter((text): text is string => Boolean(text))
            .join(" ")
        : null;

      // Check placeholder
      const placeholder = control.getAttribute("placeholder")?.trim() || null;

      // Check preceding label or parent container text if label is missing
      let contextualLabel: string | null = null;
      if (labels.length === 0 && !ariaLabel && !referencedLabel) {
        // Look for preceding sibling element with text
        const prev = control.previousElementSibling;
        if (prev && prev.textContent) {
          const text = prev.textContent.trim();
          if (text.length > 0 && text.length < 60) {
            contextualLabel = text;
          }
        }
      }

      const label = labels.join(" ") || contextualLabel || null;

      const accessibleName =
        ariaLabel || referencedLabel || label || placeholder || null;

      const options =
        control instanceof HTMLSelectElement
          ? Array.from(control.options)
              .filter((option) => option.value !== "")
              .map((option) => option.text.trim())
          : [];

      const type =
        control instanceof HTMLSelectElement
          ? "select"
          : control instanceof HTMLTextAreaElement
          ? "textarea"
          : (control as HTMLInputElement).type || "text";

      const groupName =
        type === "radio" || type === "checkbox"
          ? control.name || null
          : null;

      const rawId = control.id?.trim() || null;
      const rawName = control.getAttribute("name")?.trim() || null;

      // Compute a clean, guaranteed non-null fieldId
      let computedFieldId = rawId || rawName;
      if (!computedFieldId) {
        if (placeholder) {
          const cleanPlaceholder = placeholder.replace(/[*:]/g, "").trim();
          computedFieldId = `field-${cleanPlaceholder
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")}`;
        } else if (accessibleName) {
          computedFieldId = `field-${accessibleName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")}`;
        } else {
          computedFieldId = `field-${type}-${idx}`;
        }
      }

      return {
        tagName: control.tagName.toLowerCase(),
        label,
        accessibleName,
        placeholder,
        fieldId: computedFieldId,
        fieldName: rawName,
        fieldType: type,
        required: control.required,
        disabled: control.disabled,
        groupName,
        options,
      };
    }, index);

    // De-duplicate if identical field ID was already added in the same step
    const dedupeKey = `${metadata.fieldType}-${metadata.fieldId}-${metadata.fieldName}`;
    if (seenElements.has(dedupeKey)) {
      continue;
    }
    seenElements.add(dedupeKey);

    const visible = await locator.isVisible().catch(() => false);
    const enabled = await locator.isEnabled().catch(() => false);

    fields.push({
      ...metadata,
      visible,
      canInteract: visible && enabled,
    });
  }

  console.log("\nDetected form fields:");
  console.table(
    fields.map((field) => ({
      label: field.label,
      placeholder: field.placeholder,
      name: field.fieldName,
      fieldId: field.fieldId,
      type: field.fieldType,
      visible: field.visible,
      canInteract: field.canInteract,
      required: field.required,
      groupName: field.groupName,
      options: field.options.join(", "),
    }))
  );

  if (fields.length === 0) {
    throw new Error(
      "No form controls detected. The form may not have loaded."
    );
  }

  return fields;
}
