import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { catalogApi } from "../../api/CatalogApi";
import { dashboardApi } from "../../api/DashboardApi";
import { adminDashboardPage } from "../../pages/AdminDashboardPage";
import { clientCatalogPage } from "../../pages/ClientCatalogPage";
import { context } from "../context";
import {
  captureDashboardSnapshot,
  createCategoryTree,
  createDashboardCategoriesData,
  createDashboardDeltaData,
  createDashboardLowStockData,
  createDashboardRevenueData,
  createDashboardUsersData,
  createMainCategoryFilterData,
  createPriceSortPlants,
  createSingleCatalogPlant,
  createSubCategoryFilterData,
  createThirteenCatalogPlants,
  createTwoCatalogPlants,
  fetchAdminCategoryCounts,
  fetchClientUserTotal,
  issueInvalidatedAdminToken,
} from "../dashboardCatalogFixtures";

const ADMIN_PAGE_PATHS = {
  "Admin Categories": "/admin/categories",
  "Admin Plants": "/admin/plants",
  "Admin Sales": "/admin/sales",
  "Admin Users": "/admin/users",
};

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

function assertInStockCatalogPlant(item, { id, name, mainCat, subCat, price }) {
  if (id !== undefined) expect(item.id).to.eq(id);
  if (name !== undefined) expect(item.name).to.eq(name);
  expect(item.categoryId).to.eq(subCat.id);
  expect(item.categoryName).to.eq(subCat.name);
  expect(item.parentCategoryName).to.eq(mainCat.name);
  expect(item.categoryPath).to.eq(`${mainCat.name} > ${subCat.name}`);
  expect(item.price).to.eq(price);
  expect(item.stockStatus).to.eq("IN_STOCK");
  expect(item.stockLabel).to.eq("In Stock");
  expect(item.availableQuantity).to.eq(null);
  expect(item.canBuy).to.eq(true);
}

// Dashboard and health API steps

When("the Admin requests the dashboard summary API", () => {
  dashboardApi.getSummary(context.adminToken).then((res) => {
    context.lastResponse = res;
  });
});

Then(
  "the dashboard summary API returns valid integer counts, numeric revenue, and at least one active Client",
  () => {
    const res = context.lastResponse;
    const body = res.body;

    expect(res.headers["content-type"]).to.include("application/json");
    expect(body.success).to.eq(true);
    expect(body.message).to.eq("Dashboard summary retrieved successfully");

    const { categories, plants, sales, users } = body.data;
    const counts = [
      categories.mainCategories,
      categories.subCategories,
      plants.total,
      plants.lowStock,
      sales.total,
      users.total,
      users.active,
      users.inactive,
    ];
    counts.forEach((n) => {
      expect(Number.isInteger(n)).to.eq(true);
      expect(n).to.be.at.least(0);
    });

    expect(plants.lowStock).to.be.at.most(plants.total);
    expect(sales.revenue).to.be.a("number").and.to.be.at.least(0);
    expect(users.total).to.eq(users.active + users.inactive);
    expect(users.active).to.be.at.least(1);
  }
);

Given("test categories, plants, sales, and clients are created for the dashboard summary check", () => {
  createDashboardDeltaData().then((data) => {
    context.set("dashSummaryDelta", data);
  });
});

Then("the dashboard summary matches the newly added counts and excludes Admin from user totals", () => {
  const { before, expectedDelta } = context.get("dashSummaryDelta");
  const res = context.lastResponse;
  const body = res.body;

  expect(res.headers["content-type"]).to.include("application/json");
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Dashboard summary retrieved successfully");

  const after = body.data;
  expect(after.categories.mainCategories).to.eq(before.categories.mainCategories + expectedDelta.mainCategories);
  expect(after.categories.subCategories).to.eq(before.categories.subCategories + expectedDelta.subCategories);
  expect(after.plants.total).to.eq(before.plants.total + expectedDelta.plantsTotal);
  expect(after.plants.lowStock).to.eq(before.plants.lowStock + expectedDelta.plantsLowStock);
  expect(after.sales.total).to.eq(before.sales.total + expectedDelta.salesTotal);
  expect(roundMoney(after.sales.revenue)).to.eq(roundMoney(before.sales.revenue + expectedDelta.salesRevenue));
  expect(after.users.total).to.eq(before.users.total + expectedDelta.usersTotal);
  expect(after.users.active).to.eq(before.users.active + expectedDelta.usersActive);
  expect(after.users.inactive).to.eq(before.users.inactive + expectedDelta.usersInactive);

  fetchClientUserTotal().then((clientCount) => {
    expect(after.users.total).to.eq(clientCount);
  });
});

