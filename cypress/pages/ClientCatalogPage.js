import { BasePage } from "./BasePage";

export class ClientCatalogPage extends BasePage {
  #plantGrid = "#plant-grid";
  #searchInput = "#search";
  #categorySelect = "#categoryId";
  #searchButton = '[data-testid="catalog-search-button"]';
  #emptyState = '[data-testid="catalog-empty"]';
  #pagination = "#pagination";
  #plantDetailsCard = '[data-testid="plant-details"]';
  #plantDetailsName = '[data-testid="plant-name"]';

  #waitForGridLoaded() {
    this.waitForCondition(this.#plantGrid, ($grid) => {
      const text = $grid.text().trim();
      if (text === "Loading…" || text === "Loading...") {
        throw new Error("Catalog grid still loading");
      }
    });
  }

  open() {
    cy.intercept("GET", "/api/client/public/categories*").as("catalogCategories");
    cy.intercept("GET", "/api/client/public/plants*").as("catalogPlants");
    this.openPath("/client/plants");
    cy.wait("@catalogCategories");
    cy.wait("@catalogPlants");
    this.waitForVisible(this.#plantGrid);
    this.#waitForGridLoaded();
  }

  searchFor(term) {
    cy.intercept("GET", "/api/client/public/plants*").as("catalogSearch");
    this.typeInto(this.#searchInput, term);
    this.clickElement(this.#searchButton);
    cy.wait("@catalogSearch");
    this.#waitForGridLoaded();
  }

  filterByCategoryId(categoryId) {
    cy.intercept("GET", "/api/client/public/plants*").as("catalogFilter");
    this.waitForVisible(this.#categorySelect).select(String(categoryId));
    cy.wait("@catalogFilter");
    this.#waitForGridLoaded();
  }

  goToPage(pageNumber) {
    cy.intercept("GET", "/api/client/public/plants*").as("catalogPage");
    cy.get(this.#pagination)
      .find("button.page-link")
      .filter((_, el) => el.textContent.trim() === String(pageNumber))
      .first()
      .click();
    cy.wait("@catalogPage");
    this.#waitForGridLoaded();
  }

  clickPlantByName(plantName) {
    cy.get(this.#plantGrid)
      .find(".plant-card")
      .filter((_, card) => Cypress.$(card).find(".plant-name").text().trim() === plantName)
      .first()
      .find(".plant-name")
      .click();
    this.waitForPath("/client/plants/");
    this.waitForVisible(this.#plantDetailsCard);
  }

  getOpenedPlantDetails() {
    return this.getCurrentPath().then((pathname) =>
      this.getText(this.#plantDetailsName).then((name) => ({ pathname, name }))
    );
  }

  getVisiblePlantCards() {
    return cy.get(this.#plantGrid).then(($grid) => {
      const cards = [];
      $grid.find(".plant-card").each((_, el) => {
        const $card = Cypress.$(el);
        const $badge = $card.find(".stock-badge");
        const $buy = $card.find(".btn-buy");
        cards.push({
          name: $card.find(".plant-name").text().trim(),
          price: $card.find(".plant-price").text().trim(),
          stockLabel: $badge.text().trim(),
          badgeIsRed: $badge.hasClass("text-bg-danger"),
          badgeIsOrange: $badge.hasClass("badge-orange"),
          badgeIsGreen: $badge.hasClass("text-bg-success"),
          buyDisabled: $buy.is(":disabled"),
          cardText: $card.text().trim(),
        });
      });
      return cards;
    });
  }

  getCategoryFilterGroups() {
    return cy.get(this.#categorySelect).then(($select) =>
      Array.from($select[0].querySelectorAll("optgroup"), (group) => ({
        label: group.getAttribute("label"),
        options: Array.from(group.querySelectorAll("option"), (opt) => ({
          value: opt.value,
          text: opt.textContent.trim(),
        })),
      }))
    );
  }

  getEmptyMessage() {
    return this.getText(this.#emptyState);
  }
}

export const clientCatalogPage = new ClientCatalogPage();
