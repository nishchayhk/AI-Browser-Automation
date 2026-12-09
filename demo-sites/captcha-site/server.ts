
import "dotenv/config";
import express, { Request, Response } from "express";

const app = express();
const PORT = Number(process.env.CAPTCHA_DEMO_PORT ?? 4176);

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

function page(title: string, content: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      max-width: 720px;
      margin: 48px auto;
      padding: 0 20px;
      color: #202938;
      background: #f5f7fb;
    }
    main {
      background: white;
      padding: 28px;
      border: 1px solid #dce2ea;
      border-radius: 12px;
    }
    label {
      display: block;
      margin-top: 18px;
      font-weight: 600;
    }
    input, textarea, select {
      display: block;
      box-sizing: border-box;
      width: 100%;
      padding: 12px;
      margin-top: 7px;
      border: 1px solid #bbc4d1;
      border-radius: 6px;
    }
    button {
      margin-top: 24px;
      padding: 12px 18px;
      border: 0;
      border-radius: 6px;
      background: #1d4ed8;
      color: white;
      cursor: pointer;
    }
    .captcha-box {
      margin: 24px 0;
      padding: 22px;
      border: 2px solid #d97706;
      border-radius: 8px;
      background: #fffbeb;
    }
    .captcha-box strong {
      color: #92400e;
    }
    .muted { color: #667085; }
    .success { color: #167044; }
  </style>
</head>
<body>
  <main>
    ${content}
  </main>
</body>
</html>`;
}

app.get("/", (_req: Request, res: Response) => {
  res.send(
    page(
      "CAPTCHA Human Assistance Demo",
      `
        <h1>Business Directory Registration</h1>
        <p class="muted">Local demo for testing human-assisted browser automation.</p>

        <section class="captcha-box g-recaptcha" id="captcha">
          <strong>Human verification required</strong>
          <p>Please complete the demo security check to continue.</p>
          <button type="button" id="solve-captcha">
            Complete Demo Verification
          </button>
        </section>

        <p id="verification-status" role="status" class="muted">
          Waiting for human verification...
        </p>

        <form id="business-form">
          <h2>Business Details</h2>

          <label for="business-name">Business Name</label>
          <input id="business-name" name="businessName" type="text" autocomplete="organization" required>

          <label for="website">Website</label>
          <input id="website" name="website" type="url" autocomplete="url">

          <label for="category">Business Category</label>
          <input id="category" name="category" type="text">

          <label for="description">Business Description</label>
          <textarea id="description" name="description"></textarea>

          <label for="contact-person">Contact Person</label>
          <input id="contact-person" name="contactName" type="text" autocomplete="name">

          <label for="email">Business Email</label>
          <input id="email" name="email" type="email" autocomplete="email">

          <label for="phone">Phone</label>
          <input id="phone" name="phone" type="tel" autocomplete="tel">

          <label for="address">Address</label>
          <textarea id="address" name="address" autocomplete="street-address"></textarea>

          <button type="submit">Demo Submit (Disabled)</button>
        </form>

        <script>
          document.getElementById("solve-captcha").addEventListener("click", () => {
            document.getElementById("captcha").remove();

            const status = document.getElementById("verification-status");
            status.textContent = "Demo verification completed. Automation can resume.";
            status.className = "success";
          });

          document.getElementById("business-form").addEventListener("submit", (event) => {
            event.preventDefault();
            alert("Demo only: actual submission is disabled.");
          });
        </script>
      `
    )
  );
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`CAPTCHA demo running at http://127.0.0.1:${PORT}`);
});
