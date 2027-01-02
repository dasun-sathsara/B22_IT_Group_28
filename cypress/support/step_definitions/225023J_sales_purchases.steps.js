import { Given, Then, When } from "@badeball/cypress-cucumber-preprocessor";
import { plantListApi } from "../../api/PlantListApi";
import { purchaseApi, saleApi, salesInventoryApi } from "../../api/SaleApi";
import { adminPlantsPage } from "../../pages/AdminPlantsPage";
import { adminSalesPage, adminSellPlantPage } from "../../pages/AdminSalesPage";
import { clientPurchasesPage, salesGuestCatalogPage } from "../../pages/ClientPurchasesPage";
import { context } from "../context";
import {
  addAdminSale, addClientPurchase, cleanSalesFixtures, createSalesClient, createSalesInventory, createSalesPlant,
  rememberSale, removePurchaseFixtures, salesClient, seedAdminSales, seedPurchaseCount, seedPurchases,
  signInSalesClient, updateSalesPlant,
} from "../salesPurchasesFixtures";

const adminToken = () => context.adminToken;
const targetPlant = () => context.get("saleTargetPlant");
const targetSale = () => context.get("saleTarget");
const purchases = () => context.get("salePurchases");
const ids = (rows) => rows.map(({ id }) => id);
const money = (value) => Number(value).toFixed(2);
const colomboDate = (timestamp) => new Date(timestamp).toLocaleString("en-GB", {
  timeZone: "Asia/Colombo", day: "2-digit", month: "short", year: "numeric",
  hour: "2-digit", minute: "2-digit", hour12: false,
});

afterEach(cleanSalesFixtures);

function jsonResponse(response, status, message) {
  expect(response.status, message).to.eq(status);
  expect(response.headers["content-type"]).to.include("application/json");
  expect(response.body).to.include({ success: status < 400, message });
  return response.body;
}

function salesPage(response = context.lastResponse) {
  return jsonResponse(response, 200, "Sales retrieved successfully").data;
}

function purchasePage(response = context.lastResponse) {
  return jsonResponse(response, 200, "Purchases retrieved successfully").data;
}

function recordResponse(response) {
  context.lastResponse = response;
}

function readStock() {
  return plantListApi.getPlant(adminToken(), targetPlant().id).then((response) => {
    expect(response.status, "read fixture plant inventory").to.eq(200);
    return response.body.data.quantity;
  });
}

function expectPage(page, number, size, total, pages) {
  expect(page).to.include({
    page: number, size, totalElements: total, totalPages: pages, first: number === 1, last: number >= pages,
  });
}

function expectPersistedTimestamp(actual, receipt) {
  expect(actual).to.match(/^\d{4}-\d{2}-\d{2}T.*Z$/);
  expect(Date.parse(actual), "persisted receipt timestamp").to.be.closeTo(Date.parse(receipt), 1);
}

function expectPersistedRows(actual, receipts, dateField) {
  expect(ids(actual)).to.deep.eq(ids(receipts));
  actual.forEach(({ [dateField]: timestamp, ...fields }, index) => {
    const { [dateField]: receiptTime, ...receiptFields } = receipts[index];
    expect(fields).to.deep.eq(receiptFields);
    expectPersistedTimestamp(timestamp, receiptTime);
  });
}

function expectSaleRow(row, sale) {
  expect(row).to.include({
    id: sale.id, plant: sale.plantName, quantity: sale.quantity,
    total: money(sale.totalPrice), customer: sale.customer,
  });
  expectPersistedTimestamp(row.timestamp, sale.soldDate);
  expect(row.date).to.eq(colomboDate(sale.soldDate));
}

Given("a sales fixture plant {string} priced at {float} with stock {int}", (name, price, stock) =>
  createSalesPlant(name, price, stock).then((plant) => context.set("saleTargetPlant", plant))
);

Given("these sales inventory fixtures", (table) =>
  createSalesInventory(table.hashes()).then((inventory) => context.set("saleInventory", inventory))
);

Given("these Admin sales in creation order", (table) =>
  seedAdminSales(table.hashes()).then((sales) => context.set("saleList", sales))
);

