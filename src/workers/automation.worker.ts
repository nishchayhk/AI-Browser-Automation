import "dotenv/config";

import { Worker } from "bullmq";
import mongoose from "mongoose";

import { connectDatabase } from "../config/database.js";
import { AutomationJob } from "../models/AutomationJob.js";
import { CompanyProfile } from "../models/CompanyProfile.js";
import { TargetWebsiteSelection } from "../models/TargetWebsiteSelection.js";
import { CustomTargetWebsite } from "../models/CustomTargetWebsite.js";
import { targetSites, type TargetSite } from "../automation/browser/target-sites.js";
import { redisConnection } from "../queue/connection.js";
import type { AutomationQueueJobData } from "../queue/automation.queue.js";

import { runAutomation } from "../automation/browser/automation.service.js";
import type { SubmissionData } from "../automation/ai/schemas.js";

type WebsiteStatus = "verified" | "partially_verified" | "failed";

/**
 * Converts a saved address into a plain string.
 * Supports strings, numbers, arrays and address objects.
 */
function normalizeAddress(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    // Array containing individual characters.
    if (
      value.every(
        (item) => typeof item === "string" && item.length <= 1
      )
    ) {
      return value.join("").trim();
    }

    return value
      .map((item) => normalizeAddress(item))
      .filter(Boolean)
      .join(", ");
  }

  if (typeof value !== "object") {
    return "";
  }

  const objectValue = value as Record<string, unknown> & {
    toObject?: () => Record<string, unknown>;
  };

  // Handle String wrapper objects.
  if (Object.prototype.toString.call(value) === "[object String]") {
    return String(value).trim();
  }

  const addressObject =
    typeof objectValue.toObject === "function"
      ? objectValue.toObject()
      : objectValue;

  const keys = Object.keys(addressObject);

  // Handle objects whose keys are character indexes: {0:"J", 1:"p", ...}
  const numericKeys = keys
    .filter((key) => /^\d+$/.test(key))
    .sort((a, b) => Number(a) - Number(b));

  if (
    numericKeys.length > 0 &&
    numericKeys.length === keys.length &&
    numericKeys.every(
      (key) => typeof addressObject[key] === "string"
    )
  ) {
    return numericKeys
      .map((key) => String(addressObject[key]))
      .join("")
      .trim();
  }

  const preferredKeys = [
    "addressLine1",
    "addressLine2",
    "streetAddress",
    "street",
    "address",
    "area",
    "locality",
    "landmark",
    "city",
    "district",
    "state",
    "postalCode",
    "pincode",
    "pinCode",
    "zipCode",
    "country",
  ];

  const ignoredKeys = new Set([
    "_id",
    "id",
    "__v",
    "createdAt",
    "updatedAt",
  ]);

  const orderedKeys = [
    ...preferredKeys.filter((key) =>
      Object.prototype.hasOwnProperty.call(addressObject, key)
    ),
    ...keys.filter(
      (key) =>
        !preferredKeys.includes(key) && !ignoredKeys.has(key)
    ),
  ];

  const parts: string[] = [];

  for (const key of orderedKeys) {
    const part = normalizeAddress(addressObject[key]);

    if (
      part &&
      !parts.some(
        (existing) => existing.toLowerCase() === part.toLowerCase()
      )
    ) {
      parts.push(part);
    }
  }

  return parts.join(", ");
}

function calculateOverallStatus(
  results: { status: WebsiteStatus }[]
): "completed" | "partially_completed" | "failed" {
  if (results.length === 0) {
    return "failed";
  }

  const verifiedCount = results.filter(
    (result) => result.status === "verified"
  ).length;

  const failedCount = results.filter(
    (result) => result.status === "failed"
  ).length;

  if (verifiedCount === results.length) {
    return "completed";
  }

  if (failedCount === results.length) {
    return "failed";
  }

  return "partially_completed";
}

