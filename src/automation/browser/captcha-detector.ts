import type { Page } from "playwright";

export type CaptchaProvider =
  | "google-recaptcha"
  | "hcaptcha"
  | "cloudflare"
  | "generic"
  | "unknown";

export interface CaptchaDetectionResult {
  detected: boolean;
  requiresHuman: boolean;
  provider: CaptchaProvider | null;
  reason: string | null;
}

const CAPTCHA_SELECTORS = [
  'iframe[src*="recaptcha"]',
  'iframe[src*="hcaptcha"]',
  'iframe[src*="challenges.cloudflare.com"]',
  'iframe[title*="captcha" i]',
  'iframe[title*="challenge" i]',
  ".g-recaptcha",
  ".h-captcha",
  "[data-sitekey]",
  "#captcha",
  ".captcha",
  "[class*='captcha' i]",
  "[id*='captcha' i]",
];

const CAPTCHA_TEXT_PATTERNS = [
  /verify you are human/i,
  /prove you are human/i,
  /complete the security check/i,
  /security verification required/i,
  /select all images/i,
  /select all squares/i,
  /i am not a robot/i,
  /human verification/i,
  /additional verification required/i,
];

function getProviderFromUrl(url: string): CaptchaProvider | null {
  const normalizedUrl = url.toLowerCase();

  if (
    normalizedUrl.includes("recaptcha") ||
    normalizedUrl.includes("google.com/recaptcha")
  ) {
    return "google-recaptcha";
  }

  if (normalizedUrl.includes("hcaptcha")) {
    return "hcaptcha";
  }

  if (
    normalizedUrl.includes("challenges.cloudflare.com") ||
    normalizedUrl.includes("cloudflare")
  ) {
    return "cloudflare";
  }

  return null;
}

export async function detectCaptcha(
  page: Page
): Promise<CaptchaDetectionResult> {
  try {
    if (page.isClosed()) {
      return {
        detected: false,
        requiresHuman: false,
        provider: null,
        reason: null,
      };
    }

    // Check known CAPTCHA elements.
    for (const selector of CAPTCHA_SELECTORS) {
      const elements = page.locator(selector);

      const count = await elements.count();

      for (let index = 0; index < Math.min(count, 10); index++) {
        const element = elements.nth(index);

        try {
          if (!(await element.isVisible())) {
            continue;
          }

          let provider: CaptchaProvider = "generic";

          const tagName = await element.evaluate(
            (element) => element.tagName.toLowerCase()
          );

          if (tagName === "iframe") {
            const frameUrl = await element.getAttribute("src");
            provider =
              getProviderFromUrl(frameUrl ?? "") ?? "unknown";
          }

          const className = await element.getAttribute("class");
          const elementId = await element.getAttribute("id");

          if (className?.includes("g-recaptcha")) {
            provider = "google-recaptcha";
          }

          if (className?.includes("h-captcha")) {
            provider = "hcaptcha";
          }

          if (elementId?.includes("captcha")) {
            provider = "generic";
          }

          return {
            detected: true,
            requiresHuman: true,
            provider,
            reason: `Visible CAPTCHA element detected: ${selector}`,
          };
        } catch {
          // Element may have disappeared during inspection.
          continue;
        }
      }
    }

    // Check CAPTCHA-related iframe URLs.
    for (const frame of page.frames()) {
      const provider = getProviderFromUrl(frame.url());

      if (provider) {
        try {
          const frameElement = await frame.frameElement();

          if (await frameElement.isVisible()) {
            return {
              detected: true,
              requiresHuman: true,
              provider,
              reason: "CAPTCHA iframe detected.",
            };
          }
        } catch {
          // Ignore detached or inaccessible frames.
        }
      }
    }

    // Check visible page text for common verification challenges.
    const bodyText = await page.locator("body").innerText({
      timeout: 3000,
    });

    for (const pattern of CAPTCHA_TEXT_PATTERNS) {
      if (pattern.test(bodyText)) {
        return {
          detected: true,
          requiresHuman: true,
          provider: "generic",
          reason: `Human verification message detected: ${pattern}`,
        };
      }
    }

    return {
      detected: false,
      requiresHuman: false,
      provider: null,
      reason: null,
    };
  } catch (error) {
    console.error("CAPTCHA detection error:", error);

    return {
      detected: false,
      requiresHuman: false,
      provider: null,
      reason: "CAPTCHA inspection could not be completed.",
    };
  }
}