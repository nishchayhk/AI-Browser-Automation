
import mongoose, { Document, Schema } from "mongoose";

export type AutomationJobStatus =
  | "queued"
  | "processing"
  | "waiting_for_human"
  | "completed"
  | "partially_completed"
  | "failed";

export type HumanAssistanceStatus =
  | "pending"
  | "waiting"
  | "resolved"
  | "expired"
  | "cancelled";

export interface HumanAssistance {
  required: boolean;
  requestId: string;
  status: HumanAssistanceStatus;
  provider: string;
  reason: string;
  websiteName: string;
  websiteUrl: string;
  createdAt: Date;
  resolvedAt?: Date;
}

export interface FieldFillDetail {
  fieldId: string;
  dataKey: string;
  status: "filled" | "failed" | "skipped";
  message: string;
}

export interface FieldVerificationDetail {
  fieldId: string;
  dataKey: string;
  status: "verified" | "mismatch" | "failed";
  expected: string;
  actual: string;
  message: string;
}

export interface UnmappedFieldDetail {
  fieldId: string;
  label: string | null;
  fieldType: string;
  reason: string;
}

export interface WebsiteAutomationResult {
  siteId: string;
  siteName: string;
  url: string;
  status: "verified" | "partially_verified" | "failed";
  detectedFields: number;
  mappedFields: number;
  filledFields: number;
  verifiedFields: number;
  mismatchedFields: number;
  failedFields: number;
  unmappedFields: number;
  message: string;
  screenshot?: string;
  fillResults?: FieldFillDetail[];
  verificationResults?: FieldVerificationDetail[];
  unmappedFieldDetails?: UnmappedFieldDetail[];
}

export interface IAutomationJob extends Document {
  userId: string;
  status: AutomationJobStatus;
  results: WebsiteAutomationResult[];
  humanAssistance?: HumanAssistance;
  error?: string;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FieldFillDetailSchema = new Schema<FieldFillDetail>(
  {
    fieldId: { type: String, required: true },
    dataKey: { type: String, required: true },
    status: {
      type: String,
      enum: ["filled", "failed", "skipped"],
      required: true,
    },
    message: { type: String, required: true },
  },
  { _id: false }
);

const FieldVerificationDetailSchema =
  new Schema<FieldVerificationDetail>(
    {
      fieldId: { type: String, required: true },
      dataKey: { type: String, required: true },
      status: {
        type: String,
        enum: ["verified", "mismatch", "failed"],
        required: true,
      },
      expected: { type: String, default: "" },
      actual: { type: String, default: "" },
      message: { type: String, required: true },
    },
    { _id: false }
  );

const UnmappedFieldDetailSchema =
  new Schema<UnmappedFieldDetail>(
    {
      fieldId: { type: String, required: true },
      label: { type: String, default: null },
      fieldType: { type: String, required: true },
      reason: { type: String, required: true },
    },
    { _id: false }
  );

const WebsiteAutomationResultSchema =
  new Schema<WebsiteAutomationResult>(
    {
      siteId: { type: String, required: true },
      siteName: { type: String, required: true },
      url: { type: String, required: true },
      status: {
        type: String,
        enum: ["verified", "partially_verified", "failed"],
        required: true,
      },
      detectedFields: { type: Number, default: 0 },
      mappedFields: { type: Number, default: 0 },
      filledFields: { type: Number, default: 0 },
      verifiedFields: { type: Number, default: 0 },
      mismatchedFields: { type: Number, default: 0 },
      failedFields: { type: Number, default: 0 },
      unmappedFields: { type: Number, default: 0 },
      message: { type: String, required: true },
      screenshot: { type: String },
      fillResults: {
        type: [FieldFillDetailSchema],
        default: [],
      },
      verificationResults: {
        type: [FieldVerificationDetailSchema],
        default: [],
      },
      unmappedFieldDetails: {
        type: [UnmappedFieldDetailSchema],
        default: [],
      },
    },
    { _id: false }
  );

const HumanAssistanceSchema = new Schema<HumanAssistance>(
  {
    required: { type: Boolean, default: false },
    requestId: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "waiting", "resolved", "expired", "cancelled"],
      default: "pending",
      required: true,
    },
    provider: { type: String, required: true },
    reason: { type: String, required: true },
    websiteName: { type: String, required: true },
    websiteUrl: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date },
  },
  { _id: false }
);

const AutomationJobSchema = new Schema<IAutomationJob>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: [
        "queued",
        "processing",
        "waiting_for_human",
        "completed",
        "partially_completed",
        "failed",
      ],
      default: "queued",
      required: true,
    },
    results: {
      type: [WebsiteAutomationResultSchema],
      default: [],
    },
    humanAssistance: {
      type: HumanAssistanceSchema,
      default: undefined,
    },
    error: { type: String },
    startedAt: { type: Date },
    completedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

export const AutomationJob = mongoose.model<IAutomationJob>(
  "AutomationJob",
  AutomationJobSchema
);
