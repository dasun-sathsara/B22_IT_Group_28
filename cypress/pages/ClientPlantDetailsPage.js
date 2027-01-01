import { BasePage } from "./BasePage";

/**
 * Page Object for the Client Plant Details screen (/client/plants/{id}).
 * Private locators; delegates condition waits to BasePage; zero assertions.
 */
export class ClientPlantDetailsPage extends BasePage {
  #details = "#plant-details";
  #name = "#plant-name";
  #category = "#plant-category";
  #price = "#plant-price";
  #stockBadge = "#stock-badge";
  #buyButton = "#buy-button";
  #backToCatalogLink = "#back-to-catalog";
  #notFoundMessage = '[data-testid="not-found-message"]';

  open(plantId) {
    this.openPath(`/client/plants/${plantId}`);
    this.waitForVisible(this.#details);
  }

  openMissingPlant(plantId) {
    this.openPath(`/client/plants/${plantId}`);
    this.waitForVisible(this.#notFoundMessage);
  }

  getPlantDetails() {
    return cy.get(this.#details).then(($details) => {
      const $badge = $details.find(this.#stockBadge);
      return {
        name: $details.find(this.#name).text().trim(),
        categoryPath: $details.find(this.#category).text().trim(),
        price: $details.find(this.#price).text().trim(),
        stockLabel: $badge.text().trim(),
        badgeColor: $badge.css("background-color"),
        buyEnabled: $details.find(this.#buyButton).is(":visible:enabled"),
        visibleText: $details[0].innerText,
      };
    });
  }

  /** Follows Back to Catalog and waits until the browser has left Plant Details. */
  returnToCatalog() {
    this.clickElement(this.#backToCatalogLink);
    this.waitForCondition("html", ($html) => {
      if (/\/client\/plants\/\d+$/.test($html[0].ownerDocument.location.pathname)) {
        throw new Error("The browser is still on Plant Details");
      }
    });
  }

  getNotFoundMessage() {
    return this.getText(this.#notFoundMessage);
  }
}

export const clientPlantDetailsPage = new ClientPlantDetailsPage();
