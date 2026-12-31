import { BasePage } from "./BasePage";

/**
 * Page Object for the Admin Plants list screen (/admin/plants).
 * Keeps all locators private, encapsulates network/visibility waits, and contains zero assertions.
 */
export class AdminPlantsPage extends BasePage {
  #table = "#plants-table";
  #tbody = "#plants-body";
  #searchInput = "#search";
  #categorySelect = "#categoryId";
  #searchButton = '[data-testid="plant-search-button"]';
  #resetButton = "#reset-filters";
  #alertBox = "#page-alert";
  #listSummary = "#list-summary";
  #pagination = "#pagination";
  #emptyCell = '[data-testid="plants-empty"]';
  #confirmDialog = '[data-testid="confirm-dialog"]';
  #confirmOk = '[data-testid="confirm-ok"]';
  #confirmCancel = '[data-testid="confirm-cancel"]';
  #priceSortHeader = 'th[data-sort="price"]';
  #priceSortButton = 'th[data-sort="price"] button';
  #catalogSearchInput = "#search";
  #catalogSearchButton = '[data-testid="catalog-search-button"]';
  #catalogGrid = "#plant-grid";

  open() {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsLoad");
    cy.intercept("GET", "/api/admin/categories/sub*").as("adminSubCategoriesLoad");
    this.openPath("/admin/plants");
    cy.wait("@adminSubCategoriesLoad");
    cy.wait("@adminPlantsLoad");
    this.waitForVisible(this.#table);
  }

  reload() {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsReload");
    cy.reload();
    cy.wait("@adminPlantsReload");
    this.waitForVisible(this.#table);
  }

  searchFor(term) {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsSearch");
    this.typeInto(this.#searchInput, term);
    this.clickElement(this.#searchButton);
    cy.wait("@adminPlantsSearch");
  }

  filterByCategoryId(categoryId) {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsCategoryFilter");
    this.waitForVisible(this.#categorySelect).select(String(categoryId));
    cy.wait("@adminPlantsCategoryFilter");
  }

  resetFilters() {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsReset");
    this.clickElement(this.#resetButton);
    cy.wait("@adminPlantsReset");
  }

  clickPriceSortHeader() {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsSort");
    this.clickElement(this.#priceSortButton);
    cy.wait("@adminPlantsSort");
  }

  goToPage(pageNumber) {
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsPage");
    cy.get(this.#pagination).contains("button.page-link", String(pageNumber)).click();
    cy.wait("@adminPlantsPage");
  }

  clickDeleteForPlant(plantName) {
    this.openModalAndWait(() => {
      cy.get(this.#tbody)
        .contains("tr", plantName)
        .find(".btn-delete")
        .click();
    });
    this.waitForVisible(this.#confirmDialog);
  }

  cancelDeleteDialog() {
    this.clickElement(this.#confirmCancel);
    cy.get(this.#confirmDialog).should("not.be.visible");
  }

  confirmDeleteDialog() {
    cy.intercept("DELETE", "/api/admin/plants/*").as("deletePlantRequest");
    cy.intercept("GET", "/api/admin/plants*").as("adminPlantsAfterDelete");
    this.clickElement(this.#confirmOk);
    cy.wait("@deletePlantRequest");
    cy.wait("@adminPlantsAfterDelete");
  }

  getPriceHeaderAriaSort() {
    return cy.get(this.#priceSortHeader).invoke("attr", "aria-sort");
  }

  getVisiblePlantRows() {
    return cy.get(this.#tbody).then(($tbody) => {
      const rows = [];
      $tbody.find("tr[data-id]").each((_, tr) => {
        const $tr = Cypress.$(tr);
        rows.push({
          id: Number($tr.attr("data-id")),
          name: $tr.find(".plant-name").text().trim(),
          category: $tr.find(".category-sub").text().trim(),
          parentCategory: $tr.find(".category-main").text().trim(),
          price: $tr.find(".plant-price").text().trim(),
          quantity: $tr.find(".quantity-value").text().trim(),
          hasLowBadge: $tr.find(".badge-low").length > 0,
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
    return cy.get(this.#alertBox).invoke("text").then((t) => t.trim());
  }

  getListSummary() {
    return this.getText(this.#listSummary);
  }

  openClientCatalogAndSearch(plantName) {
    cy.intercept("GET", "/api/client/public/plants*").as("publicCatalogSearch");
    this.openPath("/client/plants");
    cy.wait("@publicCatalogSearch");
    this.typeInto(this.#catalogSearchInput, plantName);
    this.clickElement(this.#catalogSearchButton);
    cy.wait("@publicCatalogSearch");
    return cy.get(this.#catalogGrid).invoke("text").then((t) => t.trim());
  }
}

export const adminPlantsPage = new AdminPlantsPage();
