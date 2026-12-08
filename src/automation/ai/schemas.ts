
import { z } from "zod";

export const FormFieldSchema = z.object({
  tagName: z.string(),
  label: z.string().nullable(),
  accessibleName: z.string().nullable(),
  placeholder: z.string().nullable(),
  fieldId: z.string().nullable(),
  fieldName: z.string().nullable(),
  fieldType: z.string(),
  required: z.boolean(),
  disabled: z.boolean(),
  visible: z.boolean(),
  canInteract: z.boolean(),
  groupName: z.string().nullable(),
  options: z.array(z.string())
});

export const FormFieldsSchema = z.array(FormFieldSchema);

export const SubmissionDataSchema = z.record(
  z.string(),
  z.unknown()
);

export const FieldMappingSchema = z.object({
  fieldId: z.string(),
  dataKey: z.string(),
  confidence: z.number().min(0).max(1),
  reason: z.string()
});

export const FieldMappingsSchema = z.array(FieldMappingSchema);

export type FormField = z.infer<typeof FormFieldSchema>;
export type SubmissionData = z.infer<typeof SubmissionDataSchema>;
export type FieldMapping = z.infer<typeof FieldMappingSchema>;
