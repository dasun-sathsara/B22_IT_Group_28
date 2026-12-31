import { BasePage } from "./BasePage";

/**
 * Page Object for the Admin Categories list screen (/admin/categories).
 * Private locators; delegates condition waits to BasePage; zero assertions.
 */
export class AdminCategoriesPage extends BasePage {
  #table = "#categories-table";
  #tbody = "#categories-body";
  #searchInput = "#search";
  #parentSelect = "#parentId";
  #searchButton = '[data-testid="category-search-button"]';
  #resetButton = "#reset-filters";
  #addCategoryLink = '[data-testid="add-category"]';
  #alertBox = "#page-alert";
  #alertText = "#page-alert .alert-text";
  #listSummary = "#list-summary";
  #pagination = "#pagination";
  #nameSortHeader = 'th[data-sort="name"]';
  #nameSortButton = 'th[data-sort="name"] button';
  #sortHeaders = "#categories-table th[data-sort]";
  #confirmDialog = '[data-testid="confirm-dialog"]';
  #confirmMessage = '[data-testid="confirm-message"]';
  #confirmOk = '[data-testid="confirm-ok"]';
  #confirmCancel = '[data-testid="confirm-cancel"]';
  #listLoads = 0;

  /** Runs an action that reloads the list, then waits until the table shows exactly the returned rows. */
  #runAndWaitForList(action) {
    this.#listLoads += 1;
    const alias = `adminCategoriesList${this.#listLoads}`;
    cy.intercept({ method: "GET", pathname: "/api/admin/categories" }).as(alias);
    action();
    cy.wait(`@${alias}`).then(({ response }) => {
      const expectedIds = response.body.data.content.map((category) => String(category.id)).join();
      this.waitForCondition(this.#tbody, ($tbody) => {
        const shownIds = $tbody
          .find("tr[data-id]")
          .toArray()
          .map((row) => row.dataset.id)
          .join();
        if (shownIds !== expectedIds || $tbody.text().includes("Loading")) {
          throw new Error("Admin categories table has not rendered the latest response yet");
        }
      });
    });
    this.waitForVisible(this.#table);
  }

  open() {
    this.#runAndWaitForList(() => this.openPath("/admin/categories"));
  }

  reload() {
    this.#runAndWaitForList(() => cy.reload());
  }

  searchFor(term) {
    this.typeInto(this.#searchInput, term);
    this.#runAndWaitForList(() => this.clickElement(this.#searchButton));
  }

  filterByParentId(parentId) {
    this.#runAndWaitForList(() => this.waitForVisible(this.#parentSelect).select(String(parentId)));
  }

  sortByNameDescending() {
    this.#runAndWaitForList(() => this.clickElement(this.#nameSortButton));
    this.waitForAttr(this.#nameSortHeader, "aria-sort", "ascending");
    this.#runAndWaitForList(() => this.clickElement(this.#nameSortButton));
    this.waitForAttr(this.#nameSortHeader, "aria-sort", "descending");
  }

  goToPage(pageNumber) {
    this.#runAndWaitForList(() =>
      cy
        .get(this.#pagination)
        .find("button.page-link")
        .filter((_, el) => el.textContent.trim() === String(pageNumber))
        .first()
        .click()
    );
  }

  leaveAndReturnWithBrowserBack() {
    this.clickElement(this.#addCategoryLink);
    this.waitForPath("/admin/categories/add");
    this.#runAndWaitForList(() => cy.go("back"));
  }

  resetFilters() {
    this.#runAndWaitForList(() => this.clickElement(this.#resetButton));
  }

  openDeleteDialogFor(categoryId) {
    this.openModalAndWait(() => {
      cy.get(this.#tbody).find(`tr[data-id="${categoryId}"] .btn-delete`).click();
    });
    this.waitForVisible(this.#confirmDialog);
  }

  getDeleteDialogMessage() {
    return this.getText(this.#confirmMessage);
  }

  cancelDelete() {
    this.clickElement(this.#confirmCancel);
    this.waitForHidden(this.#confirmDialog);
  }

  confirmDelete() {
    this.#runAndWaitForList(() => this.clickElement(this.#confirmOk));
    this.waitForHidden(this.#confirmDialog);
  }

  /** Names are returned untrimmed so callers can check for stray outer spaces. */
  getVisibleCategories() {
    return cy.get(this.#tbody).then(($tbody) =>
      $tbody
        .find("tr[data-id]")
        .toArray()
        .map((row) => ({
          id: Number(row.dataset.id),
          name: row.querySelector(".category-name").textContent,
          parentName: row.querySelector(".category-parent").textContent.trim(),
        }))
    );
  }

  /** Search, filter, sort, paging, and address of the list as the Admin currently sees them. */
  getListState() {
    return cy.get("body").then(($body) => {
      const sorted = $body
        .find(this.#sortHeaders)
        .toArray()
        .find((th) => th.getAttribute("aria-sort") !== "none");
      return {
        search: $body.find(this.#searchInput).val(),
        parentId: $body.find(this.#parentSelect).val(),
        sortedBy: sorted.dataset.sort,
        sortDirection: sorted.getAttribute("aria-sort"),
        currentPage: $body.find(`${this.#pagination} [aria-current="page"]`).text().trim(),
        summary: $body.find(this.#listSummary).text().trim(),
        query: $body[0].ownerDocument.location.search,
      };
    });
  }

  getSuccessMessage() {
    this.waitForVisible(this.#alertText);
    return this.getText(this.#alertText);
  }

  getAlertBoxText() {
    return this.getText(this.#alertBox);
  }
}

/**
 * Page Object for the Admin Add / Edit Category screen
 * (/admin/categories/add and /admin/categories/edit/{id}).
 */
export class AdminCategoryFormPage extends BasePage {
  #form = "#category-form";
  #nameInput = "#name";
  #nameError = "#name-error";
  #parentSelect = "#parentId";
  #parentError = "#parentId-error";
  #saveButton = "#save-button";
  #notFoundMessage = '[data-testid="category-not-found"]';

  openAdd() {
    this.openPath("/admin/categories/add");
    this.waitForVisible(this.#form);
  }

  openEdit(categoryId) {
    this.openPath(`/admin/categories/edit/${categoryId}`);
    this.waitForVisible(this.#form);
  }

  openEditForMissingCategory(categoryId) {
    this.openPath(`/admin/categories/edit/${categoryId}`);
    this.waitForVisible(this.#notFoundMessage);
  }

  enterName(name) {
    this.typeInto(this.#nameInput, name);
  }

  chooseParent(parentId) {
    this.waitForVisible(this.#parentSelect).select(String(parentId));
  }

  clearParent() {
    this.waitForVisible(this.#parentSelect).select(0);
  }

  save() {
    this.clickElement(this.#saveButton);
  }

  /** Saves and waits until the browser has left the form for the category list. */
  saveAndReturnToList() {
    this.save();
    this.waitForCondition("html", ($html) => {
      if ($html[0].ownerDocument.location.pathname !== "/admin/categories") {
        throw new Error("The category form has not returned to the category list yet");
      }
    });
  }

  getNameErrorDetails() {
    this.waitForVisible(this.#nameError);
    return this.getFieldErrorDetails(this.#nameInput, this.#nameError);
  }

  getParentErrorDetails() {
    this.waitForVisible(this.#parentError);
    return this.getFieldErrorDetails(this.#parentSelect, this.#parentError);
  }

  getParentOptions() {
    return cy.get(this.#parentSelect).then(($select) =>
      Array.from($select[0].options, (option) => ({
        value: option.value,
        text: option.textContent.trim(),
      }))
    );
  }

  getNotFoundMessage() {
    return this.getText(this.#notFoundMessage);
  }
}

export const adminCategoriesPage = new AdminCategoriesPage();
export const adminCategoryFormPage = new AdminCategoryFormPage();
