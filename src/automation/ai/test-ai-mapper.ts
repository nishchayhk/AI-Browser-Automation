
import "dotenv/config";
import { mapFieldsWithAI } from "./field-mapper";
import type { FormField } from "./schemas";

const fields: FormField[] = [
  {
    tagName: "input",
    label: "Your full name",
    accessibleName: "Your full name",
    placeholder: "Enter your name",
    fieldId: "full-name",
    fieldName: "fullName",
    fieldType: "text",
    required: true,
    disabled: false,
    visible: true,
    canInteract: true,
    groupName: null,
    options: []
  },
  {
    tagName: "input",
    label: "Email for replies",
    accessibleName: "Email for replies",
    placeholder: "you@example.com",
    fieldId: "reply-email",
    fieldName: "replyEmail",
    fieldType: "email",
    required: true,
    disabled: false,
    visible: true,
    canInteract: true,
    groupName: null,
    options: []
  }
];

const data = {
  fullName: "Demo User",
  contactEmail: "demo@example.com"
};

async function main(): Promise<void> {
  const mappings = await mapFieldsWithAI(fields, data);

  console.log("Combined mappings:");
  console.table(mappings);

  const emailMapping = mappings.find(
    (mapping) => mapping.dataKey === "contactEmail"
  );

  if (emailMapping?.fieldId !== "reply-email") {
    throw new Error(
      "AI did not map contactEmail to the reply email field."
    );
  }

  console.log("AI semantic mapping test passed.");
}

main().catch((error) => {
  console.error("AI mapper test failed:", error);
  process.exitCode = 1;
});