When("an unauthenticated Guest requests the dashboard summary API", () => {
  dashboardApi.getSummary().then((res) => {
    context.lastResponse = res;
  });
});

When("the Client requests the dashboard summary API", () => {
  dashboardApi.getSummary(context.clientToken).then((res) => {
    context.lastResponse = res;
  });
});

When("a request is sent to the dashboard summary API with a {string} token", (tokenType) => {
  if (tokenType === "malformed") {
    dashboardApi.getSummary("not.a.token").then((res) => {
      context.lastResponse = res;
    });
  } else {
    issueInvalidatedAdminToken().then((revokedToken) => {
      dashboardApi.getSummary(revokedToken).then((res) => {
        context.lastResponse = res;
      });
    });
  }
});

Then("the dashboard error response has no data, errors, or trace fields", () => {
  const body = context.lastResponse.body;
  expect(body).to.not.have.property("data");
  expect(body).to.not.have.property("errors");
  expect(body).to.not.have.property("trace");
});

Then("the health response is JSON with only status and database fields", () => {
  const res = context.lastResponse;
  expect(res.headers["content-type"]).to.include("application/json");
  expect(Object.keys(res.body.data).sort()).to.deep.eq(["database", "status"]);
});

When("the Admin sends POST to the dashboard summary API", () => {
  dashboardApi.postSummary(context.adminToken).then((res) => {
    context.lastResponse = res;
  });
});

// Public plant catalog API steps

When("a Guest requests the public plant catalog with {string} set to {string}", (param, value) => {
  catalogApi.listPlants({ [param]: value }).then((res) => {
    context.lastResponse = res;
  });
});

Given("13 plants exist in a catalog test category", () => {
  createThirteenCatalogPlants("Cat").then((data) => {
    context.set("catalogPaging", data);
  });
});

When("a Guest requests the default public catalog page for those 13 plants", () => {
  const { subCat } = context.get("catalogPaging");
  catalogApi.listPlants({ categoryId: subCat.id }).then((res) => {
    context.lastResponse = res;
  });
});

Then("the public catalog returns the first 12 plants in name order with hidden exact stock", () => {
  const { mainCat, subCat, plants } = context.get("catalogPaging");
  const res = context.lastResponse;
  const body = res.body;

  expect(res.headers["content-type"]).to.include("application/json");
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Plants retrieved successfully");
  expect(body.data.page).to.eq(1);
  expect(body.data.size).to.eq(12);
  expect(body.data.totalElements).to.eq(13);
  expect(body.data.totalPages).to.eq(2);
  expect(body.data.first).to.eq(true);
  expect(body.data.last).to.eq(false);
  expect(body.data.content).to.have.length(12);

  body.data.content.forEach((item, idx) => {
    assertInStockCatalogPlant(item, {
      id: plants[idx].id,
      name: plants[idx].name,
      mainCat,
      subCat,
      price: 12.5,
    });
  });
});

When("the Client requests page 2 with size 1 on the public catalog for those 13 plants", () => {
  const { subCat } = context.get("catalogPaging");
  catalogApi.listPlants({ categoryId: subCat.id, size: 1, page: 2 }, context.clientToken).then((res) => {
    context.lastResponse = res;
  });
});

