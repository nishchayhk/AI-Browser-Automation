import "dotenv/config";
import { runAutomation } from "./automation.service.js";
import type { SubmissionData } from "../ai/schemas.js";

async function testRealAutomation() {
  console.log("=== Testing Real Website Automation ===");

  const companyProfile: SubmissionData = {
    businessName: "Acme Tech Solutions",
    companyName: "Acme Tech Solutions",
    website: "https://acmetech.example.com",
    category: "Information Technology",
    description: "Leading enterprise cloud and software consultancy services.",
    contactPerson: "Jane Doe",
    fullName: "Jane Doe",
    contactEmail: "contact@acmetech.example.com",
    email: "contact@acmetech.example.com",
    phone: "9876543210",
    address: "123 Innovation Park, Bengaluru, Karnataka, India",
  };

  const testSites = [
    {
      id: "chennaigatedcommunity",
      name: "Chennaigatedcommunity",
      url: "https://chennaigatedcommunity.in/",
      enabled: true,
      isCustom: true,
    },
    {
      id: "justdial-free-listing",
      name: "Justdial Free Listing",
      url: "https://www.justdial.com/Free-Listing",
      enabled: true,
      isCustom: true,
    },
  ];

  console.log(`Starting real website test in visible browser mode...\n`);

  const results = await runAutomation(companyProfile, testSites, {
    headless: true,
    jobId: "test-real-job-001",
  });

  console.log("\n========================================");
  console.log("REAL AUTOMATION TEST SUMMARY");
  console.log("========================================");

  for (const res of results) {
    console.log(`\nSite: ${res.siteName} (${res.url})`);
    console.log(`Status: ${res.status}`);
    console.log(`Detected: ${res.detectedFields}`);
    console.log(`Mapped: ${res.mappedFields}`);
    console.log(`Filled: ${res.filledFields}`);
    console.log(`Verified: ${res.verifiedFields}`);
    console.log(`Mismatched: ${res.mismatchedFields}`);
    console.log(`Failed: ${res.failedFields}`);
    console.log(`Unmapped: ${res.unmappedFields}`);
    console.log(`Message: ${res.message}`);
  }
}

testRealAutomation().catch((err) => {
  console.error("Test error:", err);
  process.exit(1);
});
