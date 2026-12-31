import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { fixtureApi } from "../../api/FixtureApi";
import { plantApi } from "../../api/PlantApi";
import { adminPlantFormPage } from "../../pages/AdminPlantFormPage";
import { adminPlantsPage } from "../../pages/AdminPlantsPage";
import { clientBuyPlantPage } from "../../pages/ClientBuyPlantPage";
import { Config } from "../config";
import { context } from "../context";
import { randChars, uniquePlantName } from "../dataFactory";
import {
  seedFixtureCategory,
  seedPlant,
  seedSecondClient,
  seedSubCategoryLayout,
  trackPlant,
  trackPlantName,
} from "../plantBuyFixtures";

function isRedRgb(colorStr) {
  const m = String(colorStr || "").match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i);
  if (!m) return false;
  const [, r, g, b] = m.map(Number);
  return r >= 180 && r > g && r > b;
}

function unusedPlantId() {
  return 900000000 + Math.floor(Math.random() * 99999999);
}

function swapCase(text) {
  return [...text].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join("");
}

function salesOfThatPlant() {
  const plant = context.get("plant");
  return plantApi.listSales(context.adminToken, { search: plant.name, size: 100 }).then((res) => {
    expect(res.status, "Admin sales list status").to.eq(200);
    return res.body.data.content.filter((s) => s.plantId === plant.id);
  });
}

function expectValidationFailure(status, field, message) {
  const res = context.lastResponse;
  expect(res.status, "HTTP status").to.eq(status);
  expect(res.body.success).to.eq(false);
  expect(res.body.message).to.eq("Validation failed");
  expect(res.body.errors).to.deep.eq({ [field]: message });
}

function expectPlainError(status, message) {
  const res = context.lastResponse;
  expect(res.status, "HTTP status").to.eq(status);
  expect(res.body.success, "success flag").to.eq(false);
  expect(res.body.message, "message").to.eq(message);
  expect(res.body, "no data object").to.not.have.property("data");
  expect(res.body, "no errors map").to.not.have.property("errors");
  expect(JSON.stringify(res.body), "no stack trace").to.not.match(/trace|exception|\bat [a-z]+\.[a-z]+/i);
}

// Fixtures and counters

Given("a sub-category fixture exists for plant form tests", () => {
  seedFixtureCategory();
});

Given("a plant with price {float} and quantity {int} exists for plant form tests", (price, quantity) => {
  seedPlant("Money Plant", price, quantity);
});

Given("a plant with price {float} and stock {int} exists for buy tests", (price, stock) => {
  seedPlant("Boston Fern", price, stock);
});

Given("the plant count is noted for plant form tests", () => {
  plantApi.countPlants(context.adminToken).then((res) => {
    expect(res.status).to.eq(200);
    context.set("plantCount", res.body.data.totalElements);
  });
});

Given("the Client purchase count is noted for buy tests", () => {
  plantApi.listPurchases(context.clientToken, { size: 1 }).then((res) => {
    expect(res.status).to.eq(200);
    context.set("purchaseCount", res.body.data.totalElements);
  });
});

Given("the Admin sales count is noted for buy tests", () => {
  plantApi.listSales(context.adminToken, { size: 1 }).then((res) => {
    expect(res.status).to.eq(200);
    context.set("salesCount", res.body.data.totalElements);
  });
});

Given("a second Client is authenticated via the API for buy tests", () => {
  seedSecondClient();
});

// Add / Edit Plant API

function createPlantUnderTest({ name = uniquePlantName("API Plant"), price, quantity }) {
  const { sub } = context.get("fixtureCategory");
  context.set("plantName", name);
  plantApi.createPlant(context.adminToken, { name, categoryId: sub.id, price, quantity }).then((res) => {
    context.lastResponse = res;
    if (res.status === 201) {
      context.set("plant", res.body.data);
      trackPlant(res.body.data);
    }
  });
}

