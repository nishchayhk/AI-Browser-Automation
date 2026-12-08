import { chromium, type Page, type BrowserContext } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

import { targetSites, type TargetSite } from "./target-sites.js";
import { processCurrentFormStep } from "./form-processor.js";
import { navigateToNextStep } from "./step-navigator.js";
import { detectCaptcha } from "./captcha-detector.js";
import { HumanAssistanceManager } from "./human-assistance.js";
import {
  validateTargetUrl,
  isRestrictedHost,
  isDemoSiteUrl,
} from "../security/url-security.js";

import { AutomationJob } from "../../models/AutomationJob.js";
import type { SubmissionData } from "../ai/schemas.js";

import type { UnmappedFieldReport } from "./form-processor.js";

import type {
  FieldFillResult,
  FieldVerificationResult,
} from "./form-filler.js";

export interface WebsiteResult {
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

  fillResults: FieldFillResult[];
  verificationResults: FieldVerificationResult[];
  unmappedFieldDetails: UnmappedFieldReport[];

  message: string;
  screenshot?: string;
}

const humanAssistanceManager = new HumanAssistanceManager();

async function checkForHumanAssistance(
  page: Page,
  site: TargetSite,
  jobId: string,
  headless: boolean
): Promise<void> {
  const captcha = await detectCaptcha(page);

  if (!captcha.detected) {
    return;
  }

  console.log("\n================================");
  console.log("CAPTCHA / HUMAN VERIFICATION DETECTED");
  console.log(`Website: ${site.name}`);
  console.log(`Provider: ${captcha.provider}`);
  console.log(`Reason: ${captcha.reason}`);
  console.log("================================");

  if (headless) {
    throw new Error(
      "Human verification detected, but the browser is running headless. " +
        "Set BROWSER_HEADLESS=false to allow manual verification."
    );
  }

  await humanAssistanceManager.pauseForHuman(page, {
    websiteName: site.name,

    onStatusChange: async (request) => {
      const waiting = request.status === "waiting";

      await AutomationJob.findByIdAndUpdate(jobId, {
        $set: {
          status: waiting ? "waiting_for_human" : "processing",
          humanAssistance: {
            required: true,
            requestId: request.id,
            status: request.status,
            provider: request.provider,
            reason: request.reason,
            websiteName: request.websiteName,
            websiteUrl: request.websiteUrl,
            createdAt: request.createdAt,
            ...(request.resolvedAt ? { resolvedAt: request.resolvedAt } : {}),
          },
        },
      });

      console.log(`Human assistance status saved: ${request.status}`);
    },
  });
}