Then("the public catalog returns only the second plant with page 2 of 13 metadata", () => {
  const { mainCat, subCat, plants } = context.get("catalogPaging");
  const res = context.lastResponse;
  const body = res.body;

  expect(res.headers["content-type"]).to.include("application/json");
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Plants retrieved successfully");
  expect(body.data.page).to.eq(2);
  expect(body.data.size).to.eq(1);
  expect(body.data.totalElements).to.eq(13);
  expect(body.data.totalPages).to.eq(13);
  expect(body.data.first).to.eq(false);
  expect(body.data.last).to.eq(false);
  expect(body.data.content).to.have.length(1);

  assertInStockCatalogPlant(body.data.content[0], {
    id: plants[1].id,
    name: plants[1].name,
    mainCat,
    subCat,
    price: 12.5,
  });
});

Given("two sub-categories under one main category and a third plant in another main category exist", () => {
  createMainCategoryFilterData().then((data) => {
    context.set("catalogMainFilter", data);
  });
});

When("a Guest filters the public catalog by the main category", () => {
  const { mainCat } = context.get("catalogMainFilter");
  catalogApi.listPlants({ categoryId: mainCat.id }).then((res) => {
    context.lastResponse = res;
  });
});

Then("the public catalog returns only the two plants from both child sub-categories", () => {
  const { mainCat, sub1, sub2, fern, moss, palm } = context.get("catalogMainFilter");
  const body = context.lastResponse.body;

  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Plants retrieved successfully");
  expect(body.data.page).to.eq(1);
  expect(body.data.size).to.eq(12);
  expect(body.data.totalElements).to.eq(2);
  expect(body.data.totalPages).to.eq(1);
  expect(body.data.first).to.eq(true);
  expect(body.data.last).to.eq(true);
  expect(body.data.content).to.have.length(2);

  const names = body.data.content.map((p) => p.name);
  expect(names).to.deep.eq([fern.name, moss.name]);
  expect(names).to.not.include(palm.name);
  assertInStockCatalogPlant(body.data.content[0], { id: fern.id, name: fern.name, mainCat, subCat: sub1, price: 12.5 });
  assertInStockCatalogPlant(body.data.content[1], { id: moss.id, name: moss.name, mainCat, subCat: sub2, price: 12.5 });
});

Given("Silver Fern and Palm API plants exist in a catalog test category", () => {
  createTwoCatalogPlants("Silver Fern", "Palm API").then((data) => {
    context.set("catalogSearch", data);
  });
});

When("a Guest searches that catalog category for {string} with an invalid token", (term) => {
  const { subCat } = context.get("catalogSearch");
  catalogApi.listPlants({ categoryId: subCat.id, search: term }, "bad-catalog-token").then((res) => {
    context.lastResponse = res;
  });
});

Then("the public catalog returns only the matching Silver Fern plant", () => {
  const { mainCat, subCat, firstPlant, secondPlant } = context.get("catalogSearch");
  const body = context.lastResponse.body;

  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Plants retrieved successfully");
  expect(body.data.page).to.eq(1);
  expect(body.data.size).to.eq(12);
  expect(body.data.totalElements).to.eq(1);
  expect(body.data.totalPages).to.eq(1);
  expect(body.data.first).to.eq(true);
  expect(body.data.last).to.eq(true);
  expect(body.data.content).to.have.length(1);
  expect(body.data.content.map((p) => p.name)).to.not.include(secondPlant.name);

  assertInStockCatalogPlant(body.data.content[0], {
    id: firstPlant.id,
    name: firstPlant.name,
    mainCat,
    subCat,
    price: 12.5,
  });
});

Given("Fern and Palm plants exist in a catalog test category", () => {
  createTwoCatalogPlants("Fern", "Palm").then((data) => {
    context.set("catalogWildcard", data);
  });
});

When("a Guest searches that catalog category for literal {string}", (search) => {
  const { subCat } = context.get("catalogWildcard");
  catalogApi.listPlants({ categoryId: subCat.id, search }).then((res) => {
    context.lastResponse = res;
  });
});