When("the Admin creates a plant with price {float} and quantity {int}", (price, quantity) => {
  createPlantUnderTest({ price, quantity });
});

When("the Admin creates a plant with price text {string} and quantity text {string}", (price, quantity) => {
  createPlantUnderTest({ price, quantity });
});

When("the Admin submits a plant with an empty name, price {float} and quantity {float}", (price, quantity) => {
  createPlantUnderTest({ name: "", price, quantity });
});

When("the Admin updates that plant to price {float}", (price) => {
  const plant = context.get("plant");
  plantApi
    .updatePlant(context.adminToken, plant.id, {
      name: plant.name,
      categoryId: plant.categoryId,
      price,
      quantity: plant.quantity,
    })
    .then((res) => {
      context.lastResponse = res;
    });
});

Then("the plant API confirms status {int}, success {word} and message {string}", (status, success, message) => {
  const res = context.lastResponse;
  expect(res.status, "HTTP status").to.eq(status);
  expect(res.headers["content-type"]).to.include("application/json");
  expect(res.body.success).to.eq(success === "true");
  expect(res.body.message).to.eq(message);
});

Then(
  "the plant API rejects the request with status {int} and the single validation error {string} with message {string}",
  (status, field, message) => {
    expectValidationFailure(status, field, message);
  }
);

Then("the plant API rejects the request with status {int} and the plain error {string}", (status, message) => {
  expectPlainError(status, message);
});

Then("the created plant is in the fixture sub-category with these values", (dataTable) => {
  const expected = dataTable.hashes()[0];
  const { main, sub } = context.get("fixtureCategory");
  const data = context.lastResponse.body.data;
  expect(Number.isInteger(data.id), "id is an integer").to.eq(true);
  expect(data.name).to.eq(context.get("plantName"));
  expect(data.categoryId).to.eq(sub.id);
  expect(data.categoryName).to.eq(sub.name);
  expect(data.parentCategoryId).to.eq(main.id);
  expect(data.parentCategoryName).to.eq(main.name);
  expect(data.price, "price is a JSON number").to.be.a("number");
  expect(data.price).to.eq(Number(expected.price));
  expect(Number.isInteger(data.quantity), "quantity is an integer").to.eq(true);
  expect(data.quantity).to.eq(Number(expected.quantity));
  expect(data.lowStock, "lowStock is a boolean").to.be.a("boolean");
  expect(data.lowStock).to.eq(expected.lowStock === "true");
});

Then("a follow-up Admin lookup returns the same values and JSON types", () => {
  const created = context.get("plant");
  plantApi.getPlant(context.adminToken, created.id).then((res) => {
    expect(res.status).to.eq(200);
    Object.keys(created).forEach((field) => {
      expect(res.body.data[field], `GET ${field}`).to.eq(created[field]);
      expect(typeof res.body.data[field], `type of ${field}`).to.eq(typeof created[field]);
    });
  });
});

Then("a follow-up Admin lookup returns numeric price {float} and integer quantity {int}", (price, quantity) => {
  plantApi.getPlant(context.adminToken, context.get("plant").id).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.price, "price is a JSON number, not a string").to.be.a("number");
    expect(res.body.data.price).to.eq(price);
    expect(Number.isInteger(res.body.data.quantity), "quantity is a JSON integer").to.eq(true);
    expect(res.body.data.quantity).to.eq(quantity);
  });
});

Then("no plant with that name exists after the request", () => {
  const name = context.get("plantName");
  plantApi.searchPlants(context.adminToken, name).then((res) => {
    expect(res.status).to.eq(200);
    const names = res.body.data.content.map((p) => p.name.toLowerCase());
    expect(names, `plants found for "${name}"`).to.not.include(name.toLowerCase());
  });
});

Then("the plant count is unchanged", () => {
  plantApi.countPlants(context.adminToken).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.totalElements).to.eq(context.get("plantCount"));
  });
});

