import type { Request, Response } from "express";
import mongoose from "mongoose";
import path from "node:path";
import { access } from "node:fs/promises";

import { AutomationJob } from "../../models/AutomationJob.js";

const TEMP_USER_ID = "demo-user-001";

export const getAutomationScreenshot = async (
  req: Request,
  res: Response
) => {
  try {
    const jobId = Array.isArray(req.params.jobId)
      ? req.params.jobId[0]
      : req.params.jobId;

    const siteId = Array.isArray(req.params.siteId)
      ? req.params.siteId[0]
      : req.params.siteId;

    if (!jobId || !mongoose.Types.ObjectId.isValid(jobId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid automation job ID.",
      });
    }

    if (!siteId) {
      return res.status(400).json({
        success: false,
        message: "Website ID is required.",
      });
    }

    // Only retrieve jobs belonging to the current user.
    const job = await AutomationJob.findOne({
      _id: jobId,
      userId: TEMP_USER_ID,
    }).lean();

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Automation job not found.",
      });
    }

    const websiteResult = job.results.find(
      (result) => result.siteId === siteId
    );

    if (!websiteResult?.screenshot) {
      return res.status(404).json({
        success: false,
        message: "Screenshot not found for this website.",
      });
    }

    // Screenshots must remain inside the project's screenshot directory.
    const screenshotDirectory = path.resolve(
      process.cwd(),
      "artifacts",
      "screenshots"
    );

    const screenshotPath = path.resolve(websiteResult.screenshot);

    const relativePath = path.relative(
      screenshotDirectory,
      screenshotPath
    );

    if (
      relativePath.startsWith("..") ||
      path.isAbsolute(relativePath) ||
      path.extname(screenshotPath).toLowerCase() !== ".png"
    ) {
      return res.status(403).json({
        success: false,
        message: "Access to this screenshot is not allowed.",
      });
    }

    await access(screenshotPath);

    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "private, no-store");

    return res.sendFile(screenshotPath);
  } catch (error) {
    console.error("Screenshot retrieval error:", error);

    return res.status(404).json({
      success: false,
      message: "Screenshot file is unavailable.",
    });
  }
};