async function startWorker(): Promise<void> {
  await connectDatabase();

  // Visible browser is required for human CAPTCHA assistance.
  const headless = process.env.BROWSER_HEADLESS !== "false";

  console.log(
    `Worker browser mode: ${headless ? "Headless" : "Visible"}`
  );

  const worker = new Worker<AutomationQueueJobData>(
    "automation",
    async (job) => {
      const { jobId, userId } = job.data;

      console.log(`Processing automation job: ${jobId}`);

      const automationJob = await AutomationJob.findById(jobId);

      if (!automationJob) {
        throw new Error(`Automation job ${jobId} not found.`);
      }

      try {
        automationJob.status = "processing";
        automationJob.startedAt = new Date();
        automationJob.completedAt = undefined;
        automationJob.error = undefined;

        await automationJob.save();

        const savedProfile = await CompanyProfile.findOne({ userId });

        if (!savedProfile) {
          throw new Error("Company profile not found.");
        }

        const savedSelection = await TargetWebsiteSelection.findOne({ userId });

        if (!savedSelection || savedSelection.siteIds.length === 0) {
          throw new Error("No websites selected.");
        }

        // Resolve selected website IDs from predefined catalog and custom MongoDB records
        const catalogMap = new Map<string, TargetSite>(
          targetSites.map((s) => [s.id, s])
        );

        const customObjectIds = savedSelection.siteIds.filter((id) =>
          mongoose.Types.ObjectId.isValid(id)
        );

        const customSitesDocs = await CustomTargetWebsite.find({
          userId,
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
        for (const siteId of savedSelection.siteIds) {
          const site = catalogMap.get(siteId) || customMap.get(siteId);
          if (site && site.enabled) {
            resolvedSites.push(site);
          }
        }

        if (resolvedSites.length === 0) {
          throw new Error("No selected and enabled websites could be resolved.");
        }

        console.log(`Resolved ${resolvedSites.length} target websites for automation.`);

        // Normalize the saved address before browser automation.
        const normalizedAddress = normalizeAddress(savedProfile.address);

        console.log(
          `Company address prepared: ${
            normalizedAddress || "No address provided"
          }`
        );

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
          phone: savedProfile.phone ?? "",
          address: normalizedAddress,
        };

        // Pass jobId and resolved target sites to runAutomation
        const results = await runAutomation(companyProfile, resolvedSites, {
          headless,
          jobId,
        });

        const overallStatus = calculateOverallStatus(results);

        automationJob.results = results;
        automationJob.status = overallStatus;
        automationJob.completedAt = new Date();

        await automationJob.save();

        console.log(`Automation job finished: ${jobId}`);
        console.log(`Overall status: ${overallStatus}`);

        console.table(
          results.map((result) => ({
            website: result.siteName,
            status: result.status,
            verified: result.verifiedFields,
            failed: result.failedFields,
            unmapped: result.unmappedFields,
          }))
        );

        return {
          success: overallStatus !== "failed",
          status: overallStatus,
          totalWebsites: results.length,
          verifiedWebsites: results.filter(
            (result) => result.status === "verified"
          ).length,
          partiallyVerifiedWebsites: results.filter(
            (result) => result.status === "partially_verified"
          ).length,
          failedWebsites: results.filter(
            (result) => result.status === "failed"
          ).length,
          results,
        };
      } catch (error) {
        automationJob.status = "failed";
        automationJob.error =
          error instanceof Error ? error.message : "Unknown worker error";
        automationJob.completedAt = new Date();

        await automationJob.save();

        console.error(`Automation job failed: ${jobId}`, error);

        throw error;
      }
    },
    {
      connection: redisConnection,
      concurrency: 1,
    }
  );

  worker.on("completed", (job) => {
    console.log(`Queue job completed: ${job.id}`);
  });

  worker.on("failed", (job, error) => {
    console.error(`Queue job failed: ${job?.id}`, error.message);
  });

  worker.on("error", (error) => {
    console.error("Worker error:", error);
  });

  console.log("Automation worker is running and waiting for jobs...");
}

startWorker().catch((error) => {
  console.error("Failed to start automation worker:", error);
  process.exitCode = 1;
});
