import { BasePage } from "./BasePage";

/**
 * Shared Page Object for the Admin Login screen (/admin/login).
 * Locators are private; methods perform user actions or return text/state without asserting.
 */
export class AdminLoginPage extends BasePage {
  #form = "#login-form";
  #usernameInput = "#username";
  #passwordInput = "#password";
  #submitButton = "#login-submit";
  #alertBox = "#login-alert";
  #usernameError = "#username-error";
  #passwordError = "#password-error";

  open() {
    this.openPath("/admin/login");
    this.waitForVisible(this.#form);
  }

  loginAs(username, password) {
    this.typeInto(this.#usernameInput, username);
    this.typeInto(this.#passwordInput, password);
    this.clickElement(this.#submitButton);
  }

  submitEmpty() {
    this.clickElement(this.#submitButton);
  }

  waitForDashboardRedirect() {
    this.waitForPath("/admin/dashboard");
  }

  getAlertMessage() {
    return this.getText(this.#alertBox);
  }

  getUsernameErrorDetails() {
    return this.getFieldErrorDetails(this.#usernameInput, this.#usernameError);
  }

  getPasswordErrorDetails() {
    return this.getFieldErrorDetails(this.#passwordInput, this.#passwordError);
  }
}

export const adminLoginPage = new AdminLoginPage();
