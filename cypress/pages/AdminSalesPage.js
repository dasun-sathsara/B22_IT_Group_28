import { BasePage } from "./BasePage";

const SALES_PATH = "/admin/sales";
const SALES_REQUEST = "/api/admin/sales";

export class AdminSalesPage extends BasePage {
  #body = "#sales-body";
  #rows = "#sales-body tr[data-id]";
  #search = "#search";
  #soldFrom = "#soldFrom";
  #submitSearch = '[data-testid="sale-search-button"]';
  #empty = '[data-testid="sales-empty"]';
  #alert = "#page-alert .alert";
  #dialog = "#confirm-dialog";
  #confirm = '[data-testid="confirm-ok"]';
  #cancel = '[data-testid="confirm-cancel"]';
  #prompt = '[data-testid="confirm-message"]';

  open() {
    cy.intercept("GET", `${SALES_REQUEST}*`).as("salesOpen");
    this.openPath(SALES_PATH);
    return this.#waitForSales("@salesOpen");
  }

  waitForReturn() {
    this.waitForPath(SALES_PATH);
    return this.#waitForRows();
  }

  reload() {
    cy.intercept("GET", `${SALES_REQUEST}*`).as("salesReload");
    cy.reload();
    return this.#waitForSales("@salesReload");
  }

  searchFor(term) {
    cy.intercept("GET", `${SALES_REQUEST}*`).as("salesSearch");
    this.typeInto(this.#search, term);
    this.clickElement(this.#submitSearch);
    return this.#waitForSales("@salesSearch");
  }

  filterFrom(date) {
    cy.intercept("GET", `${SALES_REQUEST}*`).as("salesDateFilter");
    this.typeInto(this.#soldFrom, date);
    this.clickElement(this.#submitSearch);
    return this.#waitForSales("@salesDateFilter").then(({ response }) => response.statusCode);
  }

  #waitForSales(alias) {
    return cy.wait(alias).then((request) => this.#waitForRows().then(() => request));
  }

  #waitForRows() {
    return this.waitForCondition(this.#body, ($body) => {
      if (!$body.children().length || /^Loading/i.test($body.text().trim())) {
        throw new Error("Sales table is loading");
      }
    });
  }

  rows() {
    return cy.get(this.#body).then(($body) => $body.find("tr[data-id]").toArray().map((row) => ({
      id: Number(row.dataset.id),
      plant: row.cells[0].textContent.trim(),
      quantity: Number(row.cells[1].textContent.trim()),
      total: row.cells[2].textContent.trim(),
      date: row.cells[3].textContent.trim(),
      timestamp: row.cells[3].title,
      customer: row.cells[4].textContent.trim(),
    })));
  }

  askToDelete(id) {
    return this.openModalAndWait(() => this.clickElement(`${this.#rows}[data-id="${id}"] button`));
  }

  deletionPrompt() {
    return this.getText(this.#prompt);
  }

  cancelDeletion() {
    this.clickElement(this.#cancel);
    return this.waitForHidden(this.#dialog);
  }

  confirmDeletion() {
    cy.intercept("DELETE", `${SALES_REQUEST}/*`).as("salesDelete");
    cy.intercept("GET", `${SALES_REQUEST}*`).as("salesAfterDelete");
    this.clickElement(this.#confirm);
    cy.wait("@salesDelete");
    this.waitForHidden(this.#dialog);
    return this.#waitForSales("@salesAfterDelete");
  }

  emptyMessage() {
    return this.getText(this.#empty);
  }

  alert() {
    return this.getText(this.#alert);
  }
}

export class AdminSellPlantPage extends BasePage {
  #form = "#sell-form";
  #plant = "#plantId";
  #quantity = "#quantity";
  #quantityError = "#quantity-error";
  #submit = "#sell-button";
  #cancel = '[data-testid="sell-cancel"]';

  open() {
    this.openPath(`${SALES_PATH}/new`);
    return this.waitForVisible(this.#form);
  }

  options() {
    return this.waitForVisible(this.#plant).then(($select) =>
      Array.from($select[0].options).filter((option) => option.value).map((option) => option.text)
    );
  }

  prepare(plantId, quantity) {
    this.waitForVisible(this.#plant).select(String(plantId));
    return this.typeInto(this.#quantity, quantity);
  }

  submitInvalid() {
    return this.clickElement(this.#submit);
  }

  completeSale() {
    cy.intercept("POST", SALES_REQUEST).as("submitSale");
    this.clickElement(this.#submit);
    return cy.wait("@submitSale").then(({ response }) => response);
  }

  cancel() {
    return this.clickElement(this.#cancel);
  }

  quantityError() {
    this.waitForVisible(this.#quantityError);
    return this.getFieldErrorDetails(this.#quantity, this.#quantityError);
  }
}

export const adminSalesPage = new AdminSalesPage();
export const adminSellPlantPage = new AdminSellPlantPage();
