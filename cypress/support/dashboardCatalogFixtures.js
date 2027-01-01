import { authApi } from "../api/AuthApi";
import { BaseApiClient } from "../api/BaseApiClient";
import { dashboardApi } from "../api/DashboardApi";
import { fixtureApi } from "../api/FixtureApi";
import { Config } from "./config";
import { context } from "./context";
import { randChars, uniqueCategoryName, validRegistrationPayload } from "./dataFactory";

// Helper calls for client purchases and admin category counts
class SetupApi extends BaseApiClient {
  createClientPurchase(clientToken, plantId, quantity) {
    return this.post("/api/client/purchases", {
      token: clientToken,
      body: { plantId, quantity },
    });
  }

  listMainCategories(adminToken) {
    return this.get("/api/admin/categories/main", { token: adminToken });
  }

  listSubCategories(adminToken) {
    return this.get("/api/admin/categories/sub", { token: adminToken });
  }
}

const setupApi = new SetupApi();

export function ensureAdminToken() {
  if (context.adminToken) {
    return cy.wrap(context.adminToken);
  }
  return Config.adminCredentials().then(({ username, password }) =>
    authApi.adminLogin(username, password).then((res) => {
      expect(res.status).to.eq(200);
      context.adminToken = res.body.data.token;
      return context.adminToken;
    })
  );
}

export function ensureClientToken() {
  if (context.clientToken) {
    return cy.wrap(context.clientToken);
  }
  return Config.clientCredentials().then(({ username, password }) =>
    authApi.clientLogin(username, password).then((res) => {
      expect(res.status).to.eq(200);
      context.clientToken = res.body.data.token;
      return context.clientToken;
    })
  );
}

function addCategory(token, prefix, parentId = null) {
  return fixtureApi.createCategory(token, uniqueCategoryName(prefix), parentId).then((res) => {
    expect(res.status).to.eq(201);
    return res.body.data;
  });
}

function addPlant(token, plant) {
  return fixtureApi.createPlant(token, plant).then((res) => {
    expect(res.status).to.eq(201);
    return res.body.data;
  });
}

export function captureDashboardSnapshot() {
  return ensureAdminToken().then((token) =>
    dashboardApi.getSummary(token).then((res) => {
      expect(res.status).to.eq(200);
      return res.body.data;
    })
  );
}

export function fetchAdminCategoryCounts() {
  let token;
  let mainCount;
  return ensureAdminToken()
    .then((t) => {
      token = t;
      return setupApi.listMainCategories(token);
    })
    .then((mainRes) => {
      expect(mainRes.status).to.eq(200);
      mainCount = mainRes.body.data.length;
      return setupApi.listSubCategories(token);
    })
    .then((subRes) => {
      expect(subRes.status).to.eq(200);
      return {
        mainCategories: mainCount,
        subCategories: subRes.body.data.length,
      };
    });
}

export function fetchClientUserTotal() {
  return ensureAdminToken().then((token) =>
    fixtureApi.searchUsers(token, "", 1).then((res) => {
      expect(res.status).to.eq(200);
      return res.body.data.totalElements;
    })
  );
}

export function createCategoryPair(prefix) {
  let token;
  let mainCat;
  return ensureAdminToken()
    .then((t) => {
      token = t;
      return addCategory(token, `${prefix}M`);
    })
    .then((main) => {
      mainCat = main;
      return addCategory(token, `${prefix}S`, main.id);
    })
    .then((subCat) => ({ mainCat, subCat }));
}

export function registerClientAccount(active = true) {
  const payload = validRegistrationPayload();
  let user;
  return authApi
    .clientRegister(payload, { includeXRequestedWith: true })
    .then((regRes) => {
      expect(regRes.status).to.eq(201);
      user = regRes.body.data;
      if (active) return null;
      return ensureAdminToken().then((token) =>
        fixtureApi.deactivateUser(token, user.id).then((deactRes) => {
          expect(deactRes.status).to.eq(200);
        })
      );
    })
    .then(() => ({ ...user, status: active ? "ACTIVE" : "INACTIVE" }));
}