const colomboCalendarDay = (offsetDays = 0) => {
  const date = new Date(Date.now() + offsetDays * 86400000);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(date).map(({ type, value }) => [type, value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
};

Given("two fresh Admin sales exist for Colombo calendar boundary filtering", () =>
  seedAdminSales([
    { plant: "Date Plant 1", price: 12.50, quantity: 1 },
    { plant: "Date Plant 2", price: 12.50, quantity: 1 },
  ]).then((sales) => context.set("saleList", sales))
);

Given("one Admin sale and two Client fixture purchases", () =>
  seedAdminSales([{ plant: "Admin fixture", price: 12.50, quantity: 1 }]).then(([adminSale]) => {
    context.set("saleExcludedAdminId", adminSale.id);
    return createSalesPlant("Sale Plant 2", 12.50, 6).then((olderPlant) =>
      addPurchaseForFilter(olderPlant).then((older) =>
        createSalesPlant("Sale Plant 1", 12.50, 6).then((newerPlant) =>
          addPurchaseForFilter(newerPlant).then((newer) => context.set("saleList", [newer, older]))
        )
      )
    );
  })
);

Given("an Admin sale and a Client purchase for customer search", () =>
  seedAdminSales([{ plant: "Customer search", price: 12.50, quantity: 1 }]).then(([sale]) => {
    context.set("saleTarget", sale);
    return seedPurchases([{ plant: "Client fern", price: 12.50, quantity: 1 }]).then(([purchase]) => {
      context.set("saleExcludedClientId", purchase.id);
    });
  })
);

Given("a new Client fixture without purchases", () => salesClient());

Given("these purchase fixtures for one Client", (table) =>
  seedPurchases(table.hashes()).then((rows) => context.set("salePurchases", rows))
);

Given("a different Client purchased {int} units of {string} at {float} each", (quantity, name, price) =>
  createSalesPlant(name, price, quantity + 5).then((plant) =>
    createSalesClient().then((otherClient) => addClientPurchase(otherClient, plant, quantity))
  ).then((receipt) => context.set("otherClientPurchaseId", receipt.id))
);

Given("a Client fixture with {int} purchase(s)", (count) =>
  seedPurchaseCount(count).then((rows) => context.set("salePurchases", rows))
);

Given("a Client purchase of {int} units and another purchase to keep", (quantity) =>
  seedPurchases([{ plant: "Keep purchase", price: 10, quantity: 1 }]).then(([keep]) => {
    context.set("saleKeep", keep);
    return buyTarget("Delete purchase", 12.50, quantity, 7);
  })
);

Given("the sale fixture inventory has {int} units remaining", (remaining) =>
  updateSalesPlant(targetPlant(), { quantity: remaining }).then((plant) => {
    expect(plant.quantity).to.eq(remaining);
  })
);

Given("a Client purchased {int} fixture units at {float} before the current price became {float}", (quantity, price, current) =>
  buyTarget("History UI", price, quantity, 8).then(() =>
    updateSalesPlant(targetPlant(), { price: String(current) }).then((plant) => {
      expect(plant.price).to.eq(current);
    })
  )
);

Given("an Admin sale of {int} {string} units with {int} remaining", (quantity, name, remaining) =>
  createSalesPlant(name, 12.50, quantity + remaining).then((plant) => {
    context.set("saleTargetPlant", plant);
    return addAdminSale(plant, quantity).then((sale) => context.set("saleTarget", sale));
  })
);

Given("a Client buys {int} units of {string} priced at {float} from {int} in stock", (quantity, name, price, stock) =>
  buyTarget(name, price, quantity, stock).then(() => readStock().then((remaining) =>
    context.set("saleAfterPurchaseStock", remaining)
  ))
);

When("the Admin records a sale of {int} fixture units", (quantity) =>
  saleApi.create(adminToken(), { plantId: targetPlant().id, quantity }).then((response) => {
    recordResponse(response);
    if (response.status === 201) context.set("saleTarget", rememberSale(response.body.data));
  })
);

When("the Admin attempts a sale of {int} units with the fixture plant {word}", (quantity, plant) =>
  saleApi.list(adminToken()).then((response) => {
    context.set("saleBaselineCount", salesPage(response).totalElements);
    const body = plant === "omitted" ? { quantity } : { quantity, plantId: targetPlant().id };
    return saleApi.create(adminToken(), body).then(recordResponse);
  })
);

When("the Admin lists sales for Client customers", () =>
  saleApi.list(adminToken(), { customerType: "CLIENT" }).then(recordResponse)
);

When("the Admin filters sales across today, yesterday, and tomorrow in Colombo time", () => {
  const today = colomboCalendarDay(0);
  const yesterday = colomboCalendarDay(-1);
  const tomorrow = colomboCalendarDay(1);
  return saleApi.list(adminToken(), { soldFrom: today, soldTo: today, size: 100 }).then((inclusive) => {
    recordResponse(inclusive);
    context.set("saleBoundaryInclusive", inclusive);
    return saleApi.list(adminToken(), { soldFrom: yesterday, soldTo: yesterday, size: 100 }).then((before) => {
      context.set("saleBoundaryBefore", before);
      return saleApi.list(adminToken(), { soldFrom: tomorrow, soldTo: tomorrow, size: 100 }).then((after) => {
        context.set("saleBoundaryAfter", after);
      });
    });
  });
});

When("the Admin lists sales from {string} through {string}", (soldFrom, soldTo) =>
  saleApi.list(adminToken(), { soldFrom, soldTo }).then(recordResponse)
);

When("the Admin lists sales from {string}", (soldFrom) =>
  saleApi.list(adminToken(), { soldFrom }).then(recordResponse)
);

When("the Admin deletes the Client fixture sale through the API", () =>
  saleApi.remove(adminToken(), targetSale().id).then(recordResponse)
);

When("the Admin deletes the nonexistent sale {int}", (id) =>
  saleApi.remove(adminToken(), id).then(recordResponse)
);

When("the Admin lists the in-stock sale plants", () =>
  salesInventoryApi.inStock(adminToken()).then(recordResponse)
);

When("the Client requests purchase page {int} with size {int}", (page, size) =>
  salesClient().then(({ token }) => purchaseApi.list(token, { page, size }).then(recordResponse))
);

When("the Client requests size {int} sorted by {string} ascending", (size, sortBy) =>
  salesClient().then(({ token }) => purchaseApi.list(token, { size, sortBy, sortDir: "asc" }).then(recordResponse))
);

When("the Admin requests Client purchase page {int}", (page) =>
  purchaseApi.list(adminToken(), { page }).then(recordResponse)
);

Then("the sale is created with these values", (table) => {
  const [{ quantity, unitPrice, totalPrice, customer, customerType }] = table.hashes();
  const { data } = jsonResponse(context.lastResponse, 201, "Sale completed successfully");
  expect(data).to.deep.eq({
    id: targetSale().id, plantId: targetPlant().id, plantName: targetPlant().name,
    quantity: Number(quantity), unitPrice: Number(unitPrice), totalPrice: Number(totalPrice),
    customer, customerType, customerId: null, soldDate: data.soldDate,
  });
  expect(data.id).to.be.a("number").and.satisfy(Number.isInteger);
  expect(data.soldDate).to.match(/^\d{4}-\d{2}-\d{2}T.*Z$/);
});

Then("the recorded sale can be retrieved and the fixture stock is {int}", (quantity) => {
  readStock().then((stock) => expect(stock).to.eq(quantity));
  return saleApi.list(adminToken(), { customerType: "ADMIN", search: targetPlant().name }).then((response) => {
    expectPersistedRows(salesPage(response).content, [targetSale()], "soldDate");
  });
});

Then("the sales API rejects the {word} field with {string}", (field, message) => {
  const body = jsonResponse(context.lastResponse, 400, "Validation failed");
  expect(body.errors).to.deep.eq({ [field]: message });
});

Then("the sales count and fixture stock of {int} remain unchanged", (quantity) => {
  readStock().then((stock) => expect(stock).to.eq(quantity));
  return saleApi.list(adminToken()).then((response) => {
    expect(salesPage(response).totalElements).to.eq(context.get("saleBaselineCount"));
  });
});

Then("the two Client sales are returned newest first with their customer details", () => {
  const page = salesPage();
  const [newer, older] = context.get("saleList");
  const expectedIds = new Set([newer.id, older.id]);
  expect(page.content.length).to.be.at.least(2);
  page.content.forEach((row) => expect(row.customerType).to.eq("CLIENT"));
  expect(ids(page.content)).not.to.include(context.get("saleExcludedAdminId"));
  const matched = page.content.filter(({ id }) => expectedIds.has(id));
  expectPersistedRows(matched, [newer, older], "soldDate");
  expect(Date.parse(matched[0].soldDate)).to.be.at.least(Date.parse(matched[1].soldDate));
});

Then("the inclusive Colombo date filter returns both sales newest first and outside days exclude them", () => {
  const [first, second] = context.get("saleList");
  const fixtureIds = new Set([first.id, second.id]);
  const inclusivePage = salesPage(context.get("saleBoundaryInclusive"));
  const matched = inclusivePage.content.filter(({ id }) => fixtureIds.has(id));
  expectPersistedRows(matched, [second, first], "soldDate");

  const beforeIds = ids(salesPage(context.get("saleBoundaryBefore")).content);
  const afterIds = ids(salesPage(context.get("saleBoundaryAfter")).content);
  expect(beforeIds).not.to.include(first.id).and.not.to.include(second.id);
  expect(afterIds).not.to.include(first.id).and.not.to.include(second.id);
});

Then("the sales API returns error {int} with message {string}", (status, message) => {
  const body = jsonResponse(context.lastResponse, status, message);
  expect(body).to.deep.eq({ success: false, message });
});

Then("the sale deletion succeeds", () => {
  expect(jsonResponse(context.lastResponse, 200, "Sale deleted successfully")).to.deep.eq({
    success: true, message: "Sale deleted successfully",
  });
});

Then("the deleted purchase is absent, the other remains, and fixture stock is {int}", (quantity) => {
  readStock().then((stock) => expect(stock).to.eq(quantity));
  return salesClient().then(({ token }) => purchaseApi.list(token, { size: 100 }).then((response) => {
    const history = ids(purchasePage(response).content);
    expect(history).to.include(context.get("saleKeep").id);
    expect(history).not.to.include(targetSale().id);
  }));
});

Then("only the two stocked fixture plants are listed in name order with their stock labels", () => {
  const { data } = jsonResponse(context.lastResponse, 200, "In-stock plants retrieved successfully");
  const [zinnia, aloe, empty] = context.get("saleInventory");
  const fixtureIds = new Set([aloe.id, zinnia.id, empty.id]);
  data.forEach((item) => {
    expect(item.quantity, `in-stock plant ${item.name} must have quantity > 0`).to.be.greaterThan(0);
    expect(item.label).to.eq(`${item.name} (Stock: ${item.quantity})`);
  });
  const lowerNames = data.map(({ name }) => name.toLowerCase());
  expect(lowerNames, "in-stock plants must be sorted ascending by name").to.deep.eq([...lowerNames].sort());
  const fixtureRows = data.filter(({ id }) => fixtureIds.has(id));
  expect(fixtureRows).to.deep.eq([aloe, zinnia].map(({ id, name, price, quantity }) => ({
    id, name, price, quantity, label: `${name} (Stock: ${quantity})`,
  })));
});

Then("the purchase response contains only the fixture Client's receipt", () => {
  const page = purchasePage();
  expect(ids(page.content), "purchase API must exclude the other Client's receipt")
    .not.to.include(context.get("otherClientPurchaseId"));
  expectPage(page, 1, 20, 1, 1);
  expectPersistedRows(page.content, purchases(), "purchaseDate");
});

Then("the purchase response is empty with page {int}, size {int}, total {int} and {int} pages", (page, size, total, pages) => {
  const response = purchasePage();
  expectPage(response, page, size, total, pages);
  expect(response.content).to.deep.eq([]);
});

Then("the three purchases are ordered by ascending total and ID", () => {
  const page = purchasePage();
  expectPage(page, 1, 100, 3, 1);
  expectPersistedRows(page.content, purchases(), "purchaseDate");
  expect(page.content.map(({ totalPrice }) => totalPrice)).to.deep.eq([8, 8, 15]);
  expect(page.content[0].id).to.be.lessThan(page.content[1].id);
});

Then("the sales API returns a successful sales page", () => {
  expect(salesPage().content).to.be.an("array");
});

When("the Admin opens Sales", () => adminSalesPage.open());
When("the Admin opens Sell Plant", () => adminSellPlantPage.open());

When("the Admin searches Sales for {string}", (term) => {
  adminSalesPage.open();
  return adminSalesPage.searchFor(term);
});

When("the Admin submits a sale for {int} fixture units", (quantity) => {
  adminSellPlantPage.open();
  adminSellPlantPage.prepare(targetPlant().id, quantity);
  return adminSellPlantPage.submitInvalid();
});

When("the Admin completes a sale for {int} fixture unit(s)", (quantity) => {
  adminSellPlantPage.open();
  adminSellPlantPage.prepare(targetPlant().id, quantity);
  return adminSellPlantPage.completeSale().then((response) => {
    expect(response.statusCode, "Admin Sell Plant submission").to.eq(201);
    context.set("saleTarget", rememberSale(response.body.data));
    return adminSalesPage.waitForReturn();
  });
});

When("the Admin cancels deletion of the fixture sale and reloads Sales", () => {
  adminSalesPage.open();
  adminSalesPage.askToDelete(targetSale().id);
  adminSalesPage.deletionPrompt().then((text) => context.set("saleDeletePrompt", text));
  adminSalesPage.cancelDeletion();
  return adminSalesPage.reload();
});

When("the Admin cancels a prepared sale of {int} fixture units", (quantity) => {
  adminSellPlantPage.open();
  adminSellPlantPage.prepare(targetPlant().id, quantity);
  adminSellPlantPage.cancel();
  adminSalesPage.waitForReturn();
  return adminSalesPage.searchFor(targetPlant().name);
});

When("the Admin filters Sales from {string}", (date) => {
  adminSalesPage.open();
  return adminSalesPage.filterFrom(date).then((status) => context.set("saleFilterStatus", status));
});

When("the Admin cancels and then confirms deletion of the Client sale", () => {
  adminSalesPage.open();
  adminSalesPage.askToDelete(targetSale().id);
  adminSalesPage.cancelDeletion();
  adminSalesPage.reload();
  adminSalesPage.rows().then((rows) => context.set("saleCanceledRows", ids(rows)));
  readStock().then((quantity) => context.set("saleCanceledStock", quantity));
  adminSalesPage.askToDelete(targetSale().id);
  adminSalesPage.confirmDeletion();
  adminSalesPage.reload();
  adminSalesPage.rows().then((rows) => context.set("salesAfterDelete", ids(rows)));
  return openPurchases();
});

Then("the fixture sales show their plant, quantity, total, sold date and customer in newest order", () =>
  adminSalesPage.rows().then((rows) => {
    const sales = [...context.get("saleList")].reverse();
    const expectedIds = new Set(ids(sales));
    const matched = rows.filter(({ id }) => expectedIds.has(id));
    expect(ids(matched)).to.deep.eq(ids(sales));
    sales.forEach((sale, index) => expectSaleRow(matched[index], sale));
  })
);

Then("only the expected Admin sale is shown", () =>
  adminSalesPage.rows().then((rows) => {
    expect(ids(rows)).to.include(targetSale().id);
    expect(ids(rows)).not.to.include(context.get("saleExcludedClientId"));
    rows.forEach((row) => expect(row.customer).to.eq("Admin"));
  })
);

Then("the plant options show the stocked fixtures in name order with stock labels", () =>
  adminSellPlantPage.options().then((options) => {
    const [zinnia, aloe, empty] = context.get("saleInventory");
    const aloeLabel = `${aloe.name} (Stock: ${aloe.quantity})`;
    const zinniaLabel = `${zinnia.name} (Stock: ${zinnia.quantity})`;
    expect(options.some((opt) => opt.startsWith(empty.name)), "zero-stock fixture must not appear").to.eq(false);
    const fixtureOptions = options.filter((opt) => opt === aloeLabel || opt === zinniaLabel);
    expect(fixtureOptions).to.deep.eq([aloeLabel, zinniaLabel]);
    const lowerNames = options.map((opt) => opt.replace(/ \(Stock: \d+\)$/, "").toLowerCase());
    expect(lowerNames, "Sell Plant options must be sorted ascending by name").to.deep.eq([...lowerNames].sort());
  })
);

Then("Sell Plant stays open with the visible red error {string}", (message) => {
  adminSellPlantPage.getCurrentPath().then((path) => expect(path.endsWith("/sales/new")).to.eq(true));
  return adminSellPlantPage.quantityError().then((details) => {
    expect(details).to.include({ text: message, visible: true, isInvalid: true });
    const [red, green, blue] = details.color.match(/\d+/g).map(Number);
    expect(red).to.be.greaterThan(green);
    expect(red).to.be.greaterThan(blue);
  });
});

Then("Admin Plants shows {int} fixture units in stock", (stock) => {
  adminPlantsPage.open();
  adminPlantsPage.searchFor(targetPlant().name);
  return adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows.find(({ id }) => id === targetPlant().id)?.quantity).to.eq(String(stock));
  });
});

