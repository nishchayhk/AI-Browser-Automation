
import mongoose, { Schema, Document } from "mongoose";

export interface ITargetWebsiteSelection extends Document {
  userId: string;
  siteIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const TargetWebsiteSelectionSchema =
  new Schema<ITargetWebsiteSelection>(
    {
      userId: {
        type: String,
        required: true,
        unique: true
      },

      siteIds: {
        type: [String],
        default: []
      }
    },
    {
      timestamps: true
    }
  );

export const TargetWebsiteSelection =
  mongoose.model<ITargetWebsiteSelection>(
    "TargetWebsiteSelection",
    TargetWebsiteSelectionSchema
  );