Then("the updated plant keeps its id and shows these values", (dataTable) => {
  const expected = dataTable.hashes()[0];
  const { main, sub } = context.get("fixtureCategory");
  const plant = context.get("plant");
  const data = context.lastResponse.body.data;
  expect(data.id).to.eq(plant.id);
  expect(data.name).to.eq(plant.name);
  expect(data.categoryId).to.eq(sub.id);
  expect(data.parentCategoryId).to.eq(main.id);
  expect(data.price, "price is a JSON number").to.be.a("number");
  expect(data.price).to.eq(Number(expected.price));
  expect(data.quantity).to.eq(Number(expected.quantity));
  expect(data.lowStock).to.eq(expected.lowStock === "true");
});

Then("a Guest sees price {float} for that plant in the public details and the public catalog", (price) => {
  const plant = context.get("plant");
  plantApi.getPublicPlant(plant.id).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.price).to.eq(price);
  });
  plantApi.searchPublicPlants(plant.name).then((res) => {
    expect(res.status).to.eq(200);
    const item = res.body.data.content.find((p) => p.id === plant.id);
    expect(item, `catalog entry for plant ${plant.id}`).to.not.eq(undefined);
    expect(item.price).to.eq(price);
  });
});

// Sub-category list API

Given(
  "main category {string} has sub-categories {string} and {string} and main category {string} has sub-category {string}",
  (mainA, subA1, subA2, mainB, subB) => {
    seedSubCategoryLayout([
      { main: mainA, subs: [subA1, subA2] },
      { main: mainB, subs: [subB] },
    ]);
  }
);

When("the Admin lists the sub-categories through the plant API", () => {
  plantApi.listSubCategories(context.adminToken).then((res) => {
    context.lastResponse = res;
  });
});

Then(
  "the new sub-categories appear sorted by parent name and then name with id, name, parentId and parentName",
  () => {
    const list = context.lastResponse.body.data;
    expect(list).to.be.an("array");
    const expected = context.get("expectedSubs");
    const mine = list.filter((item) => expected.some((e) => e.id === item.id));
    const wantedOrder = [...expected].sort(
      (a, b) => a.parentName.localeCompare(b.parentName) || a.name.localeCompare(b.name)
    );
    expect(mine, "the three new sub-categories in list order").to.deep.eq(wantedOrder);
    mine.forEach((item) => expect(Object.keys(item).sort()).to.deep.eq(["id", "name", "parentId", "parentName"]));
  }
);

Then("the whole list is ordered by parent name then name and holds no main category", () => {
  const list = context.lastResponse.body.data;
  const keys = list.map((item) => `${item.parentName.toLowerCase()}\u0000${item.name.toLowerCase()}`);
  expect(keys, "list order").to.deep.eq([...keys].sort());
  const ids = list.map((item) => item.id);
  context.get("mainIds").forEach((mainId) => expect(ids, `main category ${mainId}`).to.not.include(mainId));
  list.forEach((item) => expect(item.parentId, `${item.name} has a parent`).to.not.eq(null));
});

// Buy Plant API

When("the Client requests the buy-info of that plant", () => {
  plantApi.getBuyInfo(context.clientToken, context.get("plant").id).then((res) => {
    context.lastResponse = res;
  });
});

When("a Guest requests the buy-info of that plant without an Authorization header", () => {
  plantApi.getBuyInfo(undefined, context.get("plant").id).then((res) => {
    context.lastResponse = res;
  });
});

When("the Client purchases {int} of that plant through the purchase API", (quantity) => {
  plantApi.purchase(context.clientToken, context.get("plant").id, quantity).then((res) => {
    context.lastResponse = res;
  });
});

When("the Admin posts a purchase of {int} of that plant to the Client purchase endpoint", (quantity) => {
  plantApi.purchase(context.adminToken, context.get("plant").id, quantity).then((res) => {
    context.lastResponse = res;
  });
});