Then("Sales confirms the completed sale of {int} unit(s) for {string} to Admin", (quantity, total) => {
  adminSalesPage.alert().then((alert) => expect(alert).to.eq("Sale completed successfully"));
  return adminSalesPage.rows().then((rows) => {
    expect(rows.find(({ id }) => id === targetSale().id)).to.include({
      plant: targetPlant().name, customer: "Admin", quantity, total,
    });
  });
});

Then("the confirmation identifies the sale and the sale is retained", () => {
  expect(context.get("saleDeletePrompt")).to.include(targetPlant().name).and.to.include("returned to stock");
  return adminSalesPage.rows().then((rows) => {
    expectSaleRow(rows.find(({ id }) => id === targetSale().id), targetSale());
  });
});

Then("Sales contains no sale for the fixture plant", () =>
  adminSalesPage.rows().then((rows) => expect(rows).to.deep.eq([]))
);

Then("Sales displays {string}", (message) =>
  adminSalesPage.emptyMessage().then((text) => expect(text).to.eq(message))
);

Then("the Guest catalog displays the orange stock badge {string}", (message) => {
  salesGuestCatalogPage.open();
  return salesGuestCatalogPage.findPlant(targetPlant().name).then((badge) =>
    expect(badge).to.deep.eq({ text: message, warning: true })
  );
});

