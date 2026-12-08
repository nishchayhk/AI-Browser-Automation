import { Router } from "express";

import {
  getTargetWebsites,
  addCustomTargetWebsite,
  deleteCustomTargetWebsite,
  updateTargetWebsiteSelection,
} from "../controllers/target-website.controller.js";

const router = Router();

router.get("/", getTargetWebsites);
router.post("/", addCustomTargetWebsite);
router.post("/custom", addCustomTargetWebsite);
router.delete("/:id", deleteCustomTargetWebsite);
router.delete("/custom/:id", deleteCustomTargetWebsite);
router.put("/selection", updateTargetWebsiteSelection);

export default router;
