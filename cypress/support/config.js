/**
 * Centralized configuration reader (Cypress 16+ compatible).
 * Uses Cypress.config() for non-sensitive settings and cy.env() for sensitive credentials
 * stored in local gitignored cypress.env.json or CYPRESS_* environment variables.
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
    return Number(Cypress.config("defaultCommandTimeout") || 10000);
  }

  static adminCredentials() {
    return cy.env(["adminUsername", "adminPassword"]).then(({ adminUsername, adminPassword }) => {
      if (!adminUsername || !adminPassword || String(adminUsername).startsWith("REPLACE_")) {
        throw new Error(
          "Missing Admin credentials. Copy cypress.env.example.json to cypress.env.json and set adminUsername/adminPassword."
        );
      }
      return { username: adminUsername, password: adminPassword };
    });
  }

  static clientCredentials() {
    return cy.env(["clientUsername", "clientPassword"]).then(({ clientUsername, clientPassword }) => {
      if (!clientUsername || !clientPassword || String(clientUsername).startsWith("REPLACE_")) {
        throw new Error(
          "Missing Client credentials. Copy cypress.env.example.json to cypress.env.json and set clientUsername/clientPassword."
        );
      }
      return { username: clientUsername, password: clientPassword };
    });
  }
}