Then("Sales loads successfully for the requested date", () => {
  expect(context.get("saleFilterStatus"), "valid leap-day filter should load Sales").to.eq(200);
});

When("the fixture Client opens My Purchases", () => openPurchases());

When("the fixture Client reviews the first and second purchase pages", () => {
  openPurchases();
  clientPurchasesPage.rows().then((rows) => context.set("salePurchasePageOne", rows));
  return clientPurchasesPage.goTo(2);
});

When("the fixture Client sorts My Purchases by quantity", () => {
  openPurchases();
  return clientPurchasesPage.sortByQuantity();
});

When("the fixture Client sorts My Purchases by total and refreshes", () => {
  openPurchases();
  clientPurchasesPage.sortByTotal();
  return clientPurchasesPage.reload();
});

Then("My Purchases shows only the fixture Client's receipt", () =>
  clientPurchasesPage.rows().then((rows) => {
    const [own] = purchases();
    expect(ids(rows), "My Purchases must exclude the other Client's receipt")
      .not.to.include(context.get("otherClientPurchaseId"));
    expect(ids(rows)).to.deep.eq([own.id]);
    expect(rows[0]).to.include({
      plant: own.plantName, quantity: own.quantity, unitPrice: money(own.unitPrice), total: money(own.totalPrice),
    });
  })
);