// Logs out a fresh admin token so the server rejects it as invalid/expired without waiting 8 hours
export function issueInvalidatedAdminToken() {
  let token;
  return Config.adminCredentials()
    .then(({ username, password }) => authApi.adminLogin(username, password))
    .then((loginRes) => {
      expect(loginRes.status).to.eq(200);
      token = loginRes.body.data.token;
      return authApi.adminLogout(token);
    })
    .then((logoutRes) => {
      expect(logoutRes.status).to.eq(200);
      return token;
    });
}

// Seeds 2 main cats, 3 sub cats, 4 plants (2 low-stock), 2 sales (32.50 total), and 2 clients
export function createDashboardDeltaData() {
  const tag = randChars(5);
  let before;
  let adminToken;
  let clientToken;
  let main1;
  let main2;
  let sub1;
  let adminSalePlant;
  let clientBuyPlant;

  return captureDashboardSnapshot()
    .then((snap) => {
      before = snap;
      return ensureAdminToken();
    })
    .then((t) => {
      adminToken = t;
      return ensureClientToken();
    })
    .then((t) => {
      clientToken = t;
      return addCategory(adminToken, "DM1");
    })
    .then((c) => {
      main1 = c;
      return addCategory(adminToken, "DM2");
    })
    .then((c) => {
      main2 = c;
      return addCategory(adminToken, "DS1", main1.id);
    })
    .then((c) => {
      sub1 = c;
      return addCategory(adminToken, "DS2", main1.id);
    })
    .then(() => addCategory(adminToken, "DS3", main2.id))
    .then(() => addPlant(adminToken, { name: `DZero ${tag}`, categoryId: sub1.id, price: "10.00", quantity: 0 }))
    .then(() => addPlant(adminToken, { name: `DFour ${tag}`, categoryId: sub1.id, price: "11.00", quantity: 4 }))
    .then(() => addPlant(adminToken, { name: `DSaleA ${tag}`, categoryId: sub1.id, price: "12.50", quantity: 6 }))
    .then((p) => {
      adminSalePlant = p;
      return addPlant(adminToken, { name: `DSaleC ${tag}`, categoryId: sub1.id, price: "20.00", quantity: 7 });
    })
    .then((p) => {
      clientBuyPlant = p;
      return fixtureApi.createSale(adminToken, adminSalePlant.id, 1);
    })
    .then((saleRes) => {
      expect(saleRes.status).to.eq(201);
      return setupApi.createClientPurchase(clientToken, clientBuyPlant.id, 1);
    })
    .then((buyRes) => {
      expect(buyRes.status).to.eq(201);
      return registerClientAccount(true);
    })
    .then(() => registerClientAccount(false))
    .then(() => ({
      before,
      expectedDelta: {
        mainCategories: 2,
        subCategories: 3,
        plantsTotal: 4,
        plantsLowStock: 2,
        salesTotal: 2,
        salesRevenue: 32.5,
        usersTotal: 2,
        usersActive: 1,
        usersInactive: 1,
      },
    }));
}

export function createDashboardCategoriesData() {
  let before;
  let token;
  const mains = [];

  return captureDashboardSnapshot()
    .then((snap) => {
      before = snap;
      return ensureAdminToken();
    })
    .then((t) => {
      token = t;
      let chain = cy.wrap(null);
      for (let i = 1; i <= 3; i++) {
        chain = chain.then(() => addCategory(token, `C${i}`).then((c) => mains.push(c)));
      }
      return chain;
    })
    .then(() => {
      const parentIndexes = [0, 0, 1, 1, 2];
      let chain = cy.wrap(null);
      parentIndexes.forEach((pIdx, idx) => {
        chain = chain.then(() => addCategory(token, `S${idx}`, mains[pIdx].id));
      });
      return chain;
    })
    .then(() => ({ before, addedMain: 3, addedSub: 5 }));
}

