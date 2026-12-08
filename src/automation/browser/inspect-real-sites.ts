import { chromium } from "playwright";

async function inspectRealSites() {
  console.log("=== Inspecting Real Target Websites ===\n");

  const browser = await chromium.launch({
    headless: false, // visible to see what's happening
  });

  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 800 },
  });

  // 1. Inspect Justdial Free Listing
  console.log("--- 1. Justdial Free Listing ---");
  const jdPage = await context.newPage();
  try {
    console.log("Navigating to https://www.justdial.com/Free-Listing ...");
    await jdPage.goto("https://www.justdial.com/Free-Listing", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    await jdPage.waitForTimeout(3000);

    const title = await jdPage.title();
    console.log("Page Title:", title);

    // Check forms and inputs
    const formCount = await jdPage.locator("form").count();
    console.log("Form tags count:", formCount);

    const allInputs = await jdPage.locator("input, select, textarea").evaluateAll((elements) => {
      return elements.map((el, i) => {
        const input = el as HTMLInputElement;
        return {
          index: i,
          tagName: input.tagName,
          type: input.type,
          id: input.id,
          name: input.name,
          placeholder: input.placeholder,
          visible: input.offsetParent !== null,
          ariaLabel: input.getAttribute("aria-label"),
          className: input.className,
        };
      });
    });

    console.log("All input elements found on Justdial:", allInputs.length);
    console.table(allInputs);
  } catch (e: any) {
    console.error("Justdial inspection error:", e.message);
  } finally {
    await jdPage.close();
  }

  // 2. Inspect Chennaigatedcommunity
  console.log("\n--- 2. Chennaigatedcommunity ---");
  const cgcPage = await context.newPage();
  try {
    console.log("Navigating to https://chennaigatedcommunity.in/ ...");
    await cgcPage.goto("https://chennaigatedcommunity.in/", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    await cgcPage.waitForTimeout(3000);

    const title = await cgcPage.title();
    console.log("Page Title:", title);

    const allInputs = await cgcPage.locator("input, select, textarea").evaluateAll((elements) => {
      return elements.map((el, i) => {
        const input = el as HTMLInputElement;
        return {
          index: i,
          tagName: input.tagName,
          type: input.type,
          id: input.id,
          name: input.name,
          placeholder: input.placeholder,
          value: input.value,
          visible: input.offsetParent !== null,
          ariaLabel: input.getAttribute("aria-label"),
          outerHTML: input.outerHTML.slice(0, 150),
        };
      });
    });

    console.log("All input elements found on Chennaigatedcommunity:", allInputs.length);
    console.table(allInputs);
  } catch (e: any) {
    console.error("Chennaigatedcommunity inspection error:", e.message);
  } finally {
    await cgcPage.close();
  }

  await browser.close();
  console.log("\nInspection complete!");
}

inspectRealSites().catch(console.error);
