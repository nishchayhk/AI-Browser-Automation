
import type { Page } from "playwright";
import { randomUUID } from "node:crypto";

import {
  detectCaptcha,
  type CaptchaDetectionResult,
} from "./captcha-detector.js";

export type AssistanceStatus =
  | "pending"
  | "waiting"
  | "resolved"
  | "expired"
  | "cancelled";

export interface HumanAssistanceRequest {
  id: string;
  status: AssistanceStatus;
  provider: CaptchaDetectionResult["provider"];
  reason: string;
  websiteName: string;
  websiteUrl: string;
  createdAt: Date;
  expiresAt: Date;
  resolvedAt?: Date;
}

interface AssistanceOptions {
  websiteName?: string;
  timeoutMs?: number;
  pollIntervalMs?: number;

  onStatusChange?: (
    request: HumanAssistanceRequest
  ) => Promise<void> | void;
}

const DEFAULT_TIMEOUT = 5 * 60 * 1000;
const DEFAULT_POLL_INTERVAL = 2000;

export class HumanAssistanceManager {
  private requests = new Map<string, HumanAssistanceRequest>();

  async pauseForHuman(
    page: Page,
    options: AssistanceOptions = {}
  ): Promise<HumanAssistanceRequest> {
    if (page.isClosed()) {
      throw new Error(
        "Cannot request human assistance: browser page is closed."
      );
    }

    const detection = await detectCaptcha(page);

    if (!detection.detected || !detection.requiresHuman) {
      throw new Error("No human verification challenge was detected.");
    }

    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT;
    const pollIntervalMs =
      options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL;

    const request: HumanAssistanceRequest = {
      id: randomUUID(),
      status: "waiting",
      provider: detection.provider,
      reason: detection.reason ?? "Human verification required.",
      websiteName: options.websiteName ?? "Unknown website",
      websiteUrl: page.url(),
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + timeoutMs),
    };

    this.requests.set(request.id, request);

    console.log("\n========== HUMAN ASSISTANCE REQUIRED ==========");
    console.log(`Request ID: ${request.id}`);
    console.log(`Website: ${request.websiteName}`);
    console.log(`URL: ${request.websiteUrl}`);
    console.log(`Provider: ${request.provider}`);
    console.log(`Reason: ${request.reason}`);
    console.log("Automation paused. Please complete verification manually.");
    console.log("===============================================\n");

    // Persist the waiting status before starting the polling loop.
    await options.onStatusChange?.(request);

    try {
      while (Date.now() < request.expiresAt.getTime()) {
        if (request.status === "cancelled") {
          throw new Error(
            `Human assistance request ${request.id} was cancelled.`
          );
        }

        if (page.isClosed()) {
          request.status = "cancelled";
          throw new Error(
            "Browser page closed while waiting for assistance."
          );
        }

        await page.waitForTimeout(
          Math.min(
            pollIntervalMs,
            Math.max(0, request.expiresAt.getTime() - Date.now())
          )
        );

if (this.requests.get(request.id)?.status === "cancelled") {
  request.status = "cancelled";
  throw new Error(
    `Human assistance request ${request.id} was cancelled.`
  );
}

        const latestDetection = await detectCaptcha(page);

        if (!latestDetection.detected) {
          request.status = "resolved";
          request.resolvedAt = new Date();

          this.requests.set(request.id, request);

          await options.onStatusChange?.(request);

          console.log(`Human assistance resolved: ${request.id}`);

          return request;
        }
      }

      request.status = "expired";
      this.requests.set(request.id, request);

      await options.onStatusChange?.(request);

      throw new Error(
        `Human assistance timed out for request ${request.id}.`
      );
    } catch (error) {
      if (request.status === "cancelled") {
        await options.onStatusChange?.(request);
      }

      throw error;
    } finally {
      this.requests.set(request.id, request);
    }
  }

  getRequest(
    requestId: string
  ): HumanAssistanceRequest | undefined {
    return this.requests.get(requestId);
  }

  getAllRequests(): HumanAssistanceRequest[] {
    return Array.from(this.requests.values());
  }

  cancelRequest(requestId: string): boolean {
    const request = this.requests.get(requestId);

    if (!request || request.status !== "waiting") {
      return false;
    }

    request.status = "cancelled";
    this.requests.set(requestId, request);

    return true;
  }
}