Then("the public catalog returns an empty first page with zero total elements", () => {
  const body = context.lastResponse.body;
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Plants retrieved successfully");
  expect(body.data.content).to.deep.eq([]);
  expect(body.data.page).to.eq(1);
  expect(body.data.size).to.eq(12);
  expect(body.data.totalElements).to.eq(0);
  expect(body.data.totalPages).to.eq(0);
  expect(body.data.first).to.eq(true);
  expect(body.data.last).to.eq(true);
});

Given("three test plants with prices 9.00, 20.00, and 20.00 exist in a catalog category", () => {
  createPriceSortPlants().then((data) => {
    context.set("catalogPriceSort", data);
  });
});

When("the Admin sorts that catalog category by price descending", () => {
  const { subCat } = context.get("catalogPriceSort");
  catalogApi
    .listPlants({ categoryId: subCat.id, sortBy: "price", sortDir: "desc" }, context.adminToken)
    .then((res) => {
      context.lastResponse = res;
    });
});

Then("the public catalog orders equal top prices by ascending ID ahead of the cheaper plant", () => {
  const { mainCat, subCat, sortA, sortB, sortC } = context.get("catalogPriceSort");
  const body = context.lastResponse.body;

  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Plants retrieved successfully");
  expect(body.data.page).to.eq(1);
  expect(body.data.size).to.eq(12);
  expect(body.data.totalElements).to.eq(3);
  expect(body.data.totalPages).to.eq(1);
  expect(body.data.first).to.eq(true);
  expect(body.data.last).to.eq(true);
  expect(body.data.content).to.have.length(3);
  expect(sortB.id).to.be.lessThan(sortC.id);

  assertInStockCatalogPlant(body.data.content[0], { id: sortB.id, name: sortB.name, mainCat, subCat, price: 20 });
  assertInStockCatalogPlant(body.data.content[1], { id: sortC.id, name: sortC.name, mainCat, subCat, price: 20 });
  assertInStockCatalogPlant(body.data.content[2], { id: sortA.id, name: sortA.name, mainCat, subCat, price: 9 });
});

Given("a main category with two sub-categories and an empty main category exist", () => {
  createCategoryTree().then((data) => {
    context.set("catalogTree", data);
  });
});

When("a Guest requests the public catalog categories API", () => {
  catalogApi.listCategories().then((res) => {
    context.lastResponse = res;
  });
});

Then("the public categories response lists the nested sub-categories and empty main category cleanly", () => {
  const { indoor, outdoor, herbs, ferns } = context.get("catalogTree");
  const res = context.lastResponse;
  const body = res.body;

  expect(res.headers["content-type"]).to.include("application/json");
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Categories retrieved successfully");
  expect(body.data).to.be.an("array");

  const foundIndoor = body.data.find((c) => c.id === indoor.id);
  const foundOutdoor = body.data.find((c) => c.id === outdoor.id);
  expect(foundIndoor).to.not.be.undefined;
  expect(foundOutdoor).to.not.be.undefined;

  expect(Object.keys(foundIndoor).sort()).to.deep.eq(["id", "name", "subCategories"]);
  expect(Number.isInteger(foundIndoor.id)).to.eq(true);
  expect(foundIndoor.name).to.eq(indoor.name);

  expect(Object.keys(foundOutdoor).sort()).to.deep.eq(["id", "name", "subCategories"]);
  expect(Number.isInteger(foundOutdoor.id)).to.eq(true);
  expect(foundOutdoor.name).to.eq(outdoor.name);
  expect(foundOutdoor.subCategories).to.deep.eq([]);

  foundIndoor.subCategories.forEach((sub) => {
    expect(Object.keys(sub).sort()).to.deep.eq(["id", "name"]);
    expect(Number.isInteger(sub.id)).to.eq(true);
    expect(sub.name).to.be.a("string");
  });

  const subIds = foundIndoor.subCategories.map((s) => s.id);
  const subNames = foundIndoor.subCategories.map((s) => s.name);
  expect(subIds).to.include(herbs.id).and.include(ferns.id);
  expect(subNames).to.include(herbs.name).and.include(ferns.name);
});

