import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];

function walk(dir, extList) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full, extList));
    } else if (extList.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function rel(file) {
  return path.relative(root, file);
}

function checkRegex(file, text, regex, message) {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) return;
    if (regex.test(line)) {
      errors.push(`${rel(file)}:${idx + 1}: ${message}`);
    }
  });
}

// 1. Page Objects: no assertions, no fixed sleeps, no hardcoded URLs, no manual screenshots
for (const file of walk(path.join(root, "cypress/pages"), [".js"])) {
  const text = fs.readFileSync(file, "utf8");
  const isBase = path.basename(file) === "BasePage.js";
  checkRegex(file, text, /\bexpect\s*\(/, "Page Objects must not contain expect() assertions.");
  if (!isBase) {
    checkRegex(
      file,
      text,
      /\.should\s*\(/,
      "Concrete Page Objects must not call .should(); use BasePage wait helpers and assert in step definitions."
    );
  }
  checkRegex(file, text, /cy\.wait\s*\(\s*\d+\s*\)/, "Do not use fixed numeric cy.wait(ms) sleeps.");
  checkRegex(file, text, /https?:\/\/(localhost|127\.0\.0\.1)/i, "Do not hardcode localhost URLs; use Cypress baseUrl.");
  checkRegex(file, text, /cy\.screenshot\s*\(/, "Do not call cy.screenshot() manually; screenshotOnRunFailure handles failure evidence.");
}

// 2. API Clients: no assertions, no fixed sleeps, no hardcoded URLs
for (const file of walk(path.join(root, "cypress/api"), [".js"])) {
  const text = fs.readFileSync(file, "utf8");
  checkRegex(file, text, /\bexpect\s*\(/, "API clients must not contain expect() assertions.");
  checkRegex(file, text, /\.should\s*\(/, "API clients must not contain .should() assertions.");
  checkRegex(file, text, /cy\.wait\s*\(\s*\d+\s*\)/, "Do not use fixed numeric cy.wait(ms) sleeps.");
  checkRegex(file, text, /https?:\/\/(localhost|127\.0\.0\.1)/i, "Do not hardcode localhost URLs; use Cypress baseUrl.");
}

// 3. Step definitions: thin glue only (no raw cy.get/visit/contains/request, no fixed sleeps, no hardcoded URLs)
for (const file of walk(path.join(root, "cypress/support/step_definitions"), [".js"])) {
  const text = fs.readFileSync(file, "utf8");
  checkRegex(file, text, /\bcy\.(get|visit|contains|request|find|xpath)\s*\(/, "Step definitions must call Page Objects or API clients, never raw Cypress locator/HTTP commands.");
  checkRegex(file, text, /cy\.wait\s*\(\s*\d+\s*\)/, "Do not use fixed numeric cy.wait(ms) sleeps.");
  checkRegex(file, text, /https?:\/\/(localhost|127\.0\.0\.1)/i, "Do not hardcode localhost URLs.");
  checkRegex(file, text, /cy\.screenshot\s*\(/, "Do not call cy.screenshot() manually.");
}

// 4. Feature files: valid header, no skipped bug tests, no raw URLs or CSS selectors in Gherkin
for (const file of walk(path.join(root, "cypress/e2e/features"), [".feature"])) {
  const text = fs.readFileSync(file, "utf8");
  if (!/^\s*Feature:/m.test(text)) {
    errors.push(`${rel(file)}:1: Missing Feature: header.`);
  }
  if (!/^\s*Scenario(?: Outline)?:/m.test(text)) {
    errors.push(`${rel(file)}:1: Feature file must contain at least one Scenario or Scenario Outline.`);
  }
  const lines = text.split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (/@G28-\d+/.test(line) && /@(skip|ignore|pending|disabled)/i.test(line)) {
      errors.push(`${rel(file)}:${idx + 1}: Known bug scenarios (@G28-XXX) must fail on purpose, never be skipped or ignored.`);
    }
    if (/https?:\/\/(localhost|127\.0\.0\.1)/i.test(line)) {
      errors.push(`${rel(file)}:${idx + 1}: Do not put hardcoded URLs in Gherkin feature files.`);
    }
  });
}

if (errors.length > 0) {
  console.error("Framework check failed with " + errors.length + " violation(s):\n");
  for (const err of errors) {
    console.error("  - " + err);
  }
  process.exit(1);
}

console.log("Framework check passed: all 4-layer architecture and Gherkin rules satisfied.");
