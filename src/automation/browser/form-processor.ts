
import type { Page } from "playwright";

import { inspectForm } from "./form-inspector.js";
import {
  mapFieldsDeterministically,
  mapFieldsWithAI,
} from "../ai/field-mapper.js";

import {
  fillFormFields,
  verifyFormFields,
} from "./form-filler.js";

import type {
  FormField,
  FieldMapping,
  SubmissionData,
} from "../ai/schemas.js";

import type {
  FieldFillResult,
  FieldVerificationResult,
} from "./form-filler.js";

export interface UnmappedFieldReport {
  fieldId: string;
  label: string | null;
  fieldType: string;
  reason: string;
}

export interface FormStepReport {
  detectedFields: number;
  eligibleFields: number;
  mappedFields: number;
  filledFields: number;
  verifiedFields: number;
  mismatchedFields: number;
  failedFields: number;
  unmappedFields: number;
  allVerified: boolean;
  mappings: FieldMapping[];
  fillResults: FieldFillResult[];
  verificationResults: FieldVerificationResult[];
  unmappedFieldDetails: UnmappedFieldReport[];
  message: string;
}

function getMappingFieldId(field: FormField): string | null {
  const fieldType = field.fieldType.toLowerCase();

  if (fieldType === "radio" || fieldType === "checkbox") {
    return field.groupName ?? field.fieldName ?? field.fieldId;
  }

  return field.fieldId ?? field.fieldName;
}

export async function processCurrentFormStep(
  page: Page,
  companyProfile: SubmissionData
): Promise<FormStepReport> {
  console.log("\nInspecting current form step...");

  const fields = (await inspectForm(page)) as FormField[];

  const eligibleFields = fields.filter(
    (field) => field.visible && field.canInteract
  );

  console.log(`Detected controls: ${fields.length}`);
  console.log(`Eligible fields: ${eligibleFields.length}`);

  if (eligibleFields.length === 0) {
    return {
      detectedFields: fields.length,
      eligibleFields: 0,
      mappedFields: 0,
      filledFields: 0,
      verifiedFields: 0,
      mismatchedFields: 0,
      failedFields: 0,
      unmappedFields: 0,
      allVerified: true,
      mappings: [],
      fillResults: [],
      verificationResults: [],
      unmappedFieldDetails: [],
      message: "No interactive fields on this page.",
    };
  }

  // First attempt deterministic mapping.
  const deterministicMappings = mapFieldsDeterministically(
    eligibleFields,
    companyProfile
  );

  let aiMappings: FieldMapping[] = [];

  try {
    aiMappings = await mapFieldsWithAI(
      eligibleFields,
      companyProfile
    );
  } catch (error) {
    console.error(
      "AI mapping failed. Using deterministic mappings.",
      error
    );
  }

  // Deterministic mappings take priority.
  const mappingByField = new Map(
    deterministicMappings.map((mapping) => [
      mapping.fieldId,
      mapping,
    ])
  );

  for (const mapping of aiMappings) {
    if (!mappingByField.has(mapping.fieldId)) {
      mappingByField.set(mapping.fieldId, mapping);
    }
  }

  const mappings = [...mappingByField.values()];

  const mappedFieldIds = new Set(
    mappings.map((mapping) => mapping.fieldId)
  );

  const unmappedFieldDetails: UnmappedFieldReport[] = [];

  const processedUnmappedIds = new Set<string>();

  for (const field of eligibleFields) {
    const fieldId = getMappingFieldId(field);

    if (!fieldId || mappedFieldIds.has(fieldId)) {
      continue;
    }

    if (processedUnmappedIds.has(fieldId)) {
      continue;
    }

    processedUnmappedIds.add(fieldId);

    unmappedFieldDetails.push({
      fieldId,
      label: field.label ?? field.accessibleName,
      fieldType: field.fieldType,
      reason: "No suitable company profile data key was mapped.",
    });
  }

  console.log(`Mapped fields: ${mappings.length}`);
  console.log(`Unmapped fields: ${unmappedFieldDetails.length}`);

  // Fill the mapped fields.
  const fillReport = await fillFormFields(
    page,
    eligibleFields,
    mappings,
    companyProfile
  );

  // Verify the actual browser values.
  const verificationReport = await verifyFormFields(
    page,
    eligibleFields,
    mappings,
    companyProfile
  );

  const failedFields =
    fillReport.failed + verificationReport.failed;

  const allVerified =
    mappings.length > 0 &&
    unmappedFieldDetails.length === 0 &&
    fillReport.filled === mappings.length &&
    fillReport.failed === 0 &&
    fillReport.skipped === 0 &&
    verificationReport.verified === mappings.length &&
    verificationReport.mismatched === 0 &&
    verificationReport.failed === 0;

  console.log("\nField filling report:");

  console.table(
    fillReport.results.map((result) => ({
      fieldId: result.fieldId,
      dataKey: result.dataKey,
      status: result.status,
      message: result.message,
    }))
  );

  console.log("\nField verification report:");

  console.table(
    verificationReport.results.map((result) => ({
      fieldId: result.fieldId,
      dataKey: result.dataKey,
      status: result.status,
      expected: result.expected,
      actual: result.actual,
      message: result.message,
    }))
  );

  console.log("\nUnmapped fields:");

  console.table(unmappedFieldDetails);

  return {
    detectedFields: fields.length,
    eligibleFields: eligibleFields.length,
    mappedFields: mappings.length,
    filledFields: fillReport.filled,
    verifiedFields: verificationReport.verified,
    mismatchedFields: verificationReport.mismatched,
    failedFields,
    unmappedFields: unmappedFieldDetails.length,
    allVerified,
    mappings,
    fillResults: fillReport.results,
    verificationResults: verificationReport.results,
    unmappedFieldDetails,
    message: allVerified
      ? "All eligible fields were filled and verified."
      : "Some fields need attention. Check field-level reports for details.",
  };
}
