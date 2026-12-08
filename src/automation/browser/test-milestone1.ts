import "dotenv/config";
import mongoose from "mongoose";

import { connectDatabase } from "../../config/database.js";
import { CompanyProfile } from "../../models/CompanyProfile.js";
import { TargetWebsiteSelection } from "../../models/TargetWebsiteSelection.js";
import { CustomTargetWebsite } from "../../models/CustomTargetWebsite.js";
import { AutomationJob } from "../../models/AutomationJob.js";
import { validateTargetUrl } from "../security/url-security.js";
import { runAutomation } from "./automation.service.js";
import { targetSites, type TargetSite } from "./target-sites.js";
import type { SubmissionData } from "../ai/schemas.js";

const TEMP_USER_ID = "demo-user-001";

async function runMilestone1Test() {
  console.log("====================================================");
  console.log("MILESTONE 1 VERIFICATION TEST: Dynamic Website URLs");
  console.log("====================================================\n");

  await connectDatabase();

  // 1. Verify Company Profile
  let profile = await CompanyProfile.findOne({ userId: TEMP_USER_ID });
  if (!profile) {
    console.log("Creating demo company profile for testing...");
    profile = await CompanyProfile.create({
      userId: TEMP_USER_ID,
      companyName: "Acme Tech Solutions",
      website: "https://acmetech.example.com",
      category: "Information Technology",
      description: "Leading enterprise cloud and software consultancy.",
      contactPerson: "Jane Doe",
      email: "contact@acmetech.example.com",
      phone: "9876543210",
      address: {
        street: "123 Innovation Park",
        city: "Bengaluru",
        state: "Karnataka",
        country: "India",
        postalCode: "560001",
      },
    });
  }
  console.log(`✅ Company Profile ready: "${profile.companyName}" (${profile.email})\n`);

  // 2. Test URL Security Validation on Disallowed URLs
  console.log("Testing URL Security on disallowed/SSRF URLs...");
  const maliciousUrls = [
    "http://169.254.169.254/latest/meta-data",
    "http://localhost:9000",
    "http://10.0.0.1/admin",
    "javascript:alert(1)",
    "file:///etc/passwd",
  ];

  for (const badUrl of maliciousUrls) {
    const res = await validateTargetUrl(badUrl, { allowLocalDemos: false });
    if (!res.isValid) {
      console.log(`  🛡️ Blocked: "${badUrl}" -> Reason: ${res.error}`);
    } else {
      throw new Error(`Security check failed! Should have blocked: ${badUrl}`);
    }
  }
  console.log("✅ URL Security successfully blocked all restricted URLs.\n");

  // 3. Register real dynamic website URL (Justdial Free-Listing)
  const realUrl = "https://www.justdial.com/Free-Listing";
  console.log(`Registering real website URL: ${realUrl}`);

  const validation = await validateTargetUrl(realUrl, { allowLocalDemos: false });
  if (!validation.isValid) {
    throw new Error(`Real URL validation failed unexpectedly: ${validation.error}`);
  }

  // Upsert custom website in MongoDB
  let customSite = await CustomTargetWebsite.findOne({
    userId: TEMP_USER_ID,
    url: validation.normalizedUrl,
  });

  if (!customSite) {
    customSite = await CustomTargetWebsite.create({
      userId: TEMP_USER_ID,
      name: "Justdial Free Listing",
      url: validation.normalizedUrl,
      enabled: true,
      isCustom: true,
    });
  }
  console.log(`✅ Custom website registered in MongoDB with ID: ${customSite._id}\n`);

  // 4. Update TargetWebsiteSelection in MongoDB to include this custom website
  const siteId = customSite._id.toString();
  await TargetWebsiteSelection.findOneAndUpdate(
    { userId: TEMP_USER_ID },
    { $addToSet: { siteIds: siteId } },
    { upsert: true, new: true }
  );

  const selection = await TargetWebsiteSelection.findOne({ userId: TEMP_USER_ID });
  console.log(`✅ User selections updated in MongoDB. Selected IDs: ${selection?.siteIds.join(", ")}\n`);

  // 5. Simulate Worker resolution
  console.log("Testing Worker Resolution of selected website IDs...");
  const catalogMap = new Map<string, TargetSite>(
    targetSites.map((s) => [s.id, s])
  );

  const customObjectIds = (selection?.siteIds ?? []).filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );

  const customSitesDocs = await CustomTargetWebsite.find({
    userId: TEMP_USER_ID,
    _id: { $in: customObjectIds },
  });

  const customMap = new Map<string, TargetSite>(
    customSitesDocs.map((doc) => [
      doc._id.toString(),
      {
        id: doc._id.toString(),
        name: doc.name,
        url: doc.url,
        enabled: doc.enabled,
        isCustom: true,
      },
    ])
  );

  const resolvedSites: TargetSite[] = [];
  for (const id of selection?.siteIds ?? []) {
    const s = catalogMap.get(id) || customMap.get(id);
    if (s && s.enabled) {
      resolvedSites.push(s);
    }
  }

  console.log(`✅ Worker resolved ${resolvedSites.length} websites:`);
  for (const s of resolvedSites) {
    console.log(`  - [${s.isCustom ? "Custom" : "Catalog"}] ${s.name}: ${s.url}`);
  }
  console.log("");

  // 6. Test Playwright Automation execution on the real website
  console.log("Launching Playwright to test resolution and generic form inspection on the real website...");

  // Create a test AutomationJob in MongoDB
  const testJob = await AutomationJob.create({
    userId: TEMP_USER_ID,
    status: "processing",
    results: [],
  });

  const companyProfile: SubmissionData = {
    businessName: profile.companyName,
    companyName: profile.companyName,
    website: profile.website,
    category: profile.category,
    description: profile.description ?? "",
    contactPerson: profile.contactPerson,
    fullName: profile.contactPerson,
    contactEmail: profile.email,
    email: profile.email,
    phone: profile.phone ?? "",
    address: `${profile.address?.street}, ${profile.address?.city}, ${profile.address?.state} ${profile.address?.postalCode}, ${profile.address?.country}`,
  };

  // Run only on the custom Justdial site for this test
  const targetSiteToTest: TargetSite = {
    id: siteId,
    name: customSite.name,
    url: customSite.url,
    enabled: true,
    isCustom: true,
  };

  const results = await runAutomation(
    companyProfile,
    [targetSiteToTest],
    {
      headless: true,
      jobId: testJob._id.toString(),
    }
  );

  console.log("\n====================================================");
  console.log("AUTOMATION EXECUTION COMPLETED FOR REAL WEBSITE");
  console.log("====================================================");
  console.log(`Website: ${results[0].siteName}`);
  console.log(`URL: ${results[0].url}`);
  console.log(`Status: ${results[0].status}`);
  console.log(`Detected Fields: ${results[0].detectedFields}`);
  console.log(`Mapped Fields: ${results[0].mappedFields}`);
  console.log(`Filled Fields: ${results[0].filledFields}`);
  console.log(`Verified Fields: ${results[0].verifiedFields}`);
  console.log(`Unmapped Fields: ${results[0].unmappedFields}`);
  console.log(`Message: ${results[0].message}`);
  if (results[0].screenshot) {
    console.log(`Screenshot saved to: ${results[0].screenshot}`);
  }

  testJob.status = results[0].status === "verified" ? "completed" : "partially_completed";
  testJob.results = results;
  testJob.completedAt = new Date();
  await testJob.save();

  console.log("\n✅ Milestone 1 Verification Test Finished Successfully!");
  await mongoose.disconnect();
}

runMilestone1Test().catch((err) => {
  console.error("Milestone 1 test failed:", err);
  process.exit(1);
});
