
import type { Page } from "playwright";

export interface StepNavigationResult {
  navigated: boolean;
  buttonLabel?: string;
  message: string;
}

const NEXT_BUTTON_PATTERN =
  /\b(continue|next|review|proceed)\b/i;


async function getVisibleFieldSignature(page: Page): Promise<string> {
  return page.locator(
    "input:visible, select:visible, textarea:visible"
  ).evaluateAll(elements => {
    const signatures = elements.map(element => {
      const field = element as HTMLInputElement;

      return [
        field.id,
        field.name,
        field.type,
        field.getAttribute("aria-label")
      ].join("|");
    });

    return signatures.sort().join(";");
  });
}


export async function navigateToNextStep(
  page: Page
): Promise<StepNavigationResult> {
  const buttons = page.locator(
    "button:visible, input[type='button']:visible"
  );

  const buttonDetails = await buttons.evaluateAll(elements =>
    elements.map(element => {
      const button = element as HTMLButtonElement;

      return {
        text: (
          button.innerText ||
          button.value ||
          button.getAttribute("aria-label") ||
          ""
        ).trim(),
        disabled: button.disabled,
        type: button.type
      };
    })
  );

  const nextButtonIndex = buttonDetails.findIndex(button =>
    !button.disabled &&
    button.type !== "submit" &&
    NEXT_BUTTON_PATTERN.test(button.text)
  );

  if (nextButtonIndex === -1) {
    return {
      navigated: false,
      message: "No eligible next-step button found."
    };
  }

  const selectedButton = buttonDetails[nextButtonIndex];

  const previousSignature = await getVisibleFieldSignature(page);

  console.log(`Navigating using button: ${selectedButton.text}`);

  await buttons.nth(nextButtonIndex).click();

  // Wait until the visible form controls change.
  await page.waitForFunction(
    previous => {
      const visible = Array.from(
        document.querySelectorAll(
          "input, select, textarea"
        )
      ).filter(element => {
        const htmlElement = element as HTMLElement;

        return (
          htmlElement.getClientRects().length > 0 &&
          getComputedStyle(htmlElement).visibility !== "hidden"
        );
      });

      const signature = visible.map(element => {
        const field = element as HTMLInputElement;

        return [
          field.id,
          field.getAttribute("name"),
          field.getAttribute("type"),
          field.getAttribute("aria-label")
        ].join("|");
      }).sort().join(";");

      return signature !== previous;
    },
    previousSignature,
    { timeout: 5000 }
  );

  return {
    navigated: true,
    buttonLabel: selectedButton.text,
    message: "Next form step detected."
  };
}
