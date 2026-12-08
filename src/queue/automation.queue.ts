
import { Queue } from "bullmq";
import { redisConnection } from "./connection.js";

export interface AutomationQueueJobData {
  jobId: string;
  userId: string;
}

export const automationQueue = new Queue<AutomationQueueJobData>(
  "automation",
  {
    connection: redisConnection,
    defaultJobOptions: {
      attempts: 1,
      removeOnComplete: false,
      removeOnFail: false,
    },
  }
);

console.log("Automation queue initialized.");
