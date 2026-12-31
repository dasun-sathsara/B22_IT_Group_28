/**
 * Centralized configuration reader.
 * Reads baseUrl, timeouts, and account credentials from Cypress config / cypress.env.json / CYPRESS_* env vars.
 * Never hardcode URLs or passwords in tests, step definitions, Page Objects, or API clients.
 */
export class Config {
  static baseUrl() {
    const url = Cypress.config("baseUrl");
    if (!url) {
      throw new Error("baseUrl is not configured in cypress.config.cjs or CYPRESS_BASE_URL.");
    }
    return url;
  }

  static timeoutMs() {
    return Number(Cypress.env("timeoutMs") || Cypress.config("defaultCommandTimeout") || 10000);
  }

  static adminCredentials() {
    const username = Cypress.env("adminUsername");
    const password = Cypress.env("adminPassword");
    if (!username || !password || username.startsWith("REPLACE_")) {
      throw new Error(
        "Missing Admin credentials. Copy cypress.env.example.json to cypress.env.json and set adminUsername/adminPassword (or pass CYPRESS_adminUsername / CYPRESS_adminPassword)."
      );
    }
    return { username, password };
  }

  static clientCredentials() {
    const username = Cypress.env("clientUsername");
    const password = Cypress.env("clientPassword");
    if (!username || !password || username.startsWith("REPLACE_")) {
      throw new Error(
        "Missing Client credentials. Copy cypress.env.example.json to cypress.env.json and set clientUsername/clientPassword (or pass CYPRESS_clientUsername / CYPRESS_clientPassword)."
      );
    }
    return { username, password };
  }
}
