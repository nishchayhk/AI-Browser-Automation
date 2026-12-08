
import mongoose, { Schema, Document } from "mongoose";

export interface ICompanyProfile extends Document {
  userId: string;
  companyName: string;
  website: string;
  category: string;
  description?: string;
  contactPerson: string;
  email: string;
  phone?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    postalCode?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const CompanyProfileSchema = new Schema<ICompanyProfile>(
  {
    userId: {
      type: String,
      required: true,
      index: true
    },

    companyName: {
      type: String,
      required: true,
      trim: true
    },

    website: {
      type: String,
      required: true,
      trim: true
    },

    category: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      trim: true
    },

    contactPerson: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },

    phone: {
      type: String,
      trim: true
    },

    address: {
      street: String,
      city: String,
      state: String,
      country: String,
      postalCode: String
    }
  },
  {
    timestamps: true
  }
);

export const CompanyProfile = mongoose.model<ICompanyProfile>(
  "CompanyProfile",
  CompanyProfileSchema
);
