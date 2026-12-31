import { BasePage } from "./BasePage";

/**
 * Page Object for the Admin User Management screen (/admin/users).
 * Strictly one screen per class; private locators; delegates all waits to BasePage; zero assertions.
 */
export class AdminUsersPage extends BasePage {
  #table = "#users-table";
  #tbody = "#users-body";
  #headers = "#users-table thead th";
  #searchInput = "#search";
  #statusSelect = "#status";
  #searchButton = '[data-testid="user-search-button"]';
  #resetButton = "#reset-filters";
  #alertBox = "#page-alert";
  #listSummary = "#list-summary";
  #pagination = "#pagination";
  #emptyCell = '[data-testid="users-empty"]';
  #usernameSortHeader = 'th[data-sort="username"]';
  #usernameSortButton = 'th[data-sort="username"] button';
  #confirmDialog = '[data-testid="confirm-dialog"]';
  #confirmMessage = '[data-testid="confirm-message"]';
  #confirmOk = '[data-testid="confirm-ok"]';
  #confirmCancel = '[data-testid="confirm-cancel"]';

  #waitForTableSettled() {
    this.waitForCondition(this.#tbody, ($tbody) => {
      const text = $tbody.text().trim();
      if (text === "Loading…" || text === "Loading...") {
        throw new Error("Admin users table is still loading");
      }
    });
  }

  open() {
    cy.intercept("GET", "/api/admin/users*").as("adminUsersLoad");
    this.openPath("/admin/users");
    cy.wait("@adminUsersLoad");
    this.waitForVisible(this.#table);
    this.#waitForTableSettled();
  }

  reload() {
    cy.intercept("GET", "/api/admin/users*").as("adminUsersReload");
    cy.reload();
    cy.wait("@adminUsersReload");
    this.waitForVisible(this.#table);
    this.#waitForTableSettled();
  }

  searchFor(term) {
    cy.intercept("GET", "/api/admin/users*").as("adminUsersSearch");
    this.typeInto(this.#searchInput, term);
    this.clickElement(this.#searchButton);
    cy.wait("@adminUsersSearch");
    this.#waitForTableSettled();
  }

  filterByStatus(statusValue) {
    cy.intercept("GET", "/api/admin/users*").as("adminUsersStatusFilter");
    this.waitForVisible(this.#statusSelect).select(statusValue);
    cy.wait("@adminUsersStatusFilter");
    this.#waitForTableSettled();
  }

  resetFilters() {
    cy.intercept("GET", "/api/admin/users*").as("adminUsersReset");
    this.clickElement(this.#resetButton);
    cy.wait("@adminUsersReset");
    this.#waitForTableSettled();
  }

  clickUsernameSortHeader(expectedAriaSort) {
    cy.intercept("GET", "/api/admin/users*").as("adminUsersSort");
    this.clickElement(this.#usernameSortButton);
    cy.wait("@adminUsersSort");
    if (expectedAriaSort) {
      this.waitForAttr(this.#usernameSortHeader, "aria-sort", expectedAriaSort);
    }
    this.#waitForTableSettled();
  }

  goToPage(pageNumber) {
    cy.intercept("GET", "/api/admin/users*").as("adminUsersPage");
    cy.get(this.#pagination)
      .find("button.page-link")
      .filter((_, el) => el.textContent.trim() === String(pageNumber))
      .first()
      .click();
    cy.wait("@adminUsersPage");
    this.#waitForTableSettled();
  }

  clickDeactivateForUser(username) {
    this.openModalAndWait(() => {
      cy.get(this.#tbody)
        .find("tr[data-id]")
        .filter((_, tr) => Cypress.$(tr).find(".user-username").text().trim() === username)
        .first()
        .find(".btn-deactivate")
        .click();
    });
    this.waitForVisible(this.#confirmDialog);
  }

  getConfirmDialogMessage() {
    return this.getText(this.#confirmMessage);
  }

  cancelDeactivateDialog() {
    let pendingDeactivate = null;
    cy.intercept("PATCH", "/api/admin/users/*/deactivate", (req) => {
      pendingDeactivate = new Promise((resolve) => {
        req.continue(() => resolve());
      });
    });
    return cy
      .document()
      .then((doc) => {
        const hidden = new Cypress.Promise((resolve) => {
          doc.addEventListener("hidden.bs.modal", () => resolve(), { once: true });
        });
        this.clickElement(this.#confirmCancel);
        return cy.wrap(hidden);
      })
      .then(() => {
        this.waitForHidden(this.#confirmDialog);
      })
      .then(() =>
        cy.window().then(
          (win) =>
            new Cypress.Promise((resolve) => {
              win.requestAnimationFrame(() => win.requestAnimationFrame(resolve));
            })
        )
      )
      .then(() => (pendingDeactivate ? cy.wrap(pendingDeactivate) : null));
  }

  confirmDeactivateDialog() {
    cy.intercept("PATCH", "/api/admin/users/*/deactivate").as("deactivateUserReq");
    cy.intercept("GET", "/api/admin/users*").as("usersAfterDeactivate");
    this.clickElement(this.#confirmOk);
    cy.wait("@deactivateUserReq");
    cy.wait("@usersAfterDeactivate");
    this.waitForHidden(this.#confirmDialog);
    this.#waitForTableSettled();
  }

  clickActivateForUser(username) {
    cy.intercept("PATCH", "/api/admin/users/*/activate").as("activateUserReq");
    cy.intercept("GET", "/api/admin/users*").as("usersAfterActivate");
    cy.get(this.#tbody)
      .find("tr[data-id]")
      .filter((_, tr) => Cypress.$(tr).find(".user-username").text().trim() === username)
      .first()
      .find(".btn-activate")
      .click();
    cy.wait("@activateUserReq");
    cy.wait("@usersAfterActivate");
    this.#waitForTableSettled();
  }

  isConfirmDialogVisible() {
    return cy.get("body").then(($b) => $b.find(this.#confirmDialog).is(":visible"));
  }

  getColumnHeaders() {
    return cy.get(this.#headers).then(($ths) => {
      const labels = [];
      $ths.each((_, th) => {
        const $th = Cypress.$(th);
        const $sortLabel = $th.find(".sort-label");
        labels.push($sortLabel.length > 0 ? $sortLabel.text().trim() : $th.text().trim());
      });
      return labels;
    });
  }

  getUsernameSortState() {
    return cy.get(this.#usernameSortHeader).then(($th) => ({
      ariaSort: $th.attr("aria-sort"),
      hasAscIcon: $th.find(".sort-icon.bi-arrow-up").length > 0,
    }));
  }

  getVisibleUserRows() {
    return cy.get(this.#tbody).then(($tbody) => {
      const rows = [];
      $tbody.find("tr[data-id]").each((_, tr) => {
        const $tr = Cypress.$(tr);
        const $badge = $tr.find(".user-status .badge");
        const actionTexts = [];
        $tr.find("td:last-child button, td:last-child a").each((_, el) => {
          actionTexts.push(Cypress.$(el).text().trim());
        });
        rows.push({
          id: Number($tr.attr("data-id")),
          username: $tr.find(".user-username").text().trim(),
          fullName: $tr.find(".user-fullname").text().trim(),
          email: $tr.find(".user-email").text().trim(),
          registeredDate: $tr.find(".user-registered").text().trim(),
          statusText: $badge.text().trim(),
          isGreenBadge: $badge.hasClass("text-bg-success") && $badge.hasClass("status-active"),
          isGreyBadge: $badge.hasClass("text-bg-secondary") && $badge.hasClass("status-inactive"),
          hasDeactivate: $tr.find(".btn-deactivate").length > 0,
          hasActivate: $tr.find(".btn-activate").length > 0,
          actionTexts,
          actionCount: actionTexts.length,
        });
      });
      return rows;
    });
  }

  getEmptyMessage() {
    return this.getText(this.#emptyCell);
  }

  getAlertText() {
    return cy.get(this.#alertBox).then(($box) => {
      const $txt = $box.find(".alert-text");
      return $txt.length > 0 ? $txt.text().trim() : $box.text().trim();
    });
  }

  getListSummary() {
    return this.getText(this.#listSummary);
  }
}

export const adminUsersPage = new AdminUsersPage();
