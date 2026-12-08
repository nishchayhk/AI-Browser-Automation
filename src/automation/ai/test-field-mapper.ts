import { mapFieldsDeterministically } from "./field-mapper.js";
import type { FormField } from "./schemas.js";

console.log("=== Testing Field Mapper ===\n");

// Test 1: Standard demo fields
const fields: FormField[] = [
  {
    tagName: "input",
    label: "Business Name",
    accessibleName: "Business Name",
    placeholder: null,
    fieldId: "businessName",
    fieldName: "businessName",
    fieldType: "text",
    required: true,
    disabled: false,
    visible: true,
    canInteract: true,
    groupName: null,
    options: [],
  },
  {
    tagName: "input",
    label: "Email Address",
    accessibleName: "Email Address",
    placeholder: null,
    fieldId: "email",
    fieldName: "email",
    fieldType: "email",
    required: true,
    disabled: false,
    visible: true,
    canInteract: true,
    groupName: null,
    options: [],
  },
  {
    tagName: "input",
    label: "Account ID",
    accessibleName: "Account ID",
    placeholder: null,
    fieldId: "accountId",
    fieldName: "accountId",
    fieldType: "text",
    required: false,
    disabled: true,
    visible: true,
    canInteract: false,
    groupName: null,
    options: [],
  },
];

const submissionData = {
  businessName: "ABC Technologies",
  email: "demo@example.com",
  accountId: "DEMO-001",
};

const mappings = mapFieldsDeterministically(fields, submissionData);

console.log("Standard mappings:");
console.table(mappings);

if (mappings.length !== 2) {
  throw new Error(`Expected 2 mappings, got ${mappings.length}`);
}

if (!mappings.some((mapping) => mapping.dataKey === "businessName")) {
  throw new Error("Business name was not mapped.");
}

if (!mappings.some((mapping) => mapping.dataKey === "email")) {
  throw new Error("Email was not mapped.");
}

if (mappings.some((mapping) => mapping.dataKey === "accountId")) {
  throw new Error("Disabled account ID must not be mapped.");
}

// Test 2: Real website fields (Chennaigatedcommunity with placeholders, no IDs)
const realSiteFields: FormField[] = [
  {
    tagName: "input",
    label: null,
    accessibleName: "Name *",
    placeholder: "Name *",
    fieldId: "field-name",
    fieldName: null,
    fieldType: "text",
    required: true,
    disabled: false,
    visible: true,
    canInteract: true,
    groupName: null,
    options: [],
  },
  {
    tagName: "input",
    label: null,
    accessibleName: "Email *",
    placeholder: "Email *",
    fieldId: "field-email",
    fieldName: null,
    fieldType: "email",
    required: true,
    disabled: false,
    visible: true,
    canInteract: true,
    groupName: null,
    options: [],
  },
  {
    tagName: "input",
    label: "Mobile number",
    accessibleName: "Mobile number",
    placeholder: "Mobile *",
    fieldId: "phone",
    fieldName: "phone",
    fieldType: "tel",
    required: true,
    disabled: false,
    visible: true,
    canInteract: true,
    groupName: null,
    options: [],
  },
  {
    tagName: "textarea",
    label: null,
    accessibleName: "Message *",
    placeholder: "Message *",
    fieldId: "field-message",
    fieldName: null,
    fieldType: "textarea",
    required: true,
    disabled: false,
    visible: true,
    canInteract: true,
    groupName: null,
    options: [],
  },
];

const realProfileData = {
  contactPerson: "Testing User",
  email: "demo@example.com",
  phone: "9876543210",
  description: "We provide AI browser automation services.",
};

const realMappings = mapFieldsDeterministically(realSiteFields, realProfileData);
console.log("\nReal website field mappings:");
console.table(realMappings);

if (realMappings.length !== 4) {
  throw new Error(`Expected 4 mappings for real site, got ${realMappings.length}`);
}

console.log("\n✅ All field-mapper unit tests passed successfully!");