// Admin dashboard UI steps

Given("the Admin reads the current dashboard summary via the API", () => {
  captureDashboardSnapshot().then((snapshot) => {
    context.set("baselineSnapshot", snapshot);
  });
});

When("the Admin opens the Admin Dashboard page", () => {
  adminDashboardPage.open();
});

Then(
  "the Admin Dashboard displays all four summary cards matching the API with only Dashboard active",
  () => {
    const baseline = context.get("baselineSnapshot");
    adminDashboardPage.getSummaryValues().then((ui) => {
      expect(ui.mainCategories).to.eq(baseline.categories.mainCategories);
      expect(ui.subCategories).to.eq(baseline.categories.subCategories);
      expect(ui.totalPlants).to.eq(baseline.plants.total);
      expect(ui.lowStock).to.eq(baseline.plants.lowStock);
      expect(ui.totalSales).to.eq(baseline.sales.total);
      expect(ui.totalRevenueText).to.match(/^\d{1,3}(,\d{3})*\.\d{2}$/);
      expect(roundMoney(ui.totalRevenue)).to.eq(roundMoney(baseline.sales.revenue));
      expect(ui.totalUsers).to.eq(baseline.users.total);
      expect(ui.activeUsers).to.eq(baseline.users.active);
      expect(ui.inactiveUsers).to.eq(baseline.users.inactive);
      expect(ui.totalUsers).to.eq(ui.activeUsers + ui.inactiveUsers);
      expect(ui.activeUsers).to.be.at.least(1);
    });

    adminDashboardPage.getNavItems().then((items) => {
      const activeItems = items.filter((i) => i.isActive);
      expect(activeItems).to.have.length(1);
      expect(activeItems[0].href).to.eq("/admin/dashboard");
      expect(activeItems[0].ariaCurrent).to.eq("page");
    });
  }
);

Given("three new main categories and five new sub-categories are added for dashboard testing", () => {
  createDashboardCategoriesData().then((data) => {
    context.set("dashCatDelta", data);
  });
});

Then("the Admin Dashboard category counts match the newly added categories and Admin Categories totals", () => {
  const { before, addedMain, addedSub } = context.get("dashCatDelta");
  fetchAdminCategoryCounts().then((apiTotals) => {
    adminDashboardPage.getSummaryValues().then((ui) => {
      expect(ui.mainCategories).to.eq(before.categories.mainCategories + addedMain);
      expect(ui.subCategories).to.eq(before.categories.subCategories + addedSub);
      expect(ui.mainCategories).to.eq(apiTotals.mainCategories);
      expect(ui.subCategories).to.eq(apiTotals.subCategories);
    });
  });
});

Given("four plants with quantities 0, 3, 4, and 5 are added for dashboard testing", () => {
  createDashboardLowStockData().then((data) => {
    context.set("dashLowStockDelta", data);
  });
});

Then("the Admin Dashboard shows plant total increased by {int} and low stock increased by {int}", (totalInc, lowInc) => {
  const { before } = context.get("dashLowStockDelta");
  adminDashboardPage.getSummaryValues().then((ui) => {
    expect(ui.totalPlants).to.eq(before.plants.total + totalInc);
    expect(ui.lowStock).to.eq(before.plants.lowStock + lowInc);
  });
});

Given("an Admin sale of 31.25 and a Client purchase of 12.50 are recorded for dashboard testing", () => {
  createDashboardRevenueData().then((data) => {
    context.set("dashRevenueDelta", data);
  });
});