When("the Client posts the truncated JSON {string} to the purchase endpoint", (text) => {
  plantApi.purchaseWithRawBody(context.clientToken, text).then((res) => {
    context.lastResponse = res;
  });
});

Then("the buy-info shows that plant with these values", (dataTable) => {
  const expected = dataTable.hashes()[0];
  const plant = context.get("plant");
  const res = context.lastResponse;
  expect(res.headers["content-type"]).to.include("application/json");
  expect(res.body.success).to.eq(true);
  expect(res.body.message).to.eq("Purchase details retrieved successfully");
  expect(res.body.data.plantId).to.eq(plant.id);
  expect(res.body.data.plantName).to.eq(plant.name);
  expect(res.body.data.unitPrice).to.eq(Number(expected.unitPrice));
  expect(res.body.data.availableStock).to.eq(Number(expected.availableStock));
  expect(res.body.data.outOfStock).to.eq(expected.outOfStock === "true");
});

Then("the purchase is confirmed with status {int} and these values", (status, dataTable) => {
  const expected = dataTable.hashes()[0];
  const plant = context.get("plant");
  const res = context.lastResponse;
  expect(res.status, "HTTP status").to.eq(status);
  expect(res.headers["content-type"]).to.include("application/json");
  expect(res.body.success).to.eq(true);
  expect(res.body.message).to.eq("Purchase completed successfully.");
  const data = res.body.data;
  expect(Number.isInteger(data.id), "purchase id is an integer").to.eq(true);
  expect(data.plantId).to.eq(plant.id);
  expect(data.plantName).to.eq(plant.name);
  expect(data.quantity).to.eq(Number(expected.quantity));
  expect(data.unitPrice).to.eq(Number(expected.unitPrice));
  expect(data.totalPrice).to.eq(Number(expected.totalPrice));
  expect(data.purchaseDate, "purchaseDate is ISO-8601 UTC").to.match(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/
  );
  context.set("purchase", data);
});

Then("the stock of that plant is {int}", (stock) => {
  plantApi.getBuyInfo(context.clientToken, context.get("plant").id).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.availableStock, "availableStock after the call").to.eq(stock);
  });
});

Then("the purchase appears in the Admin sales list for the Client and in the Client purchase list", () => {
  const purchase = context.get("purchase");
  Config.clientCredentials().then(({ username }) => {
    plantApi.listSales(context.adminToken, { search: purchase.plantName, size: 100 }).then((res) => {
      expect(res.status).to.eq(200);
      const sale = res.body.data.content.find((s) => s.id === purchase.id);
      expect(sale, `sale ${purchase.id}`).to.not.eq(undefined);
      expect(sale.customer).to.eq(username);
    });
  });
  plantApi.listPurchases(context.clientToken, { size: 100 }).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.content.map((p) => p.id), "purchase ids").to.include(purchase.id);
  });
});

Then("the stock of that plant is still {int} and the number of Client purchases is unchanged", (stock) => {
  plantApi.getBuyInfo(context.clientToken, context.get("plant").id).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.availableStock, "availableStock").to.eq(stock);
  });
  plantApi.listPurchases(context.clientToken, { size: 1 }).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.totalElements, "purchases totalElements").to.eq(context.get("purchaseCount"));
  });
});

Then("the number of Client purchases is unchanged", () => {
  plantApi.listPurchases(context.clientToken, { size: 1 }).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.totalElements, "purchases totalElements").to.eq(context.get("purchaseCount"));
  });
});

Then("the Admin sees that plant still has quantity {int} and the number of Admin sales is unchanged", (quantity) => {
  plantApi.getPlant(context.adminToken, context.get("plant").id).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.quantity).to.eq(quantity);
  });
  plantApi.listSales(context.adminToken, { size: 1 }).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.totalElements, "sales totalElements").to.eq(context.get("salesCount"));
  });
});

// Add / Edit Plant UI