Then("My Purchases displays {string}", (expected) =>
  clientPurchasesPage.emptyMessage().then((text) => expect(text).to.eq(expected))
);

Then("the purchase history displays unit price {string} and total {string}", (unitPrice, total) =>
  clientPurchasesPage.rows().then((rows) => {
    expect(rows.find(({ id }) => id === targetSale().id)).to.include({ unitPrice, total });
  })
);

Then("the purchase rows provide plant links and no purchase actions", () =>
  clientPurchasesPage.rows().then((rows) => {
    expect(ids(rows)).to.have.members(ids(purchases()));
    rows.forEach(({ actions, plant }) => expect(actions).to.deep.eq([plant]));
  })
);

Then("the purchase pages contain 10 newer and 5 older distinct purchases", () =>
  clientPurchasesPage.rows().then((second) => {
    const first = context.get("salePurchasePageOne");
    const expected = [...purchases()].reverse();
    expect(ids(first)).to.deep.eq(ids(expected.slice(0, 10)));
    expect(ids(second)).to.deep.eq(ids(expected.slice(10)));
    [...first, ...second].forEach(({ timestamp }, index) =>
      expectPersistedTimestamp(timestamp, expected[index].purchaseDate)
    );
  })
);

Then("the header indicates ascending and the quantities are 2, 4 and 7", () => {
  clientPurchasesPage.quantityOrder().then((order) => expect(order).to.eq("ascending"));
  return clientPurchasesPage.rows().then((rows) =>
    expect(rows.map(({ quantity }) => quantity)).to.deep.eq([2, 4, 7])
  );
});

