import { BasePage } from "./BasePage";

/**
 * Page Object for the Client Registration screen (/client/register).
 * Keeps all locators private, encapsulates waits, and contains zero assertions.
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
    return this.getText(this.#loginAlert);
  }

  isGuestHeaderVisible() {
    return cy.get(this.#guestLoginHeader).then(($el) => $el.is(":visible"));
  }

  getFieldError(fieldName) {
    const map = {
      fullName: this.#fullNameError,
      email: this.#emailError,
      username: this.#usernameError,
      password: this.#passwordError,
      confirmPassword: this.#confirmPasswordError,
    };
    const selector = map[fieldName];
    if (!selector) {
      throw new Error(`Unknown registration field: "${fieldName}"`);
    }
    return this.getText(selector);
  }

  getAllFieldErrors() {
    return cy.wrap(null).then(() => {
      const result = {};
      return this.getFieldError("fullName")
        .then((v) => { result.fullName = v; return this.getFieldError("email"); })
        .then((v) => { result.email = v; return this.getFieldError("username"); })
        .then((v) => { result.username = v; return this.getFieldError("password"); })
        .then((v) => { result.password = v; return this.getFieldError("confirmPassword"); })
        .then((v) => { result.confirmPassword = v; return result; });
    });
  }

  isRegisterFormPresent() {
    return cy.get("body").then(($body) => $body.find(this.#form).length > 0);
  }
}

export const clientRegisterPage = new ClientRegisterPage();
