# Contributing Guide: IS 4600 ITQA Group 28 (Cucumber + Cypress)

Framework standards, ownership boundaries, and pull request rules for every Group 28 member working in `B22_IT_Group_28`. Follow these rules so every pull request matches the IS 4600 architecture and merges cleanly.

## 1. Project overview

- **Module.** IS 4600 IT Quality Assurance (Batch 22, Group 28).
- **System under test (SUT).** QA Training App (Plant Shop / Nursery Management app, Task 3 JAR, SRS v2.2) running at `http://localhost:8080` by default.
- **Assigned stack.** **Cucumber** (`@badeball/cypress-cucumber-preprocessor`) + **Cypress 16** (UI and API via `cy.request`), requiring **Node.js 22, 24, or 26+**.
- **Minimum automation target.** **At least 180 automated test cases total** (minimum **30 per member**: at least 15 API + 15 UI each). Group 28 targets **~200 automated cases**: all **185 Task 1 cases** plus all **16 reported bugs (`G28-001` to `G28-016`)** from `Group28_Task3_TestCases_v0.6.xlsx`. The remaining passing `GAP-*`/`DX-*`/`FR-*` rows are optional.

## 2. Strict 4-layer architecture (one way down)

Each layer talks only to the layer directly below it.

| Layer | Folder | Responsibility | Forbidden |
|---|---|---|---|
| 1. Feature files | `cypress/e2e/features/api/` and `ui/` | Readable Gherkin scenarios, `Scenario Outline` tables, and tags | Raw URLs, CSS selectors, sleeps, click-by-click UI scripts |
| 2. Step definitions | `cypress/support/step_definitions/` | Thin glue calling Page Objects or API clients, plus `expect(...)` assertions | Raw `cy.get()`, `cy.visit()`, `cy.contains()`, `cy.request()`, `cy.wait(<ms>)`, hardcoded `/api/...` route maps |
| 3. Page Objects and API clients | `cypress/pages/` and `cypress/api/` | Encapsulate UI locators/actions/waits and HTTP endpoints/headers | Any `expect()` business assertion; `.should()` condition waits belong strictly in `BasePage.js` |
| 4. Cypress + config | `cypress.config.cjs`, `cypress/support/` | Browser driving, HTTP transport, config, fresh scenario context, test data factory | Hardcoded passwords or secrets in tracked files |

## 3. Page Object Model rules (`cypress/pages/`)

1. **One class per screen.** Extend `BasePage` (for example, `AdminPlantsPage extends BasePage`). Never mix locators from two different screens in one Page Object.
2. **Keep locators private.** Declare selectors as private class fields (`#searchInput = "#search"`). Step definitions never see CSS selectors or XPath.
3. **Locator priority.** Follow this order:
   1. `id` (for example, `#login-submit`)
   2. `data-testid` / `data-*` attribute (the QA Training App provides `data-testid` on almost every control)
   3. Clean semantic CSS selector
   4. XPath last (avoid positional XPath like `//div[2]/button` and styling classes like `.btn-primary`)
4. **Methods are user actions or readers.** Name methods `searchFor(term)`, `deletePlant(name)`, `getVisiblePlantRows()`, not `clickButton()`.
5. **No business assertions inside Page Objects.** Return values or Cypress chainables (`getFieldErrorDetails()`, `getVisiblePlantRows()`); perform `expect(...)` in step definitions.
6. **Waits live inside Page Objects via `BasePage`.** Use `this.waitForVisible(...)`, `this.waitForHidden(...)`, `this.waitForPath(...)`, `this.waitForAttr(...)`, `this.openModalAndWait(...)`, or `cy.intercept(...)` + `cy.wait("@alias")`. Never use fixed numeric sleeps like `cy.wait(3000)`.
7. **No manual screenshots.** `screenshotOnRunFailure: true` captures failure evidence automatically. Do not call `cy.screenshot()` in steps or Page Objects.

## 4. API client rules (`cypress/api/`)