export function createDashboardLowStockData() {
  const tag = randChars(5);
  let before;

  return captureDashboardSnapshot()
    .then((snap) => {
      before = snap;
      return createCategoryPair("LS");
    })
    .then(({ subCat }) => {
      let chain = cy.wrap(null);
      [0, 3, 4, 5].forEach((qty, idx) => {
        chain = chain.then(() =>
          addPlant(context.adminToken, {
            name: `LowQ${qty} ${idx}${tag}`,
            categoryId: subCat.id,
            price: "10.00",
            quantity: qty,
          })
        );
      });
      return chain;
    })
    .then(() => ({ before }));
}

export function createDashboardRevenueData() {
  const tag = randChars(5);
  let before;
  let subId;
  let clientToken;
  let adminPlant;
  let clientPlant;

  return captureDashboardSnapshot()
    .then((snap) => {
      before = snap;
      return createCategoryPair("RV");
    })
    .then(({ subCat }) => {
      subId = subCat.id;
      return ensureClientToken();
    })
    .then((t) => {
      clientToken = t;
      return addPlant(context.adminToken, { name: `RevAdm ${tag}`, categoryId: subId, price: "31.25", quantity: 8 });
    })
    .then((p) => {
      adminPlant = p;
      return addPlant(context.adminToken, { name: `RevCli ${tag}`, categoryId: subId, price: "12.50", quantity: 8 });
    })
    .then((p) => {
      clientPlant = p;
      return fixtureApi.createSale(context.adminToken, adminPlant.id, 1);
    })
    .then((res) => {
      expect(res.status).to.eq(201);
      return setupApi.createClientPurchase(clientToken, clientPlant.id, 1);
    })
    .then((res) => {
      expect(res.status).to.eq(201);
      return { before };
    });
}

export function createDashboardUsersData() {
  let before;
  return captureDashboardSnapshot()
    .then((snap) => {
      before = snap;
      let chain = cy.wrap(null);
      for (let i = 0; i < 4; i++) {
        chain = chain.then(() => registerClientAccount(true));
      }
      for (let i = 0; i < 2; i++) {
        chain = chain.then(() => registerClientAccount(false));
      }
      return chain;
    })
    .then(() => ({ before }));
}

export function createThirteenCatalogPlants(labelPrefix = "Cat") {
  const tag = randChars(4);
  const prefix = `${labelPrefix}${tag}`;
  const plants = [];
  let mainCat;
  let subCat;

  return createCategoryPair("PG")
    .then((pair) => {
      mainCat = pair.mainCat;
      subCat = pair.subCat;
      let chain = cy.wrap(null);
      for (let i = 1; i <= 13; i++) {
        const num = String(i).padStart(2, "0");
        chain = chain.then(() =>
          addPlant(context.adminToken, {
            name: `${prefix}${num}`,
            categoryId: subCat.id,
            price: "12.50",
            quantity: 6,
          }).then((p) => plants.push(p))
        );
      }
      return chain;
    })
    .then(() => ({ mainCat, subCat, plants }));
}

export function createMainCategoryFilterData() {
  const tag = randChars(5);
  let token;
  let mainCat;
  let sub1;
  let sub2;
  let otherSub;
  let fern;
  let moss;
  let palm;

  return ensureAdminToken()
    .then((t) => {
      token = t;
      return addCategory(token, "CM");
    })
    .then((c) => {
      mainCat = c;
      return addCategory(token, "CS1", mainCat.id);
    })
    .then((c) => {
      sub1 = c;
      return addCategory(token, "CS2", mainCat.id);
    })
    .then((c) => {
      sub2 = c;
      return createCategoryPair("OT");
    })
    .then((pair) => {
      otherSub = pair.subCat;
      return addPlant(token, { name: `Fern API ${tag}`, categoryId: sub1.id, price: "12.50", quantity: 6 });
    })
    .then((p) => {
      fern = p;
      return addPlant(token, { name: `Moss API ${tag}`, categoryId: sub2.id, price: "12.50", quantity: 6 });
    })
    .then((p) => {
      moss = p;
      return addPlant(token, { name: `Palm API ${tag}`, categoryId: otherSub.id, price: "12.50", quantity: 6 });
    })
    .then((p) => {
      palm = p;
      return { mainCat, sub1, sub2, fern, moss, palm };
    });
}

