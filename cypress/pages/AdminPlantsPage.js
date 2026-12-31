import { BasePage } from "./BasePage";

/**
 * Page Object for the Admin Plants list screen (/admin/plants).
 * Strictly one screen per class; private locators; delegates all waits to BasePage; zero assertions.
 */
export class AdminPlantsPage extends BasePage {
  #table = "#plants-table";
  #tbody = "#plants-body";
  #searchInput = "#search";
  #categorySelect = "#categoryId";
  #searchButton = '[data-testid="plant-search-button"]';
  #resetButton = "#reset-filters";
  #alertBox = "#page-alert";
  #alertText = "#page-alert .alert-text";
  #listSummary = "#list-summary";
  #pagination = "#pagination";
  #emptyCell = '[data-testid="plants-empty"]';
  #confirmDialog = '[data-testid="confirm-dialog"]';
  #confirmMessage = '[data-testid="confirm-message"]';
  #confirmOk = '[data-testid="confirm-ok"]';
  #confirmCancel = '[data-testid="confirm-cancel"]';
  #priceSortHeader = 'th[data-sort="price"]';
  #priceSortButton = 'th[data-sort="price"] button';

  #waitForTableSettled() {
    this.waitForCondition(this.#tbody, ($tbody) => {
      const text = $tbody.text().trim();
      if (text === "Loading…" || text === "Loading...") {
        throw new Error("Admin plants table is still loading");
      }
    });
  }

  open() {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsLoad");
    cy.intercept("GET", "/api/admin/categories/sub*").as("adminSubCategoriesLoad");
    this.openPath("/admin/plants");
    cy.wait("@adminSubCategoriesLoad");
    cy.wait("@adminPlantsLoad");
    this.waitForVisible(this.#table);
    this.#waitForTableSettled();
  }

  reload() {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsReload");
    cy.reload();
    cy.wait("@adminPlantsReload");
    this.waitForVisible(this.#table);
    this.#waitForTableSettled();
  }

  searchFor(term) {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsSearch");
    this.typeInto(this.#searchInput, term);
    this.clickElement(this.#searchButton);
    cy.wait("@adminPlantsSearch");
    this.#waitForTableSettled();
  }

  filterByCategoryId(categoryId) {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsCategoryFilter");
    this.waitForVisible(this.#categorySelect).select(String(categoryId));
    cy.wait("@adminPlantsCategoryFilter");
    this.#waitForTableSettled();
  }

  resetFilters() {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsReset");
    this.clickElement(this.#resetButton);
    cy.wait("@adminPlantsReset");
    this.#waitForTableSettled();
  }

  clickPriceSortHeader(expectedAriaSort) {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsSort");
    this.clickElement(this.#priceSortButton);
    cy.wait("@adminPlantsSort");
    if (expectedAriaSort) {
      this.waitForAttr(this.#priceSortHeader, "aria-sort", expectedAriaSort);
    }
    this.#waitForTableSettled();
  }

  goToPage(pageNumber) {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsPage");
    cy.get(this.#pagination)
      .find("button.page-link")
      .filter((_, el) => el.textContent.trim() === String(pageNumber))
      .first()
      .click();
    cy.wait("@adminPlantsPage");
    this.#waitForTableSettled();
  }

  clickDeleteForPlant(plantName) {
    this.openModalAndWait(() => {
      cy.get(this.#tbody)
        .find("tr[data-id]")
        .filter((_, tr) => Cypress.$(tr).find(".plant-name").text().trim() === plantName)
        .first()
        .find(".btn-delete")
        .click();
    });
    this.waitForVisible(this.#confirmDialog);
  }

  getConfirmDialogMessage() {
    return this.getText(this.#confirmMessage);
  }

  cancelDeleteDialog() {
    this.clickElement(this.#confirmCancel);
    this.waitForHidden(this.#confirmDialog);
  }

  confirmDeleteDialog() {
    cy.intercept("DELETE", "/api/admin/plants/*").as("deletePlantRequest");
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsAfterDelete");
    this.clickElement(this.#confirmOk);
    cy.wait("@deletePlantRequest");
    cy.wait("@adminPlantsAfterDelete");
    this.waitForHidden(this.#confirmDialog);
    this.#waitForTableSettled();
  }

  getPriceHeaderAriaSort() {
    return cy.get(this.#priceSortHeader).invoke("attr", "aria-sort");
  }

  getVisiblePlantRows() {
    return cy.get(this.#tbody).then(($tbody) => {
      const rows = [];
      $tbody.find("tr[data-id]").each((_, tr) => {
        const $tr = Cypress.$(tr);
        const $badge = $tr.find(".badge-low");
        rows.push({
          id: Number($tr.attr("data-id")),
          name: $tr.find(".plant-name").text().trim(),
          category: $tr.find(".category-sub").text().trim(),
          parentCategory: $tr.find(".category-main").text().trim(),
          price: $tr.find(".plant-price").text().trim(),
          quantity: $tr.find(".quantity-value").text().trim(),
          hasLowBadge: $badge.length > 0,
          lowBadgeText: $badge.length > 0 ? $badge.text().trim() : "",
          lowBadgeIsYellow: $badge.hasClass("text-bg-warning"),
          hasEdit: $tr.find(".btn-edit").length > 0,
          hasDelete: $tr.find(".btn-delete").length > 0,
        });
      });
      return rows;
    });
  }

  getEmptyMessage() {
    return this.getText(this.#emptyCell);
  }

  getAlertText() {
    return cy.get(this.#alertBox).then(($box) => {
      const $txt = $box.find(".alert-text");
      return $txt.length > 0 ? $txt.text().trim() : $box.text().trim();
    });
  }

  getListSummary() {
    return this.getText(this.#listSummary);
  }
}

export const adminPlantsPage = new AdminPlantsPage();
