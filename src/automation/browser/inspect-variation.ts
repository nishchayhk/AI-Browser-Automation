
import "dotenv/config";
import { chromium } from "playwright";
import { inspectForm } from "./form-inspector";

async function main(): Promise<void> {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    await page.goto("http://127.0.0.1:4174", {
      waitUntil: "domcontentloaded"
    });

    const fields = await inspectForm(page);

    console.log("\nTotal detected controls:", fields.length);

    console.log(
      "Control types:",
      fields.map((field) => field.fieldType)
    );

    console.log(
      "Disabled controls:",
      fields.filter((field) => field.disabled).length
    );

    console.log(
      "Controls with placeholders:",
      fields.filter((field) => field.placeholder !== null).length
    );
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error("Inspector test failed:", error);
  process.exitCode = 1;
});