export function createTwoCatalogPlants(firstPrefix, secondPrefix) {
  const tag = randChars(5);
  let mainCat;
  let subCat;
  let firstPlant;

  return createCategoryPair("SR")
    .then((pair) => {
      mainCat = pair.mainCat;
      subCat = pair.subCat;
      return addPlant(context.adminToken, {
        name: `${firstPrefix} ${tag}`,
        categoryId: subCat.id,
        price: "12.50",
        quantity: 6,
      });
    })
    .then((p) => {
      firstPlant = p;
      return addPlant(context.adminToken, {
        name: `${secondPrefix} ${tag}`,
        categoryId: subCat.id,
        price: "12.50",
        quantity: 6,
      });
    })
    .then((secondPlant) => ({ mainCat, subCat, firstPlant, secondPlant }));
}

export function createPriceSortPlants() {
  const tag = randChars(5);
  let mainCat;
  let subCat;
  let sortA;
  let sortB;

  return createCategoryPair("PS")
    .then((pair) => {
      mainCat = pair.mainCat;
      subCat = pair.subCat;
      return addPlant(context.adminToken, { name: `Sort A ${tag}`, categoryId: subCat.id, price: "9.00", quantity: 6 });
    })
    .then((p) => {
      sortA = p;
      return addPlant(context.adminToken, { name: `Sort B ${tag}`, categoryId: subCat.id, price: "20.00", quantity: 6 });
    })
    .then((p) => {
      sortB = p;
      return addPlant(context.adminToken, { name: `Sort C ${tag}`, categoryId: subCat.id, price: "20.00", quantity: 6 });
    })
    .then((sortC) => ({ mainCat, subCat, sortA, sortB, sortC }));
}

export function createCategoryTree() {
  let token;
  let indoor;
  let outdoor;
  let herbs;

  return ensureAdminToken()
    .then((t) => {
      token = t;
      return addCategory(token, "In");
    })
    .then((c) => {
      indoor = c;
      return addCategory(token, "Ou");
    })
    .then((c) => {
      outdoor = c;
      return addCategory(token, "Hb", indoor.id);
    })
    .then((c) => {
      herbs = c;
      return addCategory(token, "Fr", indoor.id);
    })
    .then((ferns) => ({ indoor, outdoor, herbs, ferns }));
}

export function createSubCategoryFilterData() {
  const tag = randChars(5);
  let herbs;
  let ferns;
  let basil;

  return createCategoryTree()
    .then((tree) => {
      herbs = tree.herbs;
      ferns = tree.ferns;
      return addPlant(context.adminToken, { name: `Basil UI ${tag}`, categoryId: herbs.id, price: "10.00", quantity: 6 });
    })
    .then((p) => {
      basil = p;
      return addPlant(context.adminToken, { name: `Boston UI ${tag}`, categoryId: ferns.id, price: "14.00", quantity: 6 });
    })
    .then((boston) => ({ herbs, basil, boston }));
}

export function createSingleCatalogPlant(namePrefix, price, quantity) {
  const tag = randChars(5);
  return createCategoryPair("SP")
    .then(({ subCat }) =>
      addPlant(context.adminToken, {
        name: `${namePrefix} ${tag}`,
        categoryId: subCat.id,
        price: String(price),
        quantity,
      })
    )
    .then((plant) => ({ plant }));
}