1. **One class per resource.** Extend `BaseApiClient` (`PlantListApi`, `PlantApi`, `CategoryApi`, `SaleApi`, `UserApi`, `DashboardApi`, `CatalogApi`). Use the shared `cypress/api/FixtureApi.js` for cross-module prerequisite setup (`createCategory`, `createPlant`, `createSale`, `searchUsers`, `deactivateUser`) instead of duplicating those calls in resource clients.
2. **Always route requests through `BaseApiClient`.** `BaseApiClient` enforces `failOnStatusCode: false` and `timeout: Config.timeoutMs()` so negative QA tests (`400`, `401`, `403`, `404`, `409`, `415`, `500`) return the full response cleanly.
3. **No assertions inside API clients.** Return the `cy.request(...)` chainable; assert status, `Content-Type`, `body.success`, `body.message`, and `body.data` / `body.errors` (or their absence) in step definitions.
4. **Verify mutations with a follow-up `GET`.** After `POST`, `PUT`, `PATCH`, or `DELETE`, send a follow-up `GET` to confirm state actually changed in the database.
5. **Header note for `G28-004`.** `BaseApiClient` omits `X-Requested-With: XMLHttpRequest` by default (matching Swagger/Postman direct API calls). Pass `{ includeXRequestedWith: true }` when registering reusable fixture users that need to log in; keep `includeXRequestedWith: false` strictly for the `G28-004` bug scenario.

## 5. Cucumber and Gherkin rules (`cypress/e2e/features/`)

1. **Declarative, not imperative.** Describe *what* the user or caller does (`When the Client buys 10 units of the created plant`), not *how* (`When I type 10 in #quantity and click #confirm`).
2. **One behavior per scenario.** Target roughly 6 steps or fewer. Titles state the rule (never `Test plant 1`).
3. **Arrange, Act, Assert** maps 1-to-1 to `Given`, `When`, `Then`. Keep actions out of `Then` steps.
4. **`Scenario Outline` vs inline Data Table.** Group similar boundary/partition cases into one `Scenario Outline` with visible input columns and a `tcId` column in `Examples`. Put per-test-case tags (`@REG-API-02`) on separate `Examples:` blocks (not all on the outline header) so `--expose tags="@REG-API-02"` runs only that row. Use an inline Data Table when one step needs a multi-field payload or assertion table.
5. **No duplicate step definitions.** Reuse steps in `cypress/support/step_definitions/common.steps.js` first (including API auth and Admin/Client UI login). Prefix module-specific steps clearly with your domain context so two members never register identical Cucumber expressions.
6. **No shared static state.** Store per-scenario tokens, responses, and created IDs in `context` (`cypress/support/context.js`), which resets in `Before`.
7. **Independent, repeatable data.** Generate fresh names and usernames with `cypress/support/dataFactory.js` (respects SRS 3 to 10 char category names and 3 to 25 char plant names). Never rely on pre-existing rows or hardcoded IDs like `plant 1`.
8. **Required tags and TC ID traceability.** Tag every member scenario with:
   - Member index: `@225014H`, `@225004D`, `@225068B`, `@225025R`, `@225023J`, or `@225029H` (shared `@smoke` scenarios are exempt from member tags)
   - Surface: `@api` and/or `@ui`
   - Test case ID: `@PL-API-01` (or per-`Examples:` block tag + `<tcId>` column)
   - Category: `@smoke` (shared baseline check) or `@bug @G28-XXX` (known reported defect)

## 6. Handling known bugs (`G28-001` to `G28-016`)

- **Do NOT fix the app, skip the test, or invert the assertion.**
- Write the assertion for the **SRS v2.2 expected behavior** so the test **fails on purpose** against the Task 3 JAR.
- Tag the scenario with `@bug @G28-XXX` and your member index (for example, `@225014H @api @bug @G28-004`).
- This separates known reported defects from new regressions during the live demo.

## 7. Configuration and secrets

- Keep `baseUrl`, timeouts, and credentials outside code. Read credentials via `Config.adminCredentials().then(...)` / `Config.clientCredentials().then(...)` (Cypress 16 removed `Cypress.env()` and uses `cy.env()`).
- Copy `cypress.env.example.json` to `cypress.env.json` locally and fill in the accounts from Deployment Guide v1.2.
- **Never commit `cypress.env*.json`, `.env`, passwords, tokens, `reports/`, or `*.pdf`/`*.xlsx`**. This repository is public on GitHub.

## 8. Member ownership matrix (~200 test cases, zero merge conflicts)

**Target per member:** automate **all of your Task 1 cases (30 to 33 each: 15+ API, 15+ UI)** PLUS **all of your assigned `@bug @G28-XXX` cases** (~200 total across the group, clearing the 180 minimum and covering 100% of Task 1 and the Task 3 bug report). Extra passing `GAP-*`/`DX-*`/`FR-*` rows from `Group28_Task3_TestCases_v0.6.xlsx` are optional.

