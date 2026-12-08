
import "dotenv/config";

import express from "express";
import cors from "cors";

import { connectDatabase } from "./config/database.js";
import companyProfileRoutes from "./api/routes/company-profile.routes.js";
import targetWebsiteRoutes from "./api/routes/target-website.routes.js";
import automationRoutes from "./api/routes/automation.routes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "AI Browser Automation API is running."
  });
});

app.use("/api/company-profile", companyProfileRoutes);
app.use("/api/target-websites", targetWebsiteRoutes);
app.use("/api/automation", automationRoutes);

const PORT = Number(process.env.PORT) || 5000;

async function startServer(): Promise<void> {
  try {
    await connectDatabase();

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

void startServer();