async function processWebsite(
  site: TargetSite,
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  companyProfile: SubmissionData,
  jobId: string,
  headless: boolean
): Promise<WebsiteResult> {
  // Use a realistic user agent and viewport so modern websites render without blocking
  const context: BrowserContext = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 800 },
  });

  const page = await context.newPage();

  let detectedFields = 0;
  let mappedFields = 0;
  let filledFields = 0;
  let verifiedFields = 0;
  let mismatchedFields = 0;
  let failedFields = 0;
  let unmappedFields = 0;

  // Detailed field-level reports collected across all form steps.
  const fillResults: FieldFillResult[] = [];
  const verificationResults: FieldVerificationResult[] = [];
  const unmappedFieldDetails: UnmappedFieldReport[] = [];

  const valuesToReview = new Set<string>();

  const screenshotDirectory = path.resolve("artifacts", "screenshots");
  await mkdir(screenshotDirectory, { recursive: true });
  const safeSiteId = site.id.replace(/[^a-zA-Z0-9_-]/g, "_");

  try {
    console.log("\n================================");
    console.log(`Processing: ${site.name}`);
    console.log(`URL: ${site.url}`);
    console.log("================================");

    // 1. URL Security Validation before navigation
    const validation = await validateTargetUrl(site.url, {
      allowLocalDemos: true,
    });

    if (!validation.isValid) {
      throw new Error(
        `URL Security validation failed: ${validation.error || "Disallowed URL"}`
      );
    }

    // 2. Playwright route filter to block internal/SSRF requests
    await page.route("**/*", async (route) => {
      try {
        const reqUrl = route.request().url();
        const parsed = new URL(reqUrl);
        if (
          (parsed.protocol === "http:" || parsed.protocol === "https:") &&
          !isDemoSiteUrl(parsed) &&
          isRestrictedHost(parsed.hostname)
        ) {
          console.warn(
            `[Security] Blocked prohibited internal request: ${reqUrl}`
          );
          await route.abort("accessdenied");
          return;
        }
      } catch {
        // Continue if URL parsing fails
      }
      await route.continue();
    });

    await page.goto(site.url, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    // Allow single-page apps (React, Next.js, Vue) to finish hydrating form elements
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await checkForHumanAssistance(page, site, jobId, headless);

    const maxSteps = 10;
    let stepNumber = 0;
    let reachedStepLimit = true;

    while (stepNumber < maxSteps) {
      stepNumber++;

      console.log(`\n========== FORM STEP ${stepNumber} ==========`);

      await checkForHumanAssistance(page, site, jobId, headless);

      const stepReport = await processCurrentFormStep(page, companyProfile);

      // Aggregate summary counters.
      detectedFields += stepReport.detectedFields;
      mappedFields += stepReport.mappedFields;
      filledFields += stepReport.filledFields;
      verifiedFields += stepReport.verifiedFields;
      mismatchedFields += stepReport.mismatchedFields;
      failedFields += stepReport.failedFields;
      unmappedFields += stepReport.unmappedFields;

      // Collect detailed field-level reports.
      fillResults.push(...stepReport.fillResults);
      verificationResults.push(...stepReport.verificationResults);
      unmappedFieldDetails.push(...stepReport.unmappedFieldDetails);

      // Keep values for final review-page verification.
      for (const mapping of stepReport.mappings) {
        const value = companyProfile[mapping.dataKey];

        if (
          value !== null &&
          value !== undefined &&
          String(value).trim() !== ""
        ) {
          valuesToReview.add(String(value));
        }
      }

      console.log(stepReport.message);

      // Fail step only if mapped fields actually failed or mismatched
      if (stepReport.failedFields > 0 || stepReport.mismatchedFields > 0) {
        throw new Error(
          `Form step ${stepNumber} had ${stepReport.failedFields} failed and ${stepReport.mismatchedFields} mismatched fields.`
        );
      }

      const navigation = await navigateToNextStep(page);

      if (!navigation.navigated) {
        console.log("No further form step detected.");
        reachedStepLimit = false;
        break;
      }

      console.log(navigation.message);

      await checkForHumanAssistance(page, site, jobId, headless);
    }

    if (reachedStepLimit) {
      throw new Error(`Maximum step limit (${maxSteps}) reached.`);
    }

    const visibleFormControls = await page
      .locator("input:visible, select:visible, textarea:visible")
      .count();

    if (visibleFormControls === 0 && valuesToReview.size > 0) {
      console.log("Review page detected. Checking mapped values...");

      const finalPageText = await page.locator("body").innerText();

      const missingReviewValues = [...valuesToReview].filter(
        (value) => !finalPageText.includes(value)
      );

      if (missingReviewValues.length > 0) {
        throw new Error(
          `Final review page is missing mapped values: ${missingReviewValues.join(", ")}`
        );
      }

      console.log("Final page contains all mapped profile values.");
    } else {
      console.log(
        "Interactive form detected. Browser field verification is sufficient."
      );
    }

    // Save screenshot
    const screenshotPath = path.join(
      screenshotDirectory,
      `${safeSiteId}-filled.png`
    );

    await page.screenshot({
      path: screenshotPath,
      fullPage: true,
    });

    const allVerified =
      mappedFields > 0 &&
      unmappedFields === 0 &&
      failedFields === 0 &&
      mismatchedFields === 0 &&
      filledFields === mappedFields &&
      verifiedFields === mappedFields;

    // Log final detailed report.
    console.log(`\n========== ${site.name} FINAL REPORT ==========`);
    console.log("Field filling results:");
    console.table(fillResults);

    console.log("Field verification results:");
    console.table(verificationResults);

    console.log("Unmapped field details:");
    console.table(unmappedFieldDetails);
    console.log("==============================================");

    return {
      siteId: site.id,
      siteName: site.name,
      url: site.url,
      status: allVerified ? "verified" : "partially_verified",

      detectedFields,
      mappedFields,
      filledFields,
      verifiedFields,
      mismatchedFields,
      failedFields,
      unmappedFields,

      fillResults,
      verificationResults,
      unmappedFieldDetails,

      message: allVerified
        ? "All form steps and final review values verified. Form not submitted."
        : "Supported fields were filled and verified. Some optional or non-profile fields remain unmapped. Form not submitted.",

      screenshot: screenshotPath,
    };
  } catch (error) {
    console.error(`Failed to process ${site.name}:`, error);

    // Attempt failure screenshot
    const failureScreenshotPath = path.join(
      screenshotDirectory,
      `${safeSiteId}-failure.png`
    );
    let capturedScreenshot: string | undefined;

    try {
      await page.screenshot({
        path: failureScreenshotPath,
        fullPage: true,
      });
      capturedScreenshot = failureScreenshotPath;
    } catch {
      // Ignore screenshot error if page was closed/crashed
    }

    // Preserve all details collected before the failure.
    console.log(`\n========== ${site.name} FAILURE REPORT ==========`);
    console.log("Field filling results:");
    console.table(fillResults);

    console.log("Field verification results:");
    console.table(verificationResults);

    console.log("Unmapped field details:");
    console.table(unmappedFieldDetails);
    console.log("================================================");

    return {
      siteId: site.id,
      siteName: site.name,
      url: site.url,
      status: "failed",

      detectedFields,
      mappedFields,
      filledFields,
      verifiedFields,
      mismatchedFields,
      failedFields: failedFields + 1,
      unmappedFields,

      fillResults,
      verificationResults,
      unmappedFieldDetails,

      message: error instanceof Error ? error.message : "Unknown error",
      screenshot: capturedScreenshot,
    };
  } finally {
    await context.close().catch(() => {});
  }
}

