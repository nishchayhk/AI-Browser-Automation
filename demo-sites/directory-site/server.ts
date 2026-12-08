import "dotenv/config";
import express, { Request, Response } from "express";

const app = express();
const PORT = Number(process.env.DEMO_PORT ?? 4173);

app.use(express.urlencoded({ extended: false, limit: "50kb" }));

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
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
    input, select {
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
  res.redirect("/directory/submit");
});

app.get("/directory/submit", (_req: Request, res: Response) => {
  res.send(
    page(
      "Business Directory Registration - Step 1",
      `
        <h1>Business Directory Registration</h1>
        <p class="muted">Step 1 of 2 — Business details</p>

        <form action="/directory/step2" method="POST">
          <label for="org-name">Trading / Organization Name</label>
          <input
            id="org-name"
            name="businessName"
            type="text"
            autocomplete="organization"
            required
          >

          <label for="site-url">Official Website Address</label>
          <input
            id="site-url"
            name="website"
            type="url"
            required
          >

          <label for="business-type">Primary Business Category</label>
          <select id="business-type" name="category" required>
            <option value="">Choose a category</option>
            <option value="Software Company">Software Company</option>
            <option value="Marketing Agency">Marketing Agency</option>
            <option value="Consulting">Consulting</option>
          </select>

          <button type="submit">Continue to Contact Details</button>
        </form>
      `
    )
  );
});

app.post("/directory/step2", (req: Request, res: Response) => {
  const businessName = String(req.body.businessName ?? "").trim();
  const website = String(req.body.website ?? "").trim();
  const category = String(req.body.category ?? "").trim();

  if (!businessName || !website || !category) {
    res.status(400).send("Missing required business information.");
    return;
  }

  res.send(
    page(
      "Business Directory Registration - Step 2",
      `
        <h1>Contact Details</h1>
        <p class="muted">Step 2 of 2 — Contact information</p>

        <form action="/directory/complete" method="POST">
          <input
            type="hidden"
            name="businessName"
            value="${escapeHtml(businessName)}"
          >
          <input
            type="hidden"
            name="website"
            value="${escapeHtml(website)}"
          >
          <input
            type="hidden"
            name="category"
            value="${escapeHtml(category)}"
          >

          <label for="contact-person">Primary Contact Person</label>
          <input
            id="contact-person"
            name="contactName"
            type="text"
            autocomplete="name"
            required
          >

          <label for="contact-email">Business Email Address</label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autocomplete="email"
            required
          >

          <button type="submit">Submit Business Listing</button>
        </form>
      `
    )
  );
});

app.post("/directory/complete", (req: Request, res: Response) => {
  const businessName = String(req.body.businessName ?? "").trim();
  const website = String(req.body.website ?? "").trim();
  const category = String(req.body.category ?? "").trim();
  const contactName = String(req.body.contactName ?? "").trim();
  const email = String(req.body.email ?? "").trim();

  if (!businessName || !website || !category || !contactName || !email) {
    res.status(400).send("Missing required registration information.");
    return;
  }

  // Demo only: this confirms receipt but does not save a real directory listing.
  const reference = `DEMO-${Date.now()}`;

  res.send(
    page(
      "Business Listing Submitted",
      `
        <h1 class="success">Registration Submitted Successfully</h1>
        <p role="status">Your business listing has been received.</p>

        <h2>Submission Details</h2>
        <p><strong>Reference:</strong> ${escapeHtml(reference)}</p>
        <p><strong>Business:</strong> ${escapeHtml(businessName)}</p>
        <p><strong>Website:</strong> ${escapeHtml(website)}</p>
        <p><strong>Category:</strong> ${escapeHtml(category)}</p>
        <p><strong>Contact:</strong> ${escapeHtml(contactName)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      `
    )
  );
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`Demo directory running at http://127.0.0.1:${PORT}`);
});
