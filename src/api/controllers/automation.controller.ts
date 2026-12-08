
import type { Request, Response } from "express";
import mongoose from "mongoose";

import { AutomationJob } from "../../models/AutomationJob.js";
import { CompanyProfile } from "../../models/CompanyProfile.js";
import { TargetWebsiteSelection } from "../../models/TargetWebsiteSelection.js";
import { automationQueue } from "../../queue/automation.queue.js";

const TEMP_USER_ID = "demo-user-001";

// Start automation
export async function startAutomation(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const userId = TEMP_USER_ID;

    // Check whether company profile exists
    const companyProfile = await CompanyProfile.findOne({ userId });

    if (!companyProfile) {
      res.status(404).json({
        success: false,
        message: "Company profile not found.",
      });
      return;
    }

    // Check whether websites are selected
    const websiteSelection = await TargetWebsiteSelection.findOne({ userId });

    if (!websiteSelection || websiteSelection.siteIds.length === 0) {
      res.status(400).json({
        success: false,
        message: "Please select at least one website.",
      });
      return;
    }

    // Create automation job in MongoDB
    const automationJob = await AutomationJob.create({
      userId,
      status: "queued",
      results: [],
    });

    try {
      // Add job to BullMQ
      await automationQueue.add(
        "run-automation",
        {
          jobId: automationJob._id.toString(),
          userId,
        },
        {
          jobId: automationJob._id.toString(),
        }
      );
    } catch (queueError) {
      automationJob.status = "failed";
      automationJob.error =
        queueError instanceof Error
          ? queueError.message
          : "Failed to add job to queue.";
      automationJob.completedAt = new Date();

      await automationJob.save();

      throw queueError;
    }

    res.status(202).json({
      success: true,
      message: "Automation job added to queue successfully.",
      data: {
        jobId: automationJob._id,
        status: automationJob.status,
      },
    });
  } catch (error) {
    console.error("Start automation error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to start automation.",
    });
  }
}

// Get automation job status
export async function getAutomationJob(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const jobId = Array.isArray(req.params.jobId)
  ? req.params.jobId[0]
  : req.params.jobId;

if (!jobId || !mongoose.Types.ObjectId.isValid(jobId)) {
      res.status(400).json({
        success: false,
        message: "Invalid automation job ID.",
      });
      return;
    }

    const automationJob = await AutomationJob.findOne({
      _id: jobId,
      userId: TEMP_USER_ID,
    });

    if (!automationJob) {
      res.status(404).json({
        success: false,
        message: "Automation job not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: automationJob,
    });
  } catch (error) {
    console.error("Get automation job error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve automation job.",
    });
  }
}


export const getAutomationHistory = async (
  req: Request,
  res: Response
) => {
  try {
    const jobs = await AutomationJob.find({
      userId: TEMP_USER_ID,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json({
      success: true,
      count: jobs.length,
      data: jobs,
    });
  } catch (error) {
    console.error("Get automation history error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve automation history.",
    });
  }
};