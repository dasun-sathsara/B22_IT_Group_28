import { BasePage } from "./BasePage";

/**
 * Page Object for the Client Registration screen (/client/register).
 * Keeps all locators private, delegates waits to BasePage, and contains zero assertions.
 */
export class ClientRegisterPage extends BasePage {
  #form = "#register-form";
  #fullNameInput = "#fullName";
  #emailInput = "#email";
  #usernameInput = "#username";
  #passwordInput = "#password";
  #confirmPasswordInput = "#confirmPassword";
  #submitButton = "#register-submit";
  #fullNameError = "#fullName-error";
  #emailError = "#email-error";
  #usernameError = "#username-error";
  #passwordError = "#password-error";
  #confirmPasswordError = "#confirmPassword-error";
  #loginAlert = '[data-testid="login-alert"]';
  #guestLoginHeader = '[data-testid="header-login"]';
  #catalogGrid = "#plant-grid";

  open() {
    this.openPath("/client/register");
    this.waitForVisible(this.#form);
  }

  visitDirectly() {
    this.openPath("/client/register");
  }

  fillForm({ fullName, email, username, password, confirmPassword }) {
    this.typeInto(this.#fullNameInput, fullName ?? "");
    this.typeInto(this.#emailInput, email ?? "");
    this.typeInto(this.#usernameInput, username ?? "");
    this.typeInto(this.#passwordInput, password ?? "");
    this.typeInto(this.#confirmPasswordInput, confirmPassword ?? "");
  }

  submit() {
    this.clickElement(this.#submitButton);
  }

  waitForLoginRedirect() {
    this.waitForPath("/client/login");
    this.waitForVisible(this.#loginAlert);
  }

  waitForCatalogRedirect() {
    this.waitForPath("/client/plants");
    this.waitForVisible(this.#catalogGrid);
  }

  getLoginFlashMessage() {
    return cy.get(this.#loginAlert).then(($box) => {
      const $txt = $box.find(".alert-text");
      return $txt.length > 0 ? $txt.text().trim() : $box.text().trim();
    });
  }

  isGuestHeaderVisible() {
    return cy.get(this.#guestLoginHeader).then(($el) => $el.is(":visible"));
  }

  getFieldErrorDetails(fieldName) {
    const map = {
      fullName: [this.#fullNameInput, this.#fullNameError],
      email: [this.#emailInput, this.#emailError],
      username: [this.#usernameInput, this.#usernameError],
      password: [this.#passwordInput, this.#passwordError],
      confirmPassword: [this.#confirmPasswordInput, this.#confirmPasswordError],
    };
    const pair = map[fieldName];
    if (!pair) {
      throw new Error(`Unknown registration field: "${fieldName}"`);
    }
    return this.getFieldErrorDetailsPair(pair[0], pair[1]);
  }

  getFieldErrorDetailsPair(inputSelector, errorSelector) {
    return super.getFieldErrorDetails(inputSelector, errorSelector);
  }

  getAllFieldErrorDetails() {
    const fields = ["fullName", "email", "username", "password", "confirmPassword"];
    const result = {};
    let chain = cy.wrap(null);
    fields.forEach((f) => {
      chain = chain.then(() =>
        this.getFieldErrorDetails(f).then((details) => {
          result[f] = details;
        })
      );
    });
    return chain.then(() => result);
  }

  isRegisterFormPresent() {
    return cy.get("body").then(($body) => $body.find(this.#form).length > 0);
  }
}

export const clientRegisterPage = new ClientRegisterPage();