/**
 * Runs browser automation on target websites.
 * Accepts either:
 *  - string[] of selectedSiteIds (resolves against targetSites catalog)
 *  - TargetSite[] of dynamically resolved website configurations
 */
export async function runAutomation(
  companyProfile: SubmissionData,
  targetSitesOrIds: (string | TargetSite)[],
  options: {
    headless?: boolean;
    jobId?: string;
  } = {}
): Promise<WebsiteResult[]> {
  let enabledSites: TargetSite[] = [];

  if (targetSitesOrIds.length > 0 && typeof targetSitesOrIds[0] === "string") {
    const selectedIds = targetSitesOrIds as string[];
    enabledSites = targetSites.filter(
      (site) => site.enabled && selectedIds.includes(site.id)
    );
  } else {
    enabledSites = (targetSitesOrIds as TargetSite[]).filter(
      (site) => site.enabled !== false
    );
  }

  if (enabledSites.length === 0) {
    throw new Error("No selected and enabled websites available.");
  }

  if (!options.jobId) {
    throw new Error("Automation job ID is required.");
  }

  const headless = options.headless ?? false;

  console.log(`Starting automation for ${enabledSites.length} websites.`);
  console.log(`Browser mode: ${headless ? "Headless" : "Visible"}`);

  const browser = await chromium.launch({ headless });
  const results: WebsiteResult[] = [];

  try {
    for (const site of enabledSites) {
      const result = await processWebsite(
        site,
        browser,
        companyProfile,
        options.jobId,
        headless
      );

      results.push(result);
    }
  } finally {
    await browser.close();
  }

  return results;
}
