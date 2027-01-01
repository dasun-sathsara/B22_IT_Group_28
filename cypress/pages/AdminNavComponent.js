import { BasePage } from "./BasePage";

/**
 * Shared navigation, branding, responsive layout, access-guard, and Sales retention reader component.
 * Keeps locators private; delegates condition waits to BasePage; contains zero business assertions.
 */
export class AdminNavComponent extends BasePage {
  // Admin topbar & sidebar (admin-layout.js)
  #brandText = ".admin-topbar .navbar-brand span";
  #brandLogo = '[data-testid="brand-logo"]';
  #navUsername = '[data-testid="nav-username"]';
  #navLogout = '[data-testid="nav-logout"]';
  #navLogoutText = '[data-testid="nav-logout"] span';
  #sidebar = "#admin-sidebar";
  #sidebarToggle = 'header button[data-bs-target="#admin-sidebar"]';
  #menuLinks = "#admin-menu a.nav-link";

  // Admin Sales retention view (used for USR-UI-04 and USR-UI-05 without touching AdminSalesPage)
  #salesTable = "#sales-table";
  #salesBody = "#sales-body";
  #salesSearch = "#search";
  #salesSearchButton = '[data-testid="sale-search-button"]';

  // Client header & public/protected page landmarks
  #clientHeader = ".client-navbar";
  #clientUsername = '[data-testid="header-username"]';
  #clientMyPurchases = '[data-testid="header-my-purchases"]';
  #clientLogout = '[data-testid="header-logout"]';
  #clientLogin = '[data-testid="header-login"]';
  #clientRegister = '[data-testid="header-register"]';
  #catalogGrid = "#plant-grid";
  #pageTitle = '[data-testid="page-title"]';
  #loginForm = "#login-form";
  #categoriesTable = "#categories-table";
  #purchasesTable = "#purchases-table";

  setViewport(width, height) {
    cy.viewport(width, height);
  }

  openAdminDashboard() {
    cy.intercept("GET", "/api/admin/dashboard/summary*").as("adminDashSummary");
    this.openPath("/admin/dashboard");
    cy.wait("@adminDashSummary");
    this.waitForVisible(this.#brandText);
  }

  getAdminBrandingInfo() {
    return cy.document().then((doc) => {
      const favicon = doc.querySelector('link[rel="icon"]');
      const menuLabels = [];
      doc.querySelectorAll(this.#menuLinks).forEach((el) => {
        menuLabels.push(el.textContent.trim());
      });
      const logoEl = doc.querySelector(this.#brandLogo);
      const brandEl = doc.querySelector(this.#brandText);
      return {
        brandText: brandEl ? brandEl.textContent.trim() : "",
        logoVisible: Boolean(logoEl && Cypress.$(logoEl).is(":visible")),
        faviconHref: favicon ? favicon.getAttribute("href") : "",
        pageTitle: doc.title,
        menuLabels,
      };
    });
  }

  isSidebarToggleVisible() {
    return cy.get("body").then(($body) => $body.find(this.#sidebarToggle).is(":visible"));
  }

  openCollapsedMenuAndClick(label) {
    cy.document().then((doc) => {
      const shown = new Cypress.Promise((resolve) => {
        doc.addEventListener("shown.bs.offcanvas", () => resolve(), { once: true });
      });
      this.clickElement(this.#sidebarToggle);
      return cy.wrap(shown);
    });
    this.waitForVisible(this.#sidebar);
    cy.intercept("GET", "/api/admin/plants*").as("navTargetPlants");
    cy.get(this.#menuLinks)
      .filter((_, el) => el.textContent.trim() === label)
      .first()
      .click();
    cy.wait("@navTargetPlants");
    this.waitForPath("/admin/plants");
  }

  getTopbarResponsiveState() {
    return cy.get("body").then(($body) => ({
      usernameVisible: $body.find(this.#navUsername).is(":visible"),
      logoutTextVisible: $body.find(this.#navLogoutText).is(":visible"),
      logoutButtonVisible: $body.find(this.#navLogout).is(":visible"),
    }));
  }

  openAdminSalesAndSearch(term) {
    cy.intercept("GET", "/api/admin/sales*").as("adminSalesLoad");
    this.openPath("/admin/sales");
    cy.wait("@adminSalesLoad");
    this.waitForVisible(this.#salesTable);
    cy.intercept("GET", "/api/admin/sales*").as("adminSalesSearch");
    this.typeInto(this.#salesSearch, term);
    this.clickElement(this.#salesSearchButton);
    cy.wait("@adminSalesSearch");
    this.waitForCondition(this.#salesBody, ($tbody) => {
      const text = $tbody.text().trim();
      if (text === "Loading…" || text === "Loading...") {
        throw new Error("Admin sales table is still loading");
      }
    });
  }

  getVisibleAdminSaleRows() {
    return cy.get(this.#salesBody).then(($tbody) => {
      const rows = [];
      $tbody.find("tr[data-id]").each((_, tr) => {
        const $tr = Cypress.$(tr);
        rows.push({
          id: Number($tr.attr("data-id")),
          plantName: $tr.find(".sale-plant").text().trim(),
          customer: $tr.find(".sale-customer").text().trim(),
        });
      });
      return rows;
    });
  }

  visitClientRoot() {
    cy.intercept("GET", "/api/client/public/plants*").as("clientRootCatalog");
    this.openPath("/client");
    this.waitForPath("/client/plants");
    cy.wait("@clientRootCatalog");
    this.waitForVisible(this.#catalogGrid);
  }

  openClientCatalog() {
    cy.intercept("GET", "/api/client/public/plants*").as("clientCatalogLoad");
    this.openPath("/client/plants");
    cy.wait("@clientCatalogLoad");
    this.waitForVisible(this.#clientHeader);
  }

  openClientPlantDetails(plantId) {
    cy.intercept("GET", "/api/client/public/plants/*").as("clientPlantDetailsLoad");
    this.openPath(`/client/plants/${plantId}`);
    cy.wait("@clientPlantDetailsLoad");
    this.waitForVisible(this.#clientHeader);
  }

  openClientPurchases() {
    cy.intercept("GET", "/api/client/purchases*").as("clientPurchasesLoad");
    this.openPath("/client/purchases");
    cy.wait("@clientPurchasesLoad");
    this.waitForVisible(this.#clientHeader);
  }

  visitProtectedRouteAsGuest(path, expectedRedirectPath) {
    this.openPath(path);
    this.waitForPath(expectedRedirectPath);
    this.waitForVisible(this.#loginForm);
  }

  getClientHeaderState() {
    return cy.get(this.#clientHeader).then(($header) => ({
      headerVisible: $header.is(":visible"),
      usernameText: $header.find(this.#clientUsername).text().trim(),
      hasLogin: $header.find(this.#clientLogin).length > 0,
      hasRegister: $header.find(this.#clientRegister).length > 0,
      hasMyPurchases: $header.find(this.#clientMyPurchases).length > 0,
      hasLogout: $header.find(this.#clientLogout).length > 0,
    }));
  }

  getCatalogPageState() {
    return this.getCurrentPath().then((pathname) =>
      this.getText(this.#pageTitle).then((pageTitle) =>
        cy.get("body").then(($body) => ({
          pathname,
          pageTitle,
          gridVisible: $body.find(this.#catalogGrid).is(":visible"),
        }))
      )
    );
  }

  isProtectedTablePresent(surface) {
    const selector = surface === "admin" ? this.#categoriesTable : this.#purchasesTable;
    return cy.get("body").then(($body) => $body.find(selector).length > 0);
  }
}

export const adminNavComponent = new AdminNavComponent();
