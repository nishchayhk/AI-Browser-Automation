
import "dotenv/config";

import { connectDatabase } from "../../config/database.js";
import { CompanyProfile } from "../../models/CompanyProfile.js";
import { TargetWebsiteSelection } from "../../models/TargetWebsiteSelection.js";

import { runAutomation } from "./automation.service.js";

import type { SubmissionData } from "../ai/schemas.js";

async function runMultiSiteAutomation(): Promise<void> {
  await connectDatabase();

  const userId = "demo-user-001";

  // Fetch company profile.
  const savedProfile = await CompanyProfile.findOne({ userId });

  if (!savedProfile) {
    throw new Error(
      "Company profile not found. Please create a company profile first."
    );
  }

  const companyProfile: SubmissionData = {
    businessName: savedProfile.companyName,
    companyName: savedProfile.companyName,
    website: savedProfile.website,
    category: savedProfile.category,
    description: savedProfile.description ?? "",
    contactPerson: savedProfile.contactPerson,
    fullName: savedProfile.contactPerson,
    contactEmail: savedProfile.email,
    email: savedProfile.email,
    phone: savedProfile.phone ?? ""
  };

  console.log("Company profile loaded from MongoDB.");
  console.log(`Company: ${savedProfile.companyName}`);

  // Fetch website selection.
  const savedSelection = await TargetWebsiteSelection.findOne({
    userId
  });

  if (!savedSelection || savedSelection.siteIds.length === 0) {
    console.log("No websites selected. Please select websites first.");
    return;
  }

  console.log(
    `Selected website IDs: ${savedSelection.siteIds.join(", ")}`
  );

  // Call the reusable automation service.
  const results = await runAutomation(
    companyProfile,
    savedSelection.siteIds
  );

  // Display execution report.
  console.log("\n========== FINAL EXECUTION REPORT ==========");

  console.table(
    results.map(result => ({
      website: result.siteName,
      status: result.status,
      detected: result.detectedFields,
      mapped: result.mappedFields,
      filled: result.filledFields,
      verified: result.verifiedFields,
      mismatched: result.mismatchedFields,
      failed: result.failedFields,
      unmapped: result.unmappedFields
    }))
  );

  const verifiedCount = results.filter(
    result => result.status === "verified"
  ).length;

  const partiallyVerifiedCount = results.filter(
    result => result.status === "partially_verified"
  ).length;

  const failedCount = results.filter(
    result => result.status === "failed"
  ).length;

  console.log("\n========== OVERALL SUMMARY ==========");
  console.log(`Total websites: ${results.length}`);
  console.log(`Fully verified: ${verifiedCount}`);
  console.log(`Partially verified: ${partiallyVerifiedCount}`);
  console.log(`Failed: ${failedCount}`);

  console.log("\nComplete results:");
  console.log(JSON.stringify(results, null, 2));
}

runMultiSiteAutomation().catch(error => {
  console.error("Multi-website automation failed:", error);
  process.exitCode = 1;
});
