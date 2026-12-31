import { Config } from "../support/config";

/**
 * Base Page Object holding shared navigation and condition-based wait helpers.
 * Concrete Page Objects must keep locators private, expose user-action methods,
 * use these wait helpers instead of fixed sleeps, and never contain assertions.
 */
export class BasePage {
  openPath(path) {
    cy.visit(path, { timeout: Config.timeoutMs() });
  }

  waitForVisible(selector) {
    return cy.get(selector, { timeout: Config.timeoutMs() }).should("be.visible");
  }

  waitForPath(expectedPathSegment) {
    return cy.location("pathname", { timeout: Config.timeoutMs() }).should("include", expectedPathSegment);
  }

  typeInto(selector, value) {
    const field = this.waitForVisible(selector).clear();
    if (value !== "" && value !== null && value !== undefined) {
      field.type(String(value));
    }
    return field;
  }

  clickElement(selector) {
    return this.waitForVisible(selector).click();
  }

  getText(selector) {
    return cy.get(selector, { timeout: Config.timeoutMs() }).invoke("text").then((t) => t.trim());
  }

  getCurrentPath() {
    return cy.location("pathname");
  }
}