function addPlantOnForm({ name, price, quantity }) {
  const savedName = name.trim();
  context.set("submittedName", savedName);
  trackPlantName(savedName);
  adminPlantFormPage.openAdd();
  adminPlantFormPage.fillForm({
    name,
    category: context.get("fixtureCategory").sub.name,
    price,
    quantity,
  });
  adminPlantFormPage.save();
}

When("the Admin opens the Add Plant form", () => {
  adminPlantFormPage.openAdd();
});

When(
  "the Admin adds a plant on the Add Plant form with a {int}-character name, the fixture sub-category, price {string} and quantity {string}",
  (length, price, quantity) => {
    addPlantOnForm({ name: randChars(length), price, quantity });
  }
);

When(
  "the Admin adds a plant on the Add Plant form with a {int}-character name padded with outer spaces, the fixture sub-category, price {string} and quantity {string}",
  (length, price, quantity) => {
    addPlantOnForm({ name: ` ${randChars(length)} `, price, quantity });
  }
);

When(
  "the Admin adds a plant on the Add Plant form with a new name, the fixture sub-category, price {string} and quantity {string}",
  (price, quantity) => {
    addPlantOnForm({ name: uniquePlantName("Form Plant"), price, quantity });
  }
);

When(
  "the Admin adds a plant on the Add Plant form with the existing plant name in a different letter case, the fixture sub-category, price {string} and quantity {string}",
  (price, quantity) => {
    addPlantOnForm({ name: swapCase(context.get("plant").name), price, quantity });
  }
);

When("the Admin opens the Edit Plant form of that plant", () => {
  adminPlantFormPage.openEdit(context.get("plant").id);
});

When("the Admin changes the Price to {string} and clicks Cancel", (price) => {
  adminPlantFormPage.setPrice(price);
  adminPlantFormPage.cancel();
});

When("the Admin opens the Edit Plant form of a non-existent plant", () => {
  adminPlantFormPage.openEditExpectingNotFound(unusedPlantId());
});

Then("the plant form {word} field shows the red error {string}", (field, message) => {
  adminPlantFormPage.waitForSubmitOutcome();
  adminPlantFormPage.getCurrentPath().then((pathname) => {
    expect(pathname, "the form should stay on Add Plant instead of saving").to.eq("/admin/plants/add");
  });
  adminPlantFormPage.getFieldErrorDetails(field.toLowerCase()).then((details) => {
    expect(details.visible, `${field} error should be visible`).to.eq(true);
    expect(isRedRgb(details.color), `${field} error should be red, got ${details.color}`).to.eq(true);
    expect(details.text).to.eq(message);
  });
});

Then("the Add Plant form stays open and the submitted plant is not saved", () => {
  const name = context.get("submittedName");
  adminPlantFormPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/admin/plants/add");
  });
  plantApi.searchPlants(context.adminToken, name).then((res) => {
    expect(res.status).to.eq(200);
    const names = res.body.data.content.map((p) => p.name.toLowerCase());
    expect(names, `plants found for "${name}"`).to.not.include(name.toLowerCase());
  });
});

Then("the Category dropdown lists the fixture sub-category and only sub-categories, not its main category", () => {
  const { main, sub } = context.get("fixtureCategory");
  plantApi.listSubCategories(context.adminToken).then((res) => {
    const subCategoryIds = res.body.data.map((item) => String(item.id));
    adminPlantFormPage.getCategoryOptions().then((options) => {
      const selectable = options.filter((o) => o.value !== "");
      const labels = selectable.map((o) => o.text);
      expect(labels, "selectable options").to.include(sub.name);
      expect(labels, "selectable options").to.not.include(main.name);
      selectable.forEach((o) => expect(subCategoryIds, `option "${o.text}"`).to.include(o.value));
    });
  });
});

Then("the Admin is taken to the plants list with the message {string}", (message) => {
  adminPlantFormPage.waitForPlantsListRedirect();
  adminPlantsPage.getAlertText().then((text) => {
    expect(text).to.contain(message);
  });
});

