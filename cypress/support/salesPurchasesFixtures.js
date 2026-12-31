import { authApi } from "../api/AuthApi";
import { fixtureApi } from "../api/FixtureApi";
import { plantListApi } from "../api/PlantListApi";
import { purchaseApi, saleApi, salesInventoryApi } from "../api/SaleApi";
import { clientLoginPage } from "../pages/ClientLoginPage";
import { context } from "./context";
import { uniquePlantName, validRegistrationPayload } from "./dataFactory";
import { createCategoryPair, ensureAdminToken } from "./plantFixtures";

export function rememberSale(sale) {
  remember("sales", sale.id);
  return sale;
}

function remember(kind, id) {
  const key = `salesFixture_${kind}`;
  context.set(key, [...(context.get(key) || []), id]);
}

function responseData(response, status, operation) {
  expect(response.status, operation).to.eq(status);
  return response.body.data;
}

export function createSalesPlant(label, price, quantity) {
  const getCategory = context.get("salesCategory")
    ? cy.wrap(context.get("salesCategory"), { log: false })
    : createCategoryPair("Sa").then(({ subCat }) => {
      context.set("salesCategory", subCat.id);
      return subCat.id;
    });

  return getCategory.then((categoryId) =>
    fixtureApi.createPlant(context.adminToken, { name: uniquePlantName(label), categoryId, price, quantity })
      .then((response) => {
        const plant = responseData(response, 201, "create a sales fixture plant");
        remember("plants", plant.id);
        return { ...plant, categoryId };
      })
  );
}

export function createSalesInventory(rows) {
  const inventory = [];
  return cy.wrap(rows, { log: false }).each(({ plant, price, stock }) =>
    createSalesPlant(plant, Number(price), Number(stock)).then((created) => { inventory.push(created); })
  ).then(() => inventory);
}

export function createSalesClient() {
  const payload = validRegistrationPayload();
  return authApi.clientRegister(payload, { includeXRequestedWith: true }).then((response) => {
    const user = responseData(response, 201, "register a sales fixture Client");
    return authApi.clientLogin(payload.username, payload.password).then((loginResponse) => ({
      id: user.id,
      username: payload.username,
      password: payload.password,
      token: responseData(loginResponse, 200, "sign in as the sales fixture Client").token,
    }));
  });
}

export function salesClient() {
  const existing = context.get("salesClient");
  if (existing) return cy.wrap(existing, { log: false });
  return createSalesClient().then((client) => {
    context.set("salesClient", client);
    return client;
  });
}

export function signInSalesClient() {
  return salesClient().then(({ username, password }) => {
    clientLoginPage.open();
    clientLoginPage.loginAs(username, password);
    return clientLoginPage.waitForCatalogRedirect();
  });
}

export function addAdminSale(plant, quantity) {
  return fixtureApi.createSale(context.adminToken, plant.id, quantity).then((response) =>
    rememberSale(responseData(response, 201, "create an Admin fixture sale"))
  );
}

export function addClientPurchase(client, plant, quantity) {
  return purchaseApi.buy(client.token, plant.id, quantity).then((response) =>
    rememberSale(responseData(response, 201, "create a Client fixture purchase"))
  );
}

export function seedAdminSales(rows) {
  const sales = [];
  return cy.wrap(rows, { log: false }).each(({ plant, price, quantity }) =>
    createSalesPlant(plant, Number(price), Number(quantity) + 5).then((created) =>
      addAdminSale(created, Number(quantity)).then((sale) => { sales.push(sale); })
    )
  ).then(() => sales);
}

export function seedPurchases(rows) {
  const purchases = [];
  return salesClient().then((client) =>
    cy.wrap(rows, { log: false }).each(({ plant, price, quantity }) =>
      createSalesPlant(plant, Number(price), Number(quantity) + 5).then((created) =>
        addClientPurchase(client, created, Number(quantity)).then((purchase) => { purchases.push(purchase); })
      )
    )
  ).then(() => purchases);
}

export function seedPurchaseCount(count) {
  return salesClient().then((client) => createSalesPlant("Paged purchase", 12.50, count + 5).then((plant) => {
    const purchases = [];
    return cy.wrap(Array.from({ length: count }), { log: false }).each(() =>
      addClientPurchase(client, plant, 1).then((purchase) => { purchases.push(purchase); })
    ).then(() => purchases);
  }));
}

export function updateSalesPlant(plant, changes) {
  const body = { name: plant.name, categoryId: plant.categoryId, price: String(plant.price), quantity: plant.quantity,
    ...changes };
  return salesInventoryApi.update(context.adminToken, plant.id, body).then((response) => {
    responseData(response, 200, "update the fixture plant");
    return plantListApi.getPlant(context.adminToken, plant.id).then((readback) =>
      responseData(readback, 200, "read the updated fixture plant")
    );
  });
}

// The local Cypress config supplies this task for the exact calendar-boundary fixture.
export function setFixtureSaleDates(sales, dates) {
  const baseUrl = new URL(Cypress.config("baseUrl"));
  if (!["localhost", "127.0.0.1", "[::1]"].includes(baseUrl.hostname)) {
    throw new Error("Exact sale dates require the local QA Training App database");
  }

  const rows = sales.map(({ id }, index) => {
    const date = dates[index];
    if (!Number.isSafeInteger(id) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(date)) {
      throw new Error("Invalid sale ID or UTC timestamp for the boundary fixture");
    }
    return { id, date };
  });
  return cy.task("sales:setFixtureDates", rows, { log: false });
}

export function removePurchaseFixtures(purchases) {
  return ensureAdminToken().then((token) => cy.wrap(purchases, { log: false }).each(({ id }) =>
    saleApi.remove(token, id).then((response) => responseData(response, 200, "remove a fixture purchase"))
  ));
}

export function cleanSalesFixtures() {
  const sales = context.get("salesFixture_sales") || [];
  const plants = context.get("salesFixture_plants") || [];
  if (!sales.length && !plants.length) return;

  return ensureAdminToken().then((token) => {
    cy.wrap(sales, { log: false }).each((id) => saleApi.remove(token, id).then((response) => {
      expect(response.status, `clean up sales fixture ${id}`).to.be.oneOf([200, 404]);
    }));
    return cy.wrap(plants, { log: false }).each((id) => plantListApi.deletePlant(token, id).then((response) => {
      expect(response.status, `clean up plant fixture ${id}`).to.be.oneOf([200, 404]);
    }));
  });
}