Then(
  "the Admin Dashboard shows sales count increased by {int} and revenue increased by {float} with two decimals",
  (salesInc, revInc) => {
    const { before } = context.get("dashRevenueDelta");
    adminDashboardPage.getSummaryValues().then((ui) => {
      expect(ui.totalSales).to.eq(before.sales.total + salesInc);
      expect(ui.totalRevenueText).to.match(/^\d{1,3}(,\d{3})*\.\d{2}$/);
      expect(roundMoney(ui.totalRevenue)).to.eq(roundMoney(before.sales.revenue + revInc));
    });
  }
);

Given("four Active Clients and two Inactive Clients are added for dashboard testing", () => {
  createDashboardUsersData().then((data) => {
    context.set("dashUsersDelta", data);
  });
});

Then(
  "the Admin Dashboard shows Client Users increased by {int} total, {int} Active, and {int} Inactive excluding Admin",
  (totalInc, activeInc, inactiveInc) => {
    const { before } = context.get("dashUsersDelta");
    fetchClientUserTotal().then((clientCount) => {
      adminDashboardPage.getSummaryValues().then((ui) => {
        expect(ui.totalUsers).to.eq(before.users.total + totalInc);
        expect(ui.activeUsers).to.eq(before.users.active + activeInc);
        expect(ui.inactiveUsers).to.eq(before.users.inactive + inactiveInc);
        expect(ui.totalUsers).to.eq(clientCount);
      });
    });
  }
);

When("the Admin selects Plants from the Admin navigation menu", () => {
  adminDashboardPage.navigateToPlantsFromMenu();
});

Then("the Plants page opens with Plants active in the menu and Dashboard inactive", () => {
  adminDashboardPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/admin/plants");
  });
  adminDashboardPage.getPageTitle().then((title) => {
    expect(title).to.eq("Plants");
  });
  adminDashboardPage.getNavItems().then((items) => {
    const plantsItem = items.find((i) => i.href === "/admin/plants");
    const dashItem = items.find((i) => i.href === "/admin/dashboard");
    expect(plantsItem.isActive).to.eq(true);
    expect(plantsItem.ariaCurrent).to.eq("page");
    expect(dashItem.isActive).to.eq(false);
    expect(dashItem.ariaCurrent).to.eq("");
  });
});

When("the Admin opens the Admin Dashboard while the summary request is delayed", () => {
  adminDashboardPage.openAndReadLoadingPlaceholders().then((texts) => {
    context.set("loadingTexts", texts);
  });
});

When("the Admin follows all four dashboard card links", () => {
  const visitedPaths = {};
  ["categories", "plants", "sales", "users"].forEach((section) => {
    adminDashboardPage.open();
    adminDashboardPage.clickCardLink(section).then((pathname) => {
      visitedPaths[section] = pathname;
    });
  });
  context.set("dashboardLinkPaths", visitedPaths);
});

Then("the Admin Dashboard showed 9 loading placeholders before data loaded", () => {
  const loadingTexts = context.get("loadingTexts");
  expect(loadingTexts).to.have.length(9);
  loadingTexts.forEach((text) => {
    expect(text).to.eq("…");
  });
});

Then("each dashboard card link opened its target page:", (dataTable) => {
  const visitedPaths = context.get("dashboardLinkPaths");
  dataTable.hashes().forEach(({ section, expectedPage }) => {
    const expectedPath = ADMIN_PAGE_PATHS[expectedPage];
    expect(
      visitedPaths[section],
      `${section} card link should open ${expectedPath} (G28-011)`
    ).to.eq(expectedPath);
  });
});

// Client plant catalog UI steps

Given("13 test plants exist for UI catalog pagination", () => {
  createThirteenCatalogPlants("Ui").then((data) => {
    context.set("uiCatalogPaging", data);
  });
});

When("a Guest filters the catalog to the 13 test plants and checks pages 1 and 2", () => {
  const { subCat } = context.get("uiCatalogPaging");
  clientCatalogPage.open();
  clientCatalogPage.filterByCategoryId(subCat.id);
  clientCatalogPage.getVisiblePlantCards().then((page1Cards) => {
    context.set("catalogPage1Cards", page1Cards);
  });
  clientCatalogPage.goToPage(2);
  clientCatalogPage.getVisiblePlantCards().then((page2Cards) => {
    context.set("catalogPage2Cards", page2Cards);
  });
});

