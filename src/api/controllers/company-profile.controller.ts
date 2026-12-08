
import type { Request, Response } from "express";
import { CompanyProfile } from "../../models/CompanyProfile.js";

// Temporary user ID until authentication is implemented.
const TEMP_USER_ID = "demo-user-001";

// Create company profile
export async function createCompanyProfile(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const {
      companyName,
      website,
      category,
      description,
      contactPerson,
      email,
      phone,
      address
    } = req.body;

    if (
      !companyName ||
      !website ||
      !category ||
      !contactPerson ||
      !email
    ) {
      res.status(400).json({
        success: false,
        message: "Please provide all required company details."
      });
      return;
    }

    const existingProfile = await CompanyProfile.findOne({
      userId: TEMP_USER_ID
    });

    if (existingProfile) {
      res.status(409).json({
        success: false,
        message: "Company profile already exists. Use PUT to update it."
      });
      return;
    }

    const profile = await CompanyProfile.create({
      userId: TEMP_USER_ID,
      companyName,
      website,
      category,
      description,
      contactPerson,
      email,
      phone,
      address
    });

    res.status(201).json({
      success: true,
      message: "Company profile created successfully.",
      data: profile
    });
  } catch (error) {
    console.error("Create company profile error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create company profile."
    });
  }
}

// Get company profile
export async function getCompanyProfile(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const profile = await CompanyProfile.findOne({
      userId: TEMP_USER_ID
    });

    if (!profile) {
      res.status(404).json({
        success: false,
        message: "Company profile not found."
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: profile
    });
  } catch (error) {
    console.error("Get company profile error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve company profile."
    });
  }
}

// Update company profile
export async function updateCompanyProfile(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const {
      companyName,
      website,
      category,
      description,
      contactPerson,
      email,
      phone,
      address
    } = req.body;

    const profile = await CompanyProfile.findOneAndUpdate(
      { userId: TEMP_USER_ID },
      {
        companyName,
        website,
        category,
        description,
        contactPerson,
        email,
        phone,
        address
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!profile) {
      res.status(404).json({
        success: false,
        message: "Company profile not found."
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Company profile updated successfully.",
      data: profile
    });
  } catch (error) {
    console.error("Update company profile error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update company profile."
    });
  }
}
