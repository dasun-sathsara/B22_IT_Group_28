import { Config } from "../support/config";

/**
 * Base Page Object holding shared navigation and condition-based wait helpers.
 * All Cypress condition waits (.should) live strictly in BasePage.
 * Concrete Page Objects keep locators private, expose user-action methods,
 * and contain zero business assertions.
 */
export class BasePage {
  openPath(path) {
    cy.visit(path, { timeout: Config.timeoutMs() });
  }

  waitForVisible(selector) {
    return cy.get(selector, { timeout: Config.timeoutMs() }).should("be.visible");
  }

  waitForHidden(selector) {
    return cy.get(selector, { timeout: Config.timeoutMs() }).should("not.be.visible");
  }

  waitForPath(expectedPathSegment) {
    return cy.location("pathname", { timeout: Config.timeoutMs() }).should("include", expectedPathSegment);
  }

  waitForAttr(selector, attrName, expectedValue) {
    return cy
      .get(selector, { timeout: Config.timeoutMs() })
      .should("have.attr", attrName, expectedValue);
  }

  waitForCondition(selector, predicateFn) {
    return cy.get(selector, { timeout: Config.timeoutMs() }).should(predicateFn);
  }

  typeInto(selector, value) {
    const field = this.waitForVisible(selector).clear();
    if (value !== "" && value !== null && value !== undefined) {
      field.type(String(value), { parseSpecialCharSequences: false });
    }
    return field;
  }

  clickElement(selector) {
    return this.waitForVisible(selector).click();
  }

  getText(selector) {
    return cy.get(selector, { timeout: Config.timeoutMs() }).invoke("text").then((t) => t.trim());
  }

  getFieldErrorDetails(inputSelector, errorSelector) {
    return cy.get(inputSelector, { timeout: Config.timeoutMs() }).then(($input) =>
      cy.get(errorSelector, { timeout: Config.timeoutMs() }).then(($err) => ({
        text: $err.text().trim(),
        visible: $err.is(":visible"),
        isInvalid: $input.hasClass("is-invalid") && $input.attr("aria-invalid") === "true",
        color: $err.css("color"),
      }))
    );
  }

  getCurrentPath() {
    return cy.location("pathname");
  }

  /**
   * Runs a click action that opens a Bootstrap 5 modal and waits for its
   * `shown.bs.modal` transition-complete event (zero fixed sleeps, no mid-fade clicks).
   */
  openModalAndWait(triggerAction) {
    return cy.document().then((doc) => {
      const shown = new Cypress.Promise((resolve) => {
        doc.addEventListener("shown.bs.modal", () => resolve(), { once: true });
      });
      triggerAction();
      return cy.wrap(shown, { timeout: Config.timeoutMs() });
    });
  }
}