When("the fixture Client follows a plant link and uses Browse plants after the history is emptied", () => {
  const [purchase] = purchases();
  clientPurchasesPage.narrowTable().then((layout) => context.set("salePurchaseLayout", layout));
  clientPurchasesPage.headers().then((headers) => context.set("salePurchaseHeaders", headers));
  clientPurchasesPage.rows().then((rows) => context.set("saleSortedPurchases", rows));
  clientPurchasesPage.openPlant(purchase.id, purchase.plantId);
  removePurchaseFixtures(purchases());
  clientPurchasesPage.open();
  clientPurchasesPage.emptyMessage().then((message) => context.set("saleEmptyHistory", message));
  clientPurchasesPage.browsePlants();
  return clientPurchasesPage.getCurrentPath().then((path) => context.set("saleBrowsePath", path));
});

Then("My Purchases retains the sorted totals, links and required column controls on a narrow screen", () => {
  expect(context.get("salePurchaseHeaders").map(({ sortable }) => sortable)).to.deep.eq([true, true, false, true, true]);
  expect(context.get("saleSortedPurchases").map(({ total }) => total)).to.deep.eq(["10.00", "15.00"]);
  expect(context.get("salePurchaseLayout")).to.include({ scrolls: true, overflow: "auto" });
  expect(context.get("saleEmptyHistory")).to.eq("You have not made any purchases yet.");
  expect(context.get("saleBrowsePath")).to.eq("/client/plants");
});