**Strict rule: create and edit only the files listed under your own index.** Do not edit another member's Page Objects, API clients, step files, or feature files. Coordinate in the group chat before editing shared files (`common.steps.js`, `BasePage.js`, `BaseApiClient.js`, `AuthApi.js`, `FixtureApi.js`, `dataFactory.js`).

| Member | Target Quota (Task 1 + Bugs; Task 3 workbook max) | Assigned Bugs (`@bug @G28-XXX`, must FAIL) | Owned Files (create in your branch) |
|---|---|---|---|
| `225014H` (Dasun) | 30 Task 1 + bugs (34 automated; workbook max 41) | `G28-004` (API: direct register login 404), `G28-005` (UI: stock 5 shows Low badge), `G28-012` (API+UI: Plants page 2 skips record) | `cypress/api/PlantListApi.js`, `cypress/pages/AdminPlantsPage.js`, `cypress/pages/ClientRegisterPage.js`, `cypress/support/plantFixtures.js`, `cypress/support/step_definitions/225014H_plants_register.steps.js`, `cypress/e2e/features/api/225014H_plants_register.feature`, `cypress/e2e/features/ui/225014H_plants_register.feature` |
| `225004D` (Savindu) | 33 Task 1 + bugs (workbook max 38) | `G28-006` (UI: 0-stock plant shows In Stock + Buy enabled), `G28-011` (UI: Dashboard "View users" opens Plants) | `cypress/api/DashboardApi.js`, `cypress/api/CatalogApi.js`, `cypress/pages/AdminDashboardPage.js`, `cypress/pages/ClientCatalogPage.js`, `cypress/support/step_definitions/225004D_dashboard_catalog.steps.js`, `cypress/e2e/features/api/225004D_dashboard_catalog.feature`, `cypress/e2e/features/ui/225004D_dashboard_catalog.feature` |
| `225068B` (Gangulel) | 30 Task 1 + bugs (workbook max 40) | `G28-008` (UI: Admin Categories Reset does not clear search input) | `cypress/api/CategoryApi.js`, `cypress/pages/AdminCategoriesPage.js`, `cypress/pages/ClientPlantDetailsPage.js`, `cypress/support/step_definitions/225068B_categories_details.steps.js`, `cypress/e2e/features/api/225068B_categories_details.feature`, `cypress/e2e/features/ui/225068B_categories_details.feature` |
| `225025R` (Anjana) | 31 Task 1 + bugs (workbook max 47) | `G28-002` (API+UI: Client purchase does not reduce stock; delete inflates stock), `G28-003` (API+UI: Add Plant allows price 0), `G28-015` (UI: Buy Plant total short by 1 unit for qty >= 10), `G28-016` (UI: Buy Plant wrong validation message for qty 0) | `cypress/api/PlantApi.js`, `cypress/pages/AdminPlantFormPage.js`, `cypress/pages/ClientBuyPlantPage.js`, `cypress/support/step_definitions/225025R_plant_buy.steps.js`, `cypress/e2e/features/api/225025R_plant_buy.feature`, `cypress/e2e/features/ui/225025R_plant_buy.feature` |
| `225023J` (Tharuka) | 31 Task 1 + bugs (workbook max 44) | `G28-001` (API+UI: Client My Purchases shows other clients' purchases), `G28-009` (UI: My Purchases displays UTC instead of Sri Lanka time), `G28-014` (API+UI: Admin Sales leap-day filter returns 500) | `cypress/api/SaleApi.js`, `cypress/pages/AdminSalesPage.js`, `cypress/pages/ClientPurchasesPage.js`, `cypress/support/step_definitions/225023J_sales_purchases.steps.js`, `cypress/e2e/features/api/225023J_sales_purchases.feature`, `cypress/e2e/features/ui/225023J_sales_purchases.feature` |
| `225029H` (Vinuka) | 30 Task 1 + bugs (workbook max 53) | `G28-007` (UI: Cancel on deactivate confirmation still deactivates Client), `G28-010` (UI: Admin nav misspells Training as Traning), `G28-013` (API: Deactivated Client token accesses Admin API endpoints) | `cypress/api/UserApi.js`, `cypress/pages/AdminUsersPage.js`, `cypress/pages/AdminNavComponent.js`, `cypress/support/step_definitions/225029H_users_guards.steps.js`, `cypress/e2e/features/api/225029H_users_guards.feature`, `cypress/e2e/features/ui/225029H_users_guards.feature` |

Note on `G28-013`: In `Group28_Task3_TestCases_v0.6.xlsx`, `VER-API-01` was logged by `225014H`. In automation it is placed with `225029H` to align with User Management and Access Guards and balance member workload. Both members should be ready to explain it.
Note on `DX-ADM-03` (`225014H`): Implements the full SRS expected flow (open filtered page 2, verify the 11th plant, delete it via confirmation, verify 10 survivors on page 1 and 404 via API). It currently fails at the page-2 verification step because `G28-012` returns an empty page 2.

## 9. Git and PR workflow

1. **Never commit or push directly to `main`.**
2. **Pull latest `main` before branching:**
   ```bash
   git checkout main && git pull origin main
   git checkout -b feat/<index>-<short-scope>
   ```
   Example: `feat/225004D-dashboard-catalog`
3. **Make small, focused commits** with clear imperative messages:
   - `feat(225004D): add AdminDashboardPage and DashboardApi`
   - `test(225004D): add G28-006 and G28-011 bug scenarios`
4. **Verify before pushing:**
   - Run your own tag locally against the running Task 3 app: `npx cypress run --expose tags="@<index>"`.
   - Confirm passing tests pass and `@G28-XXX` tests fail for the exact SRS reason reported in `Group28_Task3_Bug_Report.pdf`.
5. **Rebase or merge latest `main` before opening your PR** to resolve conflicts early.
6. **Open a Pull Request into `main`** using `.github/PULL_REQUEST_TEMPLATE.md`, leave the reviewer checklist unchecked for your reviewer, and get at least one teammate review before merging.

## 10. QA Training App quick reference (SRS v2.2)

### Web routes
- Admin App: `/admin` (redirects to login/dashboard), `/admin/login`, `/admin/dashboard`, `/admin/categories`, `/admin/categories/add`, `/admin/categories/edit/{id}`, `/admin/plants`, `/admin/plants/add`, `/admin/plants/edit/{id}`, `/admin/sales`, `/admin/sales/new`, `/admin/users`
- Client App: `/client` (redirects to catalog), `/client/login`, `/client/register`, `/client/plants`, `/client/plants/{id}`, `/client/plants/{id}/buy`, `/client/purchases`

### API endpoints
- Health: `GET /api/health`
- Admin Auth: `POST /api/admin/auth/login`, `POST /api/admin/auth/logout`
- Admin Dashboard: `GET /api/admin/dashboard/summary`
- Admin Categories: `GET/POST /api/admin/categories`, `GET /api/admin/categories/main`, `GET /api/admin/categories/sub`, `GET/PUT/DELETE /api/admin/categories/{id}`
- Admin Plants: `GET/POST /api/admin/plants`, `GET /api/admin/plants/in-stock`, `GET/PUT/DELETE /api/admin/plants/{id}`
- Admin Sales: `GET/POST /api/admin/sales`, `DELETE /api/admin/sales/{id}`
- Admin Users: `GET /api/admin/users`, `PATCH /api/admin/users/{id}/deactivate`, `PATCH /api/admin/users/{id}/activate`
- Client Public: `POST /api/client/public/auth/register`, `POST /api/client/public/auth/login`, `GET /api/client/public/categories`, `GET /api/client/public/plants`, `GET /api/client/public/plants/{id}`
- Client Protected: `GET /api/client/me`, `POST /api/client/auth/logout`, `GET /api/client/plants/{id}/buy-info`, `GET/POST /api/client/purchases`

### Key SRS v2.2 rules
- Response envelope: `{ success, message, data | errors }`.
- Pagination: `page` starts at `1`; default `size` is `10` (`12` for Client Catalog), max `100`.
- Dates: API timestamps are UTC (`Z`); web UI display and Sales date filters (`soldFrom`, `soldTo`) use Sri Lanka time (`Asia/Colombo`, UTC+05:30).
- Roles and auth messages (SRS 4.2):
  - Missing token on protected APIs: `401` with `"Authentication required"`.
  - Wrong role token (Client on `/api/admin/...` or Admin on `/api/client/...`): `403` with `"You do not have permission to access this resource"`.
  - Deactivated Client token: `401` with `"Your account is inactive. Please contact support."`.
