import { BasePage } from "./BasePage";

export class AdminDashboardPage extends BasePage {
  #cards = "#dashboard-cards";
  #pageTitle = '[data-testid="page-title"]';
  #statValues = "#dashboard-cards .dashboard-stats dd";
  #mainCategories = '[data-testid="dashboard-main-categories"]';
  #subCategories = '[data-testid="dashboard-sub-categories"]';
  #totalPlants = '[data-testid="dashboard-total-plants"]';
  #lowStock = '[data-testid="dashboard-low-stock"]';
  #totalSales = '[data-testid="dashboard-total-sales"]';
  #totalRevenue = '[data-testid="dashboard-total-revenue"]';
  #totalUsers = '[data-testid="dashboard-total-users"]';
  #activeUsers = '[data-testid="dashboard-active-users"]';
  #inactiveUsers = '[data-testid="dashboard-inactive-users"]';
  #linkCategories = '[data-testid="dashboard-link-categories"]';
  #linkPlants = '[data-testid="dashboard-link-plants"]';
  #linkSales = '[data-testid="dashboard-link-sales"]';
  #linkUsers = '[data-testid="dashboard-link-users"]';
  #adminMenu = "#admin-menu";
  #navLinks = "#admin-menu a.nav-link";
  #navPlantsLink = '#admin-menu a[href="/admin/plants"]';

  #parseNumber(text) {
    return Number(String(text || "").replace(/,/g, "").trim());
  }

  #waitForStatsLoaded() {
    return this.waitForCondition(this.#statValues, ($els) => {
      if ($els.length !== 9) {
        throw new Error(`Expected 9 stat values, got ${$els.length}`);
      }
      const stillLoading = [...$els].some((el) => {
        const text = el.textContent.trim();
        return text === "…" || text === "..." || text === "";
      });
      if (stillLoading) {
        throw new Error("Dashboard counts still loading");
      }
    });
  }

  open() {
    cy.intercept("GET", "/api/admin/dashboard/summary").as("dashboardSummary");
    this.openPath("/admin/dashboard");
    cy.wait("@dashboardSummary");
    this.waitForVisible(this.#cards);
    this.#waitForStatsLoaded();
  }

  openAndReadLoadingPlaceholders() {
    let releaseSummary;
    const waitForRelease = new Promise((resolve) => {
      releaseSummary = resolve;
    });

    cy.intercept("GET", "/api/admin/dashboard/summary", (req) =>
      waitForRelease.then(() => {
        req.continue();
      })
    ).as("delayedSummary");

    this.openPath("/admin/dashboard");
    this.waitForVisible(this.#cards);

    return cy.get(this.#statValues).then(($els) => {
      const loadingTexts = [...$els].map((el) => el.textContent.trim());
      releaseSummary();
      return cy
        .wait("@delayedSummary")
        .then(() => this.#waitForStatsLoaded())
        .then(() => loadingTexts);
    });
  }

  getSummaryValues() {
    return cy.get(this.#cards).then(($cards) => {
      const read = (sel) => $cards.find(sel).text().trim();
      const revenueText = read(this.#totalRevenue);
      return {
        mainCategories: this.#parseNumber(read(this.#mainCategories)),
        subCategories: this.#parseNumber(read(this.#subCategories)),
        totalPlants: this.#parseNumber(read(this.#totalPlants)),
        lowStock: this.#parseNumber(read(this.#lowStock)),
        totalSales: this.#parseNumber(read(this.#totalSales)),
        totalRevenueText: revenueText,
        totalRevenue: this.#parseNumber(revenueText),
        totalUsers: this.#parseNumber(read(this.#totalUsers)),
        activeUsers: this.#parseNumber(read(this.#activeUsers)),
        inactiveUsers: this.#parseNumber(read(this.#inactiveUsers)),
      };
    });
  }

  getNavItems() {
    return cy.get(this.#navLinks).then(($links) =>
      [...$links].map((el) => ({
        href: el.getAttribute("href"),
        label: el.textContent.trim(),
        isActive: el.classList.contains("active"),
        ariaCurrent: el.getAttribute("aria-current") || "",
      }))
    );
  }

  getPageTitle() {
    return this.getText(this.#pageTitle);
  }

  navigateToPlantsFromMenu() {
    this.clickElement(this.#navPlantsLink);
    this.waitForPath("/admin/plants");
    this.waitForVisible(this.#adminMenu);
    this.waitForVisible(this.#pageTitle);
  }

  clickCardLink(section) {
    const linkMap = {
      categories: this.#linkCategories,
      plants: this.#linkPlants,
      sales: this.#linkSales,
      users: this.#linkUsers,
    };
    this.clickElement(linkMap[section]);
    this.waitForCondition(this.#pageTitle, ($title) => {
      const text = $title.text().trim();
      if (!text || text === "Dashboard") {
        throw new Error("Page title has not updated");
      }
    });
    return this.getCurrentPath();
  }
}

export const adminDashboardPage = new AdminDashboardPage();
