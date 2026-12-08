import mongoose, { Schema, Document } from "mongoose";

export interface ICustomTargetWebsite extends Document {
  userId: string;
  name: string;
  url: string;
  enabled: boolean;
  isCustom: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CustomTargetWebsiteSchema = new Schema<ICustomTargetWebsite>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    isCustom: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate URLs for the same user
CustomTargetWebsiteSchema.index({ userId: 1, url: 1 }, { unique: true });

export const CustomTargetWebsite = mongoose.model<ICustomTargetWebsite>(
  "CustomTargetWebsite",
  CustomTargetWebsiteSchema
);
