import { BasePage } from "./BasePage";

/**
 * Page Object for the Client Buy Plant screen (/client/plants/{id}/buy).
 * Locators are private, waits go through BasePage, and nothing here asserts.
 */
export class ClientBuyPlantPage extends BasePage {
  #card = "#buy-card";
  #plantName = "#plant-name";
  #unitPrice = "#unit-price";
  #availableStock = "#available-stock";
  #quantityInput = "#quantity";
  #quantityError = "#quantity-error";
  #totalPrice = "#total-price";
  #confirmButton = "#confirm-purchase";
  #cancelButton = "#cancel-purchase";
  #outOfStock = "#out-of-stock";
  #pageAlert = "#page-alert";
  #notFoundPanel = "#plant-not-found";
  #notFoundMessage = '[data-testid="not-found-message"]';
  #backToCatalog = '[data-testid="back-to-catalog"]';
  #releaseHeldRequest = null;

  open(plantId) {
    this.openPath(`/client/plants/${plantId}/buy`);
    this.waitForVisible(this.#plantName);
  }

  openExpectingNotFound(plantId) {
    this.openPath(`/client/plants/${plantId}/buy`);
    this.waitForVisible(this.#notFoundMessage);
  }

  reload() {
    cy.reload();
    this.waitForVisible(this.#plantName);
  }

  setQuantity(value) {
    this.typeInto(this.#quantityInput, value);
  }

  confirmPurchase() {
    this.clickElement(this.#confirmButton);
  }

  cancelPurchase() {
    this.clickElement(this.#cancelButton);
  }

  waitForPlantDetailsRedirect(plantId) {
    this.waitForCondition("body", ($body) => {
      const current = $body[0].ownerDocument.location.pathname;
      if (current !== `/client/plants/${plantId}`) {
        throw new Error(`Still on ${current}, waiting for the plant details page`);
      }
    });
  }

  getPlantName() {
    return this.getText(this.#plantName);
  }

  getUnitPrice() {
    return this.getText(this.#unitPrice);
  }

  getAvailableStock() {
    return this.getText(this.#availableStock);
  }

  getQuantityValue() {
    return cy.get(this.#quantityInput).invoke("val");
  }

  getTotalPrice() {
    return this.getText(this.#totalPrice);
  }

  getQuantityErrorDetails() {
    return this.getFieldErrorDetails(this.#quantityInput, this.#quantityError);
  }

  isConfirmDisabled() {
    return cy.get(this.#confirmButton).then(($button) => $button.is(":disabled"));
  }

  getOutOfStockDetails() {
    return this.waitForVisible(this.#outOfStock).then(($banner) => ({
      text: $banner.text().trim(),
      isYellowAlert: $banner.hasClass("alert-warning"),
      insideCard: $banner.closest(this.#card).length > 0,
    }));
  }

  /** Waits until the page shows at least one message, then returns the text of every visible one. */
  getVisibleMessages() {
    const sources = [this.#quantityError, this.#pageAlert, this.#outOfStock];
    this.waitForCondition("body", ($body) => {
      const shown = sources.filter((selector) => $body.find(selector).filter(":visible").text().trim() !== "");
      if (shown.length === 0) {
        throw new Error("No message is shown on the Buy page yet");
      }
    });
    return cy.get("body").then(($body) =>
      sources.map((selector) => $body.find(selector).filter(":visible").text().trim()).filter((text) => text !== "")
    );
  }

  getPageAlertText() {
    return this.getText(this.#pageAlert);
  }

  getNotFoundDetails() {
    return cy.get(this.#notFoundMessage).then(($message) =>
      cy.get(this.#backToCatalog).then(($link) => ({
        message: $message.text().trim(),
        panelText: Cypress.$(this.#notFoundPanel).text(),
        buttonText: $link.text().trim(),
        buttonHref: $link.attr("href"),
      }))
    );
  }

  /**
   * BUY-UI-06 workaround: Cypress controls one browser tab, so two Clients cannot click at once.
   * The signed-in Client presses Confirm on this page and, in the same JavaScript tick,
   * the second Client's purchase request is sent from the same browser.
   */
  confirmWhileOtherClientBuys(otherRequest) {
    this.waitForCondition(this.#confirmButton, ($button) => {
      if ($button.is(":disabled")) {
        throw new Error("Confirm Purchase is still disabled");
      }
    });
    return cy.window().then((win) => {
      const sendOtherPurchase = () =>
        win
          .fetch(otherRequest.url, { method: "POST", headers: otherRequest.headers, body: otherRequest.body })
          .then((response) => response.json().then((body) => ({ status: response.status, body })));
      win.document.querySelector(this.#confirmButton).click();
      return sendOtherPurchase();
    });
  }

  /** GAP-UI-23: clicks Confirm Purchase but keeps the purchase request from reaching the server. */
  confirmPurchaseHoldingRequest() {
    const gate = new Promise((resolve) => {
      this.#releaseHeldRequest = resolve;
    });
    cy.intercept("POST", "/api/client/purchases", () => gate).as("heldPurchase");
    this.clickElement(this.#confirmButton);
  }

  releaseHeldPurchase() {
    this.#releaseHeldRequest();
    cy.wait("@heldPurchase");
  }

  /** Waits for the page that pressed Confirm to react, then tells whether it reached My Purchases. */
  waitForPurchaseOutcome() {
    this.waitForCondition("body", ($body) => {
      const doc = $body[0].ownerDocument;
      const reachedPurchases = doc.location.pathname === "/client/purchases";
      const outOfStockShown = $body.find(this.#outOfStock).filter(":visible").length > 0;
      if (!reachedPurchases && !outOfStockShown) {
        throw new Error("The Buy page has not reacted to Confirm Purchase yet");
      }
    });
    return cy.location("pathname").then((pathname) => pathname === "/client/purchases");
  }
}

export const clientBuyPlantPage = new ClientBuyPlantPage();