Then("the plants list shows the trimmed plant name with price {string}", (price) => {
  const name = context.get("submittedName");
  adminPlantsPage.searchFor(name);
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    const row = rows.find((r) => r.name === name);
    expect(row, `list row named exactly "${name}"`).to.not.eq(undefined);
    expect(row.price).to.eq(price);
  });
});

Then("the saved plant name has {int} characters and no outer spaces", (length) => {
  const name = context.get("submittedName");
  plantApi.searchPlants(context.adminToken, name).then((res) => {
    const saved = res.body.data.content.find((p) => p.name.toLowerCase() === name.toLowerCase());
    expect(saved, "saved plant").to.not.eq(undefined);
    expect(saved.name).to.eq(saved.name.trim());
    expect(saved.name).to.have.length(length);
  });
});

Then("only one plant with that name exists", () => {
  const name = context.get("plant").name;
  plantApi.searchPlants(context.adminToken, name).then((res) => {
    expect(res.status).to.eq(200);
    const same = res.body.data.content.filter((p) => p.name.toLowerCase() === name.toLowerCase());
    expect(same, `plants named like "${name}"`).to.have.length(1);
  });
});

Then("the Admin is taken to the plants list", () => {
  adminPlantFormPage.waitForPlantsListRedirect();
  adminPlantFormPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/admin/plants");
  });
});

Then("reopening the Edit Plant form of that plant shows Price {string}", (price) => {
  adminPlantFormPage.openEdit(context.get("plant").id);
  adminPlantFormPage.getPriceValue().then((value) => {
    expect(value).to.eq(price);
  });
});

Then("the plant form page shows {string} with a {string} button back to the plant list", (message, button) => {
  adminPlantFormPage.getNotFoundDetails().then((details) => {
    expect(details.message).to.eq(message);
    expect(details.buttonText).to.contain(button);
    expect(details.buttonHref).to.eq("/admin/plants");
    expect(details.formVisible, "plant form is hidden").to.eq(false);
  });
});

// Buy Plant UI

Given("the Client has entered Quantity {string} on the Buy page of that plant", (quantity) => {
  clientBuyPlantPage.open(context.get("plant").id);
  clientBuyPlantPage.setQuantity(quantity);
});

When("the Client opens the Buy page of that plant", () => {
  clientBuyPlantPage.open(context.get("plant").id);
});

When("the Client opens the Buy page of a non-existent plant", () => {
  clientBuyPlantPage.openExpectingNotFound(unusedPlantId());
});

When("the Client sets the Buy page Quantity to {string}", (quantity) => {
  clientBuyPlantPage.setQuantity(quantity);
});

When("the Client submits Quantity {string} on the Buy page of that plant", (quantity) => {
  clientBuyPlantPage.open(context.get("plant").id);
  clientBuyPlantPage.setQuantity(quantity);
  clientBuyPlantPage.confirmPurchase();
});

When("the Client clicks Cancel on the Buy page", () => {
  clientBuyPlantPage.cancelPurchase();
});

When("the Client confirms the purchase after the Admin sells {int} of that plant in another session", (quantity) => {
  fixtureApi.createSale(context.adminToken, context.get("plant").id, quantity).then((res) => {
    expect(res.status, "fixture sale").to.eq(201);
    clientBuyPlantPage.confirmPurchase();
  });
});

When("the Client confirms Quantity {string} on the Buy page while the purchase request is held", (quantity) => {
  clientBuyPlantPage.open(context.get("plant").id);
  clientBuyPlantPage.setQuantity(quantity);
  clientBuyPlantPage.confirmPurchaseHoldingRequest();
});

When("the held purchase request is released", () => {
  clientBuyPlantPage.releaseHeldPurchase();
});

