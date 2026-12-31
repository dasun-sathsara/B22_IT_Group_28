import { BasePage } from "./BasePage";

/**
 * Page Object for the Admin Add / Edit Plant form (/admin/plants/add and /admin/plants/edit/{id}).
 * Locators are private, waits go through BasePage, and nothing here asserts.
 */
export class AdminPlantFormPage extends BasePage {
  #nameInput = "#name";
  #categorySelect = "#categoryId";
  #priceInput = "#price";
  #quantityInput = "#quantity";
  #saveButton = "#save-button";
  #cancelButton = '[data-testid="plant-cancel"]';
  #notFoundText = '[data-testid="plant-not-found"]';
  #backToPlantsLink = '[data-testid="back-to-plants"]';
  #fieldErrors = {
    name: "#name-error",
    category: "#categoryId-error",
    price: "#price-error",
    quantity: "#quantity-error",
  };
  #fieldInputs = {
    name: this.#nameInput,
    category: this.#categorySelect,
    price: this.#priceInput,
    quantity: this.#quantityInput,
  };

  #waitForCategories() {
    this.waitForCondition(this.#categorySelect, ($select) => {
      if ($select.find("option").length < 2) {
        throw new Error("Category list has not loaded yet");
      }
    });
  }

  #waitForExactPath(path) {
    this.waitForCondition("body", ($body) => {
      const current = $body[0].ownerDocument.location.pathname;
      if (current !== path) {
        throw new Error(`Still on ${current}, waiting for ${path}`);
      }
    });
  }

  openAdd() {
    this.openPath("/admin/plants/add");
    this.waitForVisible(this.#nameInput);
    this.#waitForCategories();
  }

  openEdit(plantId) {
    this.openPath(`/admin/plants/edit/${plantId}`);
    this.waitForVisible(this.#nameInput);
    this.#waitForCategories();
    this.waitForCondition(this.#priceInput, ($price) => {
      if (!$price.val()) {
        throw new Error("Plant data has not loaded into the form yet");
      }
    });
  }

  openEditExpectingNotFound(plantId) {
    this.openPath(`/admin/plants/edit/${plantId}`);
    this.waitForVisible(this.#notFoundText);
  }

  fillForm({ name, category, price, quantity }) {
    this.typeInto(this.#nameInput, name);
    this.waitForVisible(this.#categorySelect).select(category);
    this.typeInto(this.#priceInput, price);
    this.typeInto(this.#quantityInput, quantity);
  }

  setPrice(price) {
    this.typeInto(this.#priceInput, price);
  }

  save() {
    this.clickElement(this.#saveButton);
  }

  cancel() {
    this.clickElement(this.#cancelButton);
  }

  /** Waits until Save either shows a field error or takes the Admin off the Add Plant form. */
  waitForSubmitOutcome() {
    this.waitForCondition("body", ($body) => {
      const leftForm = $body[0].ownerDocument.location.pathname !== "/admin/plants/add";
      const errorShown = Object.values(this.#fieldErrors).some(
        (selector) => $body.find(selector).filter(":visible").text().trim() !== ""
      );
      if (!leftForm && !errorShown) {
        throw new Error("The form has not reacted to Save yet");
      }
    });
  }

  waitForPlantsListRedirect() {
    this.#waitForExactPath("/admin/plants");
  }

  getFieldErrorDetails(field) {
    return super.getFieldErrorDetails(this.#fieldInputs[field], this.#fieldErrors[field]);
  }

  getPriceValue() {
    return cy.get(this.#priceInput).invoke("val");
  }

  getCategoryOptions() {
    return cy.get(`${this.#categorySelect} option`).then(($options) =>
      [...$options].map((o) => ({ value: o.value, text: o.textContent.trim() }))
    );
  }

  getNotFoundDetails() {
    return cy.get(this.#notFoundText).then(($text) =>
      cy.get(this.#backToPlantsLink).then(($link) => ({
        message: $text.text().trim(),
        buttonText: $link.text().trim(),
        buttonHref: $link.attr("href"),
        formVisible: Cypress.$(this.#nameInput).is(":visible"),
      }))
    );
  }
}

export const adminPlantFormPage = new AdminPlantFormPage();
