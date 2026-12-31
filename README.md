# B22 IT Group 28: ITQA Test Automation Framework

BDD test automation suite for the **QA Training App** (IS 4600 IT Quality Assurance, University of Moratuwa, Group 28), built with **Cucumber** (`@badeball/cypress-cucumber-preprocessor`) and **Cypress** for both API and UI testing.

## Architecture

The project follows a strict 4-layer architecture (each layer calls only the layer below it):

```text
cypress/
├── e2e/features/
│   ├── api/                 # Layer 1: Cucumber API .feature files
│   └── ui/                  # Layer 1: Cucumber UI .feature files
├── support/
│   ├── step_definitions/    # Layer 2: Thin Gherkin step glue + assertions
│   ├── config.js            # Externalized config accessor
│   ├── context.js           # Fresh per-scenario state (reset in Before hook)
│   ├── dataFactory.js       # Unique test data generators
│   └── e2e.js               # Cypress support entry point
├── pages/                   # Layer 3 (UI): Page Objects (private locators, actions, waits, zero assertions)
└── api/                     # Layer 3 (API): API client classes (failOnStatusCode: false, zero assertions)
cypress.config.cjs           # Layer 4: Cypress + esbuild + Cucumber preprocessor config
scripts/check-framework.mjs  # Static rule validator (npm run check)
```

## Prerequisites

- **Node.js 20+** and `npm`
- **QA Training App (Task 3 JAR)** running locally on `http://localhost:8080` (with Java 21 and MySQL 8 per Deployment Guide v1.2). Confirm `http://localhost:8080/api/health` returns `"status":"UP"`.

## Setup

1. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/dasun-sathsara/B22_IT_Group_28.git
   cd B22_IT_Group_28
   npm install
   ```
   If your npm version blocks postinstall scripts (for example npm 12+), approve `cypress` and `esbuild` or run `npx cypress install` so the Cypress binary downloads.

2. Create your local environment file (gitignored, never committed):
   ```bash
   cp cypress.env.example.json cypress.env.json
   ```
   Edit `cypress.env.json` with the Admin and Client accounts configured in your local `application.yml` (see Deployment Guide v1.2).

3. Override the target URL or timeout without editing tracked files:
   ```bash
   CYPRESS_BASE_URL=http://localhost:8080 CYPRESS_TIMEOUT_MS=10000 npm run test:smoke
   ```

## Running tests

- **Validate framework architecture rules (no app required):**
  ```bash
  npm run check
  ```
- **Run smoke suite (headless):**
  ```bash
  npm run test:smoke
  ```
- **Run all tests (headless):**
  ```bash
  npm test
  ```
- **Run API or UI suites only:**
  ```bash
  npm run test:api
  npm run test:ui
  ```
- **Run by member index or bug ID (live demo filtering):**
  ```bash
  npx cypress run --env tags="@225014H"
  npx cypress run --env tags="@G28-004"
  npx cypress run --env tags="@bug"
  ```
- **Open interactive Cypress runner (GUI):**
  ```bash
  npm run cy:open
  ```

## Reports and failure evidence

- **HTML report:** `reports/cucumber-report.html` (generated automatically on every run).
- **JSON report:** `reports/cucumber-report.json`.
- **Failure screenshots:** `cypress/screenshots/` (captured automatically on failure via `screenshotOnRunFailure: true`).

## Test coverage and known bugs (`@G28-001` to `@G28-016`)

The suite targets **~200 automated test cases** (clearing the 180 minimum across 6 members): all **185 Task 1 API/UI cases** (30 to 33 per member) plus all **16 reported Task 3 bugs (`G28-001` to `G28-016`)** from `Group28_Task3_TestCases_v0.6.xlsx`. Remaining passing `GAP`/`DX`/`FR` cases are optional.

Scenarios tagged `@bug` and `@G28-XXX` assert the **SRS v2.2 expected behavior** against the unpatched Task 3 JAR. They **fail intentionally** to reproduce the reported defects and distinguish known bugs from new regressions.

## Contributing

Read [AGENTS.md](AGENTS.md) before writing code or opening a pull request. Never commit directly to `main`; use one feature branch and one reviewed pull request per member scope.