Then(
  "the Buy page shows that plant's name, unit price {string} and available stock {string}, with Quantity {string} and Total Price {string}",
  (price, stock, quantity, total) => {
    clientBuyPlantPage.getPlantName().then((name) => {
      expect(name).to.eq(context.get("plant").name);
    });
    clientBuyPlantPage.getUnitPrice().then((text) => {
      expect(text).to.eq(price);
    });
    clientBuyPlantPage.getAvailableStock().then((text) => {
      expect(text).to.eq(stock);
    });
    clientBuyPlantPage.getQuantityValue().then((value) => {
      expect(value).to.eq(quantity);
    });
    clientBuyPlantPage.getTotalPrice().then((text) => {
      expect(text).to.eq(total);
    });
  }
);

Then("the Buy page Total Price shows {string}", (total) => {
  clientBuyPlantPage.getTotalPrice().then((text) => {
    expect(text).to.eq(total);
  });
});

Then("the Buy page shows the out-of-stock message {string} and Confirm Purchase is disabled", (message) => {
  clientBuyPlantPage.getOutOfStockDetails().then((details) => {
    expect(details.text).to.contain(message);
  });
  clientBuyPlantPage.isConfirmDisabled().then((disabled) => {
    expect(disabled, "Confirm Purchase is disabled").to.eq(true);
  });
});

Then("the out-of-stock message is a yellow banner inside the card", () => {
  clientBuyPlantPage.getOutOfStockDetails().then((details) => {
    expect(details.isYellowAlert, "yellow alert banner").to.eq(true);
    expect(details.insideCard, "banner is inside the card").to.eq(true);
  });
});

Then("the Buy page Quantity field shows the red error {string}", (message) => {
  clientBuyPlantPage.getQuantityErrorDetails().then((details) => {
    expect(details.visible, "Quantity error should be visible").to.eq(true);
    expect(isRedRgb(details.color), `Quantity error should be red, got ${details.color}`).to.eq(true);
    expect(details.text).to.eq(message);
  });
});

Then("after reloading, the Buy page shows available stock {string}", (stock) => {
  clientBuyPlantPage.reload();
  clientBuyPlantPage.getAvailableStock().then((text) => {
    expect(text).to.eq(stock);
  });
});

Then(
  "the Buy page stays open with the message {string} and shows available stock {string} after reloading",
  (message, stock) => {
    const plantId = context.get("plant").id;
    clientBuyPlantPage.getVisibleMessages().then((messages) => {
      expect(messages.join(" | ")).to.contain(message);
    });
    clientBuyPlantPage.getCurrentPath().then((pathname) => {
      expect(pathname).to.eq(`/client/plants/${plantId}/buy`);
    });
    clientBuyPlantPage.reload();
    clientBuyPlantPage.getAvailableStock().then((text) => {
      expect(text).to.eq(stock);
    });
  }
);

Then("the Buy page of that plant shows available stock {string}", (stock) => {
  clientBuyPlantPage.open(context.get("plant").id);
  clientBuyPlantPage.getAvailableStock().then((text) => {
    expect(text).to.eq(stock);
  });
});

Then("the Buy page of that plant shows available stock {string} and no sale was recorded", (stock) => {
  clientBuyPlantPage.open(context.get("plant").id);
  clientBuyPlantPage.getAvailableStock().then((text) => {
    expect(text).to.eq(stock);
  });
  salesOfThatPlant().then((sales) => {
    expect(sales, "sales of that plant").to.have.length(0);
  });
});

Then("the Client is taken to the Plant Details page of that plant", () => {
  const plantId = context.get("plant").id;
  clientBuyPlantPage.waitForPlantDetailsRedirect(plantId);
  clientBuyPlantPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq(`/client/plants/${plantId}`);
  });
});

Then(
  "the Buy page shows {string} with the hint {string} and a {string} button to the catalog",
  (message, hint, button) => {
    clientBuyPlantPage.getNotFoundDetails().then((details) => {
      expect(details.message).to.eq(message);
      expect(details.panelText).to.contain(hint);
      expect(details.buttonText).to.contain(button);
      expect(details.buttonHref).to.eq("/client/plants");
    });
  }
);

