import { BasePage } from "./BasePage";

export class ClientPurchasesPage extends BasePage {
  #body = "#purchases-body";
  #table = "#purchases-table";
  #empty = '[data-testid="purchases-empty"]';
  #pagination = "#pagination";
  #quantity = 'th[data-sort="quantity"]';
  #total = 'th[data-sort="totalPrice"]';
  #request = "/api/client/purchases*";

  open() {
    cy.intercept("GET", this.#request).as("purchaseHistory");
    this.openPath("/client/purchases");
    return this.#waitForTable("@purchaseHistory");
  }

  reload() {
    cy.intercept("GET", this.#request).as("purchasesReload");
    cy.reload();
    return this.#waitForTable("@purchasesReload");
  }

  #waitForTable(alias) {
    cy.wait(alias);
    return this.waitForCondition(this.#body, ($body) => {
      if (!$body.children().length || /^Loading/i.test($body.text().trim())) {
        throw new Error("My Purchases table is loading");
      }
    });
  }

  goTo(page) {
    cy.intercept("GET", this.#request).as("purchasesPage");
    this.waitForVisible(this.#pagination).contains("button", new RegExp(`^${page}$`)).click();
    return this.#waitForTable("@purchasesPage");
  }

  sortByQuantity() {
    return this.#sort(this.#quantity);
  }

  sortByTotal() {
    return this.#sort(this.#total);
  }

  #sort(header) {
    cy.intercept("GET", this.#request).as("purchasesSort");
    this.clickElement(`${header} button`);
    return this.#waitForTable("@purchasesSort");
  }

  quantityOrder() {
    return this.waitForVisible(this.#quantity).invoke("attr", "aria-sort");
  }

  headers() {
    return this.waitForVisible(this.#table).then(($table) =>
      $table.find("thead th").toArray().map((header) => ({
        title: header.textContent.trim(), sortable: Boolean(header.querySelector("button")),
      }))
    );
  }

  rows() {
    return cy.get(this.#body).then(($body) => $body.find("tr[data-id]").toArray().map((row) => ({
      id: Number(row.dataset.id),
      plant: row.cells[0].textContent.trim(),
      quantity: Number(row.cells[1].textContent.trim()),
      unitPrice: row.cells[2].textContent.trim(),
      total: row.cells[3].textContent.trim(),
      date: row.cells[4].textContent.trim(),
      timestamp: row.cells[4].title,
      actions: Array.from(row.querySelectorAll("button, a")).map((element) => element.textContent.trim()),
    })));
  }

  openPlant(purchaseId, plantId) {
    this.clickElement(`${this.#body} tr[data-id="${purchaseId}"] .plant-link`);
    return this.waitForPath(`/client/plants/${plantId}`);
  }

  browsePlants() {
    this.clickElement('[data-testid="browse-plants"]');
    return this.waitForPath("/client/plants");
  }

  narrowTable() {
    cy.viewport(360, 740);
    return this.waitForVisible(this.#table).closest(".table-responsive").then(($wrapper) => ({
      scrolls: $wrapper[0].scrollWidth > $wrapper[0].clientWidth,
      overflow: $wrapper.css("overflow-x"),
    }));
  }

  emptyMessage() {
    return this.getText(this.#empty);
  }
}

export class SalesGuestCatalogPage extends BasePage {
  #grid = "#plant-grid";
  #search = "#search";
  #submit = '[data-testid="catalog-search-button"]';

  open() {
    cy.intercept("GET", "/api/client/public/plants?*").as("salesCatalogOpen");
    this.openPath("/client/plants");
    return cy.wait("@salesCatalogOpen");
  }

  findPlant(plant) {
    cy.intercept("GET", "/api/client/public/plants?*").as("salesCatalogSearch");
    this.typeInto(this.#search, plant);
    this.clickElement(this.#submit);
    cy.wait("@salesCatalogSearch");
    return this.waitForVisible(this.#grid).contains(".plant-name", plant).closest(".plant-card")
      .find(".stock-badge").then(($badge) => ({
        text: $badge.text().trim(), warning: $badge.hasClass("badge-orange"),
      }));
  }
}

export const clientPurchasesPage = new ClientPurchasesPage();
export const salesGuestCatalogPage = new SalesGuestCatalogPage();