Then("page 1 of the Client Plant Catalog displays 12 plants and page 2 displays only the 13th plant", () => {
  const { plants } = context.get("uiCatalogPaging");
  const page1Cards = context.get("catalogPage1Cards");
  const page2Cards = context.get("catalogPage2Cards");

  expect(page1Cards).to.have.length(12);
  expect(page1Cards.map((c) => c.name)).to.deep.eq(plants.slice(0, 12).map((p) => p.name));
  expect(page2Cards).to.have.length(1);
  expect(page2Cards[0].name).to.eq(plants[12].name);
});

Given("Blue Orchid and Desert Rose exist in a UI catalog category", () => {
  createTwoCatalogPlants("Blue Orchid", "Desert Rose").then((data) => {
    context.set("uiSearch", data);
  });
});

When("the Client searches that UI catalog category with uppercase text {string}", (term) => {
  const { subCat } = context.get("uiSearch");
  clientCatalogPage.open();
  clientCatalogPage.filterByCategoryId(subCat.id);
  clientCatalogPage.searchFor(term);
});

Then("only Blue Orchid appears in the Client Plant Catalog and Desert Rose is excluded", () => {
  const { firstPlant, secondPlant } = context.get("uiSearch");
  clientCatalogPage.getVisiblePlantCards().then((cards) => {
    expect(cards).to.have.length(1);
    expect(cards[0].name).to.eq(firstPlant.name);
    expect(cards.map((c) => c.name)).to.not.include(secondPlant.name);
  });
});

When("a Guest opens the Client Plant Catalog page", () => {
  clientCatalogPage.open();
});

Then(
  "the catalog category filter lists both main categories and groups the two sub-categories under the first",
  () => {
    const { indoor, outdoor, herbs, ferns } = context.get("catalogTree");
    clientCatalogPage.getCategoryFilterGroups().then((groups) => {
      const indoorGroup = groups.find((g) => g.label === indoor.name);
      const outdoorGroup = groups.find((g) => g.label === outdoor.name);

      expect(indoorGroup).to.not.be.undefined;
      expect(outdoorGroup).to.not.be.undefined;

      const indoorOptions = indoorGroup.options.map((o) => o.text);
      expect(indoorOptions).to.include(`All ${indoor.name}`);
      expect(indoorOptions).to.include(herbs.name);
      expect(indoorOptions).to.include(ferns.name);

      const outdoorOptions = outdoorGroup.options.map((o) => o.text);
      expect(outdoorOptions).to.deep.eq([`All ${outdoor.name}`]);
    });
  }
);

Given("Basil UI in one sub-category and Boston UI in another sub-category exist", () => {
  createSubCategoryFilterData().then((data) => {
    context.set("uiSubCat", data);
  });
});

When("the Client filters the Client Plant Catalog by the Basil sub-category", () => {
  const { herbs } = context.get("uiSubCat");
  clientCatalogPage.open();
  clientCatalogPage.filterByCategoryId(herbs.id);
});

Then("only Basil UI appears in the Client Plant Catalog and Boston UI is excluded", () => {
  const { basil, boston } = context.get("uiSubCat");
  clientCatalogPage.getVisiblePlantCards().then((cards) => {
    expect(cards).to.have.length(1);
    expect(cards[0].name).to.eq(basil.name);
    expect(cards.map((c) => c.name)).to.not.include(boston.name);
  });
});

When("a Guest searches the Client Plant Catalog for {string}", (term) => {
  clientCatalogPage.open();
  clientCatalogPage.searchFor(term);
});

Then("the Client Plant Catalog displays zero cards and empty message {string}", (expectedMsg) => {
  clientCatalogPage.getVisiblePlantCards().then((cards) => {
    expect(cards).to.have.length(0);
  });
  clientCatalogPage.getEmptyMessage().then((msg) => {
    expect(msg).to.eq(expectedMsg);
  });
});