Then("the Admin sales list shows {int} sale(s) of that plant", (count) => {
  salesOfThatPlant().then((sales) => {
    expect(sales, "sales of that plant").to.have.length(count);
  });
});

Then("the Admin sales list shows one sale of that plant with these values", (dataTable) => {
  const expected = dataTable.hashes()[0];
  salesOfThatPlant().then((sales) => {
    expect(sales, "sales of that plant").to.have.length(1);
    expect(sales[0].quantity).to.eq(Number(expected.quantity));
    expect(sales[0].unitPrice).to.eq(Number(expected.unitPrice));
    expect(sales[0].totalPrice).to.eq(Number(expected.totalPrice));
  });
});

Then("the plant stock is {int}", (stock) => {
  plantApi.getPlant(context.adminToken, context.get("plant").id).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.quantity, "plant quantity").to.eq(stock);
  });
});

Then("the plant stock is {int} and the Admin sales list shows {int} sale(s) of that plant", (stock, count) => {
  plantApi.getPlant(context.adminToken, context.get("plant").id).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.quantity, "plant quantity").to.eq(stock);
  });
  salesOfThatPlant().then((sales) => {
    expect(sales, "sales of that plant").to.have.length(count);
  });
});

Then("Confirm Purchase stays disabled while the request is held", () => {
  clientBuyPlantPage.isConfirmDisabled().then((disabled) => {
    expect(disabled, "Confirm Purchase is disabled").to.eq(true);
  });
});

// BUY-UI-06: the signed-in Client presses Confirm on the real page while the second Client's
// purchase request goes out in the same JavaScript tick (see ClientBuyPlantPage)

When("both Clients confirm purchasing the last item at the same moment", () => {
  const plant = context.get("plant");
  const otherRequest = plantApi.purchaseRequestSpec(context.get("secondClientToken"), plant.id, 1);
  clientBuyPlantPage.open(plant.id);
  clientBuyPlantPage.confirmWhileOtherClientBuys(otherRequest).then((second) => {
    context.set("secondResult", second);
    clientBuyPlantPage.waitForPurchaseOutcome().then((reachedPurchases) => {
      context.set("firstSucceeded", reachedPurchases);
    });
  });
});

Then("exactly one of the two purchases succeeds and the other Client is told {string}", (message) => {
  const firstSucceeded = context.get("firstSucceeded");
  const second = context.get("secondResult");
  const successes = [firstSucceeded, second.status === 201].filter(Boolean).length;
  expect(successes, `purchases that succeeded (first Client: ${firstSucceeded}, second Client: HTTP ${second.status})`).to.eq(1);

  if (firstSucceeded) {
    expect(second.status).to.eq(409);
    expect(second.body.message).to.eq(message);
    clientBuyPlantPage.getPageAlertText().then((text) => {
      expect(text).to.contain("Purchase completed successfully.");
    });
  } else {
    clientBuyPlantPage.getVisibleMessages().then((messages) => {
      expect(messages.join(" | ")).to.contain(message);
    });
  }
});

Then(
  "the Buy page of that plant shows the out-of-stock banner and stock {string} with {int} sale(s) in the Admin sales list",
  (stock, count) => {
    clientBuyPlantPage.open(context.get("plant").id);
    clientBuyPlantPage.getAvailableStock().then((text) => {
      expect(text).to.eq(stock);
    });
    clientBuyPlantPage.getOutOfStockDetails().then((details) => {
      expect(details.text).to.contain("This plant is out of stock");
    });
    clientBuyPlantPage.isConfirmDisabled().then((disabled) => {
      expect(disabled, "Confirm Purchase is disabled").to.eq(true);
    });
    salesOfThatPlant().then((sales) => {
      expect(sales, "sales of that plant").to.have.length(count);
    });
  }
);
