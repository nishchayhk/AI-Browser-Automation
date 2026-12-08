import { validateTargetUrl } from "./url-security.js";

async function runTests() {
  console.log("=== URL Security Unit Tests ===\n");

  const testCases: Array<{
    name: string;
    url: string;
    allowLocalDemos?: boolean;
    expectedValid: boolean;
  }> = [
    // Valid public websites
    {
      name: "Valid public HTTPS URL (Justdial)",
      url: "https://www.justdial.com/Free-Listing",
      expectedValid: true,
    },
    {
      name: "Valid public HTTPS URL (Google)",
      url: "https://www.google.com",
      expectedValid: true,
    },
    // Malformed URLs
    {
      name: "Empty URL",
      url: "",
      expectedValid: false,
    },
    {
      name: "Not a URL",
      url: "random-string-not-a-url",
      expectedValid: false,
    },
    // Unsupported protocols
    {
      name: "Javascript protocol",
      url: "javascript:alert(1)",
      expectedValid: false,
    },
    {
      name: "File protocol",
      url: "file:///etc/passwd",
      expectedValid: false,
    },
    {
      name: "Data protocol",
      url: "data:text/html,<h1>hello</h1>",
      expectedValid: false,
    },
    // Embedded credentials
    {
      name: "URL with credentials",
      url: "https://admin:secret@example.com",
      expectedValid: false,
    },
    // SSRF / Localhost attacks
    {
      name: "Localhost HTTP without demo permission",
      url: "http://localhost:8080",
      allowLocalDemos: false,
      expectedValid: false,
    },
    {
      name: "Loopback 127.0.0.1",
      url: "http://127.0.0.1:8080/admin",
      allowLocalDemos: false,
      expectedValid: false,
    },
    {
      name: "Cloud metadata 169.254.169.254",
      url: "http://169.254.169.254/latest/meta-data/",
      allowLocalDemos: false,
      expectedValid: false,
    },
    {
      name: "Cloud metadata hostname",
      url: "http://metadata.google.internal/computeMetadata/v1/",
      allowLocalDemos: false,
      expectedValid: false,
    },
    {
      name: "Private IP (10.0.0.1)",
      url: "http://10.0.0.1/dashboard",
      allowLocalDemos: false,
      expectedValid: false,
    },
    {
      name: "Private IP (192.168.1.1)",
      url: "http://192.168.1.1/setup",
      allowLocalDemos: false,
      expectedValid: false,
    },
    {
      name: "Private IP (172.20.0.5)",
      url: "http://172.20.0.5/api",
      allowLocalDemos: false,
      expectedValid: false,
    },
    // Demo sites with demo permission
    {
      name: "Local demo site 4173 with allowLocalDemos",
      url: "http://127.0.0.1:4173/directory/submit",
      allowLocalDemos: true,
      expectedValid: true,
    },
    {
      name: "Local demo site 4175 with allowLocalDemos",
      url: "http://127.0.0.1:4175/",
      allowLocalDemos: true,
      expectedValid: true,
    },
  ];

  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    const res = await validateTargetUrl(tc.url, {
      allowLocalDemos: tc.allowLocalDemos,
    });

    const isMatch = res.isValid === tc.expectedValid;
    if (isMatch) {
      passed++;
      console.log(`✅ [PASS] ${tc.name}`);
    } else {
      failed++;
      console.error(
        `❌ [FAIL] ${tc.name} - Expected valid: ${tc.expectedValid}, Got: ${res.isValid}. Error: ${res.error}`
      );
    }
  }

  console.log(`\nTests completed: ${passed} passed, ${failed} failed.`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test runner error:", err);
  process.exit(1);
});
