
import { createServer } from "node:http";

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Multi-Step Business Registration</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      background: #f3f4f6;
      margin: 0;
      padding: 40px 20px;
    }

    .container {
      max-width: 650px;
      margin: auto;
      background: white;
      padding: 30px;
      border-radius: 12px;
      box-shadow: 0 4px 15px rgba(0,0,0,0.08);
    }

    h1 { margin-top: 0; }
    label {
      display: block;
      margin-top: 18px;
      font-weight: bold;
    }

    input, select {
      box-sizing: border-box;
      width: 100%;
      padding: 12px;
      margin-top: 8px;
      border: 1px solid #ccc;
      border-radius: 6px;
    }

    button {
      margin-top: 25px;
      padding: 12px 22px;
      background: #2563eb;
      color: white;
      border: 0;
      border-radius: 6px;
      cursor: pointer;
    }

    .secondary { background: #64748b; }
    .step { display: none; }
    .step.active { display: block; }
    .progress { color: #64748b; margin-bottom: 25px; }
    .review-item { margin: 15px 0; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Business Registration</h1>
    <p class="progress" id="progress">Step 1 of 3</p>

    <form id="registrationForm">

      <section id="step1" class="step active">
        <h2>Business Information</h2>

        <label for="businessName">Business Name</label>
        <input id="businessName" name="businessName"
          type="text" required>

        <label for="website">Company Website</label>
        <input id="website" name="website"
          type="url" required>

        <label for="category">Business Category</label>
        <select id="category" name="category" required>
          <option value="">Choose a category</option>
          <option value="Software Company">Software Company</option>
          <option value="Marketing Agency">Marketing Agency</option>
          <option value="Consulting">Consulting</option>
        </select>

        <button type="button" id="nextStep1">
          Continue to Contact Details
        </button>
      </section>

      <section id="step2" class="step">
        <h2>Contact Information</h2>

        <label for="contactPerson">Contact Person</label>
        <input id="contactPerson" name="contactPerson"
          type="text" required>

        <label for="contactEmail">Business Email</label>
        <input id="contactEmail" name="contactEmail"
          type="email" required>

        <label for="phone">Phone Number</label>
        <input id="phone" name="phone"
          type="tel" required>

        <button type="button" class="secondary" id="previousStep">
          Back
        </button>

        <button type="button" id="reviewStep">
          Continue to Review
        </button>
      </section>

      <section id="step3" class="step">
        <h2>Review Your Information</h2>
        <p>Please review the information before submission.</p>

        <div id="reviewDetails"></div>

        <button type="button" class="secondary" id="editDetails">
          Edit Details
        </button>

        <p><strong>Submission is disabled in this demo.</strong></p>
      </section>

    </form>
  </div>

  <script>
    let currentStep = 1;

    const form = document.getElementById("registrationForm");

    function showStep(step) {
      currentStep = step;

      document.querySelectorAll(".step").forEach(section => {
        section.classList.remove("active");
      });

      document.getElementById("step" + step)
        .classList.add("active");

      document.getElementById("progress").textContent =
        "Step " + step + " of 3";
    }

    function validateCurrentStep() {
      const section = document.getElementById(
        "step" + currentStep
      );

      const inputs = section.querySelectorAll(
        "input, select"
      );

      for (const input of inputs) {
        if (!input.reportValidity()) {
          return false;
        }
      }

      return true;
    }

    document.getElementById("nextStep1").addEventListener(
      "click", () => {
        if (validateCurrentStep()) showStep(2);
      }
    );

    document.getElementById("previousStep").addEventListener(
      "click", () => showStep(1)
    );

    document.getElementById("reviewStep").addEventListener(
      "click", () => {
        if (!validateCurrentStep()) return;

        const names = [
          "businessName",
          "website",
          "category",
          "contactPerson",
          "contactEmail",
          "phone"
        ];

        const review = document.getElementById("reviewDetails");

        review.innerHTML = names.map(name => {
          const input = document.getElementById(name);

          const label = document.querySelector(
            'label[for="' + name + '"]'
          );

          const safeValue = input.value
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;");

          return "<div class='review-item'><strong>" +
            label.textContent +
            ":</strong> " + safeValue + "</div>";
        }).join("");

        showStep(3);
      }
    );

    document.getElementById("editDetails").addEventListener(
      "click", () => showStep(1)
    );
  </script>
</body>
</html>`;


const server = createServer((req, res) => {
  const pathname = new URL(
    req.url ?? "/",
    `http://${req.headers.host}`
  ).pathname;

  if (pathname === "/" && req.method === "GET") {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8"
    });

    res.end(html);
    return;
  }

  res.writeHead(404, {
    "Content-Type": "text/plain"
  });

  res.end("Not Found");
});

server.listen(4175, "127.0.0.1", () => {
  console.log(
    "Multi-step demo running at http://127.0.0.1:4175"
  );
});
