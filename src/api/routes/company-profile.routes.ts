import { Router } from "express";

import {
  createCompanyProfile,
  getCompanyProfile,
  updateCompanyProfile
} from "../controllers/company-profile.controller.js";

const router = Router();

router.post("/", createCompanyProfile);
router.get("/", getCompanyProfile);
router.put("/", updateCompanyProfile);

export default router;