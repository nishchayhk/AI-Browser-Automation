import { Router } from "express";

import {
  startAutomation,
  getAutomationJob,
  getAutomationHistory,
} from "../controllers/automation.controller.js";

import {
  getAutomationScreenshot,
} from "../controllers/screenshot.controller.js";

const router = Router();

router.post("/start", startAutomation);

router.get("/history", getAutomationHistory);

// Screenshot for a particular website in an automation job.
router.get(
  "/:jobId/screenshots/:siteId",
  getAutomationScreenshot
);

router.get("/:jobId", getAutomationJob);

export default router;