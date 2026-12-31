import { BasePage } from "./BasePage";

/**
 * Shared Page Object for the Client Login screen (/client/login).
 * Locators are private; methods perform user actions or return text without asserting.
 */
export class ClientLoginPage extends BasePage {
  #form = "#login-form";
  #usernameInput = "#username";
  #passwordInput = "#password";
  #submitButton = "#login-submit";
  #alertBox = '[data-testid="login-alert"]';
  #usernameError = "#username-error";
  #passwordError = "#password-error";
  #guestLink = "#continue-as-guest";
  #registerLink = "#register-link";

  open() {
    this.openPath("/client/login");
    this.waitForVisible(this.#form);
  }

  loginAs(username, password) {
    this.typeInto(this.#usernameInput, username);
    this.typeInto(this.#passwordInput, password);
    this.clickElement(this.#submitButton);
  }

  continueAsGuest() {
    this.clickElement(this.#guestLink);
  }

  goToRegister() {
    this.clickElement(this.#registerLink);
  }

  waitForCatalogRedirect() {
    this.waitForPath("/client/plants");
  }

  getAlertMessage() {
    return this.getText(this.#alertBox);
  }

  getUsernameError() {
    return this.getText(this.#usernameError);
  }

  getPasswordError() {
    return this.getText(this.#passwordError);
  }
}

export const clientLoginPage = new ClientLoginPage();