Then("the purchase date matches the receipt minute in Colombo time", () => expectColomboDates());
Then("the sorted purchase dates match their receipt minutes in Colombo time", () =>
  assertColomboDates(context.get("saleSortedPurchases"))
);

Then("the purchase and sale are removed and stock reconciles with {int} original and {int} after purchase", (original, remaining) => {
  expect(context.get("saleCanceledRows")).to.include(targetSale().id);
  expect(context.get("salesAfterDelete")).not.to.include(targetSale().id);
  clientPurchasesPage.rows().then((rows) => expect(ids(rows)).not.to.include(targetSale().id));
  return readStock().then((restored) => {
    expect({
      purchased: context.get("saleAfterPurchaseStock"), canceled: context.get("saleCanceledStock"), restored,
    }, "stock after purchase, canceled deletion, and confirmed deletion").to.deep.eq({
      purchased: remaining, canceled: remaining, restored: original,
    });
  });
});

function addPurchaseForFilter(plant) {
  return createSalesClient().then((client) => addClientPurchase(client, plant, 1).then((purchase) => ({
    id: purchase.id, plantId: purchase.plantId, plantName: purchase.plantName, quantity: purchase.quantity,
    unitPrice: purchase.unitPrice, totalPrice: purchase.totalPrice, soldDate: purchase.purchaseDate,
    customer: client.username, customerType: "CLIENT", customerId: client.id,
  })));
}

function buyTarget(name, price, quantity, stock) {
  return createSalesPlant(name, price, stock).then((plant) => {
    context.set("saleTargetPlant", plant);
    return salesClient().then((client) => addClientPurchase(client, plant, quantity).then((purchase) => {
      context.set("saleTarget", purchase);
    }));
  });
}

function openPurchases() {
  signInSalesClient();
  return clientPurchasesPage.open();
}

function expectColomboDates() {
  return clientPurchasesPage.rows().then(assertColomboDates);
}

function assertColomboDates(rows) {
  expect(ids(rows)).to.have.members(ids(purchases()));
  rows.forEach((row) => {
    const purchase = purchases().find(({ id }) => id === row.id);
    expectPersistedTimestamp(row.timestamp, purchase.purchaseDate);
    expect(row.date, "purchase receipt minute formatted for Asia/Colombo").to.eq(colomboDate(purchase.purchaseDate));
  });
}
