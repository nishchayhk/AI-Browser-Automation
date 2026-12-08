
import "dotenv/config";
import express from "express";

const app = express();
const PORT = 4174;

app.use(express.urlencoded({ extended: true }));

app.get("/", (_req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Form Variation Test</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          max-width: 650px;
          margin: 40px auto;
          padding: 20px;
          background: #f4f6f8;
        }
        form {
          background: white;
          padding: 24px;
          border-radius: 10px;
        }
        .field {
          margin-bottom: 20px;
        }
        label, legend {
          display: block;
          margin-bottom: 8px;
          font-weight: bold;
        }
        input:not([type="radio"]):not([type="checkbox"]),
        select, textarea {
          width: 100%;
          box-sizing: border-box;
          padding: 10px;
          border: 1px solid #bbb;
          border-radius: 5px;
        }
        .choice label {
          display: inline-block;
          font-weight: normal;
          margin-right: 16px;
        }
        button {
          padding: 12px 18px;
          cursor: pointer;
        }
      </style>
    </head>
    <body>
      <h1>Contact Information</h1>
      <p>Test form for reusable browser form inspection.</p>

      <form action="/submit" method="POST">
        <div class="field">
          <label for="full-name">Your full name</label>
          <input
            id="full-name"
            name="fullName"
            type="text"
            placeholder="Enter your name"
            required
          />
        </div>

        <div class="field">
          <label for="contact-email">Email for replies</label>
          <input
            id="contact-email"
            name="contactEmail"
            type="email"
            placeholder="you@example.com"
            required
          />
        </div>

        <div class="field">
          <label for="department">Choose a department</label>
          <select id="department" name="department" required>
            <option value="">Select a department</option>
            <option value="sales">Sales</option>
            <option value="support">Customer Support</option>
            <option value="engineering">Engineering</option>
          </select>
        </div>

        <fieldset class="field choice">
          <legend>Preferred contact method</legend>

          <label>
            <input
              type="radio"
              name="contactMethod"
              value="email"
              required
            />
            Email
          </label>

          <label>
            <input
              type="radio"
              name="contactMethod"
              value="phone"
            />
            Phone
          </label>
        </fieldset>

        <div class="field choice">
          <label>
            <input
              type="checkbox"
              name="newsletter"
              value="yes"
            />
            Send me product updates
          </label>
        </div>

        <div class="field">
          <label for="message">How can we help?</label>
          <textarea
            id="message"
            name="message"
            placeholder="Describe your request"
            rows="4"
            required
          ></textarea>
        </div>

        <div class="field">
          <label for="account-id">Account ID (read-only)</label>
          <input
            id="account-id"
            name="accountId"
            type="text"
            value="DEMO-001"
            disabled
          />
        </div>

        <button type="submit">Submit Test Form</button>
      </form>
    </body>
    </html>
  `);
});

app.post("/submit", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head><title>Test Complete</title></head>
    <body>
      <main>
        <h1>Test Form Submitted Successfully</h1>
        <p>Thank you, ${escapeHtml(String(req.body.fullName ?? ""))}.</p>
        <p role="status">Submission received successfully.</p>
      </main>
    </body>
    </html>
  `);
});

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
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

app.listen(PORT, "127.0.0.1", () => {
  console.log(
    `Form variation test running at http://127.0.0.1:${PORT}`
  );
});