Given("a zero-stock plant priced at 12.5 exists in the Client Plant Catalog", () => {
  createSingleCatalogPlant("UiZero", "12.5", 0).then((data) => {
    context.set("stockPlant", data);
  });
});

Given("a low-stock plant with quantity 4 exists in the Client Plant Catalog", () => {
  createSingleCatalogPlant("UiFour", "15.00", 4).then((data) => {
    context.set("stockPlant", data);
  });
});

Given("an in-stock plant with quantity 5 exists in the Client Plant Catalog", () => {
  createSingleCatalogPlant("UiFive", "16.00", 5).then((data) => {
    context.set("stockPlant", data);
  });
});

When("the user searches for the test plant in the Client Plant Catalog", () => {
  const { plant } = context.get("stockPlant");
  clientCatalogPage.open();
  clientCatalogPage.searchFor(plant.name);
});

Then(
  "the catalog card shows price {string}, a red {string} badge, and a disabled Buy button",
  (expectedPrice, expectedBadge) => {
    const { plant } = context.get("stockPlant");

    // Confirm API returns out of stock first
    catalogApi.getPlant(plant.id).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.data.stockStatus).to.eq("OUT_OF_STOCK");
      expect(res.body.data.stockLabel).to.eq(expectedBadge);
      expect(res.body.data.canBuy).to.eq(false);
    });

    clientCatalogPage.getVisiblePlantCards().then((cards) => {
      expect(cards).to.have.length(1);
      const card = cards[0];
      expect(card.name).to.eq(plant.name);
      expect(card.price).to.eq(expectedPrice);
      expect(card.stockLabel, "Expected Out of Stock badge (G28-006)").to.eq(expectedBadge);
      expect(card.badgeIsRed, "Badge should be red").to.eq(true);
      expect(card.buyDisabled, "Buy button should be disabled").to.eq(true);
    });
  }
);

Then("the catalog card shows an orange {string} badge and an enabled Buy button", (expectedBadge) => {
  const { plant } = context.get("stockPlant");
  clientCatalogPage.getVisiblePlantCards().then((cards) => {
    expect(cards).to.have.length(1);
    const card = cards[0];
    expect(card.name).to.eq(plant.name);
    expect(card.stockLabel).to.eq(expectedBadge);
    expect(card.badgeIsOrange).to.eq(true);
    expect(card.buyDisabled).to.eq(false);
  });
});

Then(
  "the catalog card shows a green {string} badge, does not show quantity 5, and has an enabled Buy button",
  (expectedBadge) => {
    const { plant } = context.get("stockPlant");
    clientCatalogPage.getVisiblePlantCards().then((cards) => {
      expect(cards).to.have.length(1);
      const card = cards[0];
      expect(card.name).to.eq(plant.name);
      expect(card.stockLabel).to.eq(expectedBadge);
      expect(card.badgeIsGreen).to.eq(true);
      expect(card.stockLabel).to.not.include("5");
      expect(card.cardText).to.not.include("Only 5 left");
      expect(card.buyDisabled).to.eq(false);
    });
  }
);

Given("a Link Orchid plant exists in the Client Plant Catalog", () => {
  createSingleCatalogPlant("Link Orchid", "19.50", 6).then((data) => {
    context.set("linkPlant", data);
  });
});

When("the Client opens Link Orchid from the Client Plant Catalog", () => {
  const { plant } = context.get("linkPlant");
  clientCatalogPage.open();
  clientCatalogPage.searchFor(plant.name);
  clientCatalogPage.clickPlantByName(plant.name);
});

Then("the browser navigates to the Link Orchid details page", () => {
  const { plant } = context.get("linkPlant");
  clientCatalogPage.getOpenedPlantDetails().then(({ pathname, name }) => {
    expect(pathname).to.eq(`/client/plants/${plant.id}`);
    expect(name).to.eq(plant.name);
  });
});
