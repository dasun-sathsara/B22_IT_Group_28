import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { authApi } from "../../api/AuthApi";
import { plantListApi } from "../../api/PlantListApi";
import { adminLoginPage } from "../../pages/AdminLoginPage";
import { adminPlantsPage } from "../../pages/AdminPlantsPage";
import { clientLoginPage } from "../../pages/ClientLoginPage";
import { clientRegisterPage } from "../../pages/ClientRegisterPage";
import { Config } from "../config";
import { context } from "../context";
import { uniqueCategoryName, uniquePlantName, uniqueUsername } from "../dataFactory";

function randChars(len) {
  let out = "";
  while (out.length < len) {
    out += Math.random().toString(36).slice(2);
  }
  return out.slice(0, len);
}

function ensureAdminToken() {
  if (context.adminToken) {
    return cy.wrap(context.adminToken);
  }
  return Config.adminCredentials().then(({ username, password }) =>
    authApi.adminLogin(username, password).then((res) => {
      expect(res.status, "Admin fixture login should succeed").to.eq(200);
      context.adminToken = res.body.data.token;
      return context.adminToken;
    })
  );
}

function createCategoryPair(prefix) {
  return ensureAdminToken().then((token) =>
    plantListApi.createCategory(token, uniqueCategoryName(`${prefix}Main`)).then((mainRes) => {
      expect(mainRes.status).to.eq(201);
      const mainCat = mainRes.body.data;
      return plantListApi.createCategory(token, uniqueCategoryName(`${prefix}Sub`), mainCat.id).then((subRes) => {
        expect(subRes.status).to.eq(201);
        return { mainCat, subCat: subRes.body.data };
      });
    })
  );
}

function validRegistrationPayload(overrides = {}) {
  const uname = uniqueUsername("reg").slice(0, 18);
  return {
    fullName: "Nila Perera",
    email: `${uname}@example.com`,
    username: uname,
    password: "ValidPass1",
    confirmPassword: "ValidPass1",
    ...overrides,
  };
}

// =============================================================================
// API STEPS — PLANT LIST & DELETE (PL-API-01 .. PL-API-06, G28-012)
// =============================================================================

Given("a fixture set of plants across two main categories exists for filtering", () => {
  ensureAdminToken().then((token) => {
    const tag = randChars(5);
    plantListApi.createCategory(token, uniqueCategoryName("PMain")).then((mainRes) => {
      expect(mainRes.status).to.eq(201);
      const mainId = mainRes.body.data.id;
      const mainName = mainRes.body.data.name;

      plantListApi.createCategory(token, uniqueCategoryName("PSub1"), mainId).then((sub1Res) => {
        expect(sub1Res.status).to.eq(201);
        const sub1 = sub1Res.body.data;

        plantListApi.createCategory(token, uniqueCategoryName("PSub2"), mainId).then((sub2Res) => {
          expect(sub2Res.status).to.eq(201);
          const sub2 = sub2Res.body.data;

          plantListApi.createCategory(token, uniqueCategoryName("OutMain")).then((outMainRes) => {
            expect(outMainRes.status).to.eq(201);
            plantListApi.createCategory(token, uniqueCategoryName("OutSub"), outMainRes.body.data.id).then((outSubRes) => {
              expect(outSubRes.status).to.eq(201);
              const outSub = outSubRes.body.data;

              const bostonName = `Boston Fern ${tag}`;
              const jadeName = `Jade Plant ${tag}`;
              const maidenName = `Maiden Fern ${tag}`;
              const treeName = `Tree Fern ${tag}`;

              plantListApi.createPlant(token, { name: bostonName, categoryId: sub1.id, price: "15.00", quantity: 4 }).then((r1) => {
                expect(r1.status).to.eq(201);
                plantListApi.createPlant(token, { name: jadeName, categoryId: sub1.id, price: "9.00", quantity: 8 }).then((r2) => {
                  expect(r2.status).to.eq(201);
                  plantListApi.createPlant(token, { name: maidenName, categoryId: sub2.id, price: "18.50", quantity: 6 }).then((r3) => {
                    expect(r3.status).to.eq(201);
                    plantListApi.createPlant(token, { name: treeName, categoryId: outSub.id, price: "22.00", quantity: 5 }).then((r4) => {
                      expect(r4.status).to.eq(201);
                      context.set("filterFixture", {
                        mainId,
                        mainName,
                        sub1,
                        sub2,
                        bostonName,
                        maidenName,
                        jadeName,
                        treeName,
                      });
                    });
                  });
                });
              });
            });
          });
        });
      });
    });
  });
});

When("the Admin lists plants filtered by the fixture main category and search text {string}", (search) => {
  const { mainId } = context.get("filterFixture");
  plantListApi.listPlants(context.adminToken, { categoryId: mainId, search }).then((res) => {
    context.lastResponse = res;
  });
});

Then("the Admin plant list contains only the two matching ferns with expected field types", () => {
  const fixture = context.get("filterFixture");
  const body = context.lastResponse.body;
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Plants retrieved successfully");
  expect(body.data.totalElements).to.eq(2);
  expect(body.data.totalPages).to.eq(1);
  expect(body.data.first).to.eq(true);
  expect(body.data.last).to.eq(true);

  const names = body.data.content.map((p) => p.name);
  expect(names).to.include(fixture.bostonName);
  expect(names).to.include(fixture.maidenName);
  expect(names).to.not.include(fixture.jadeName);
  expect(names).to.not.include(fixture.treeName);

  const boston = body.data.content.find((p) => p.name === fixture.bostonName);
  const maiden = body.data.content.find((p) => p.name === fixture.maidenName);
  expect(boston.price).to.be.a("number").and.to.eq(15);
  expect(boston.quantity).to.be.a("number").and.to.eq(4);
  expect(boston.lowStock).to.be.a("boolean").and.to.eq(true);
  expect(boston.parentCategoryName).to.eq(fixture.mainName);
  expect(maiden.lowStock).to.be.a("boolean").and.to.eq(false);
});

When("the Admin lists plants sorted by {string}", (sortBy) => {
  plantListApi.listPlants(context.adminToken, { sortBy }).then((res) => {
    context.lastResponse = res;
  });
});

When("the Client requests the Admin plant list", () => {
  plantListApi.listPlants(context.clientToken, { page: 1 }).then((res) => {
    context.lastResponse = res;
  });
});

Given("an unused plant fixture exists with no sales records", () => {
  createCategoryPair("Unused").then(({ subCat }) => {
    const name = uniquePlantName("UnusedDel");
    plantListApi.createPlant(context.adminToken, { name, categoryId: subCat.id, price: "12.00", quantity: 2 }).then((res) => {
      expect(res.status).to.eq(201);
      context.set("targetPlant", res.body.data);
    });
  });
});

Given("a plant fixture exists with an existing sale record", () => {
  createCategoryPair("Sold").then(({ subCat }) => {
    const name = uniquePlantName("SoldFern");
    plantListApi.createPlant(context.adminToken, { name, categoryId: subCat.id, price: "14.00", quantity: 5 }).then((res) => {
      expect(res.status).to.eq(201);
      const plant = res.body.data;
      plantListApi.createSale(context.adminToken, plant.id, 1).then((saleRes) => {
        expect(saleRes.status).to.eq(201);
        context.set("targetPlant", plant);
      });
    });
  });
});

When("the Admin deletes the target plant via the API", () => {
  const plant = context.get("targetPlant");
  plantListApi.deletePlant(context.adminToken, plant.id).then((res) => {
    context.lastResponse = res;
  });
});

When("the Admin attempts to delete non-existent plant ID {int}", (missingId) => {
  plantListApi.deletePlant(context.adminToken, missingId).then((res) => {
    context.lastResponse = res;
  });
});

Then("a follow-up Guest lookup of the deleted plant returns status 404 with {string}", (expectedMsg) => {
  const plant = context.get("targetPlant");
  plantListApi.getPublicPlant(plant.id).then((res) => {
    expect(res.status).to.eq(404);
    expect(res.body.success).to.eq(false);
    expect(res.body.message).to.eq(expectedMsg);
  });
});

Then("a follow-up Admin lookup confirms the target plant still exists", () => {
  const plant = context.get("targetPlant");
  plantListApi.getPlant(context.adminToken, plant.id).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.id).to.eq(plant.id);
    expect(res.body.data.name).to.eq(plant.name);
  });
});

Given("11 plants with a shared search prefix exist in one sub-category plus 1 outside", () => {
  createCategoryPair("DPag").then(({ subCat }) => {
    createCategoryPair("DPagOut").then(({ subCat: outSub }) => {
      const prefix = `DPag${randChars(5)}`;
      const created = [];
      let chain = cy.wrap(null);
      for (let i = 1; i <= 11; i++) {
        const label = String(i).padStart(2, "0");
        chain = chain.then(() =>
          plantListApi
            .createPlant(context.adminToken, {
              name: `${prefix} ${label}`,
              categoryId: subCat.id,
              price: "1.15",
              quantity: 5,
            })
            .then((res) => {
              expect(res.status).to.eq(201);
              created.push(res.body.data);
            })
        );
      }
      chain
        .then(() =>
          plantListApi.createPlant(context.adminToken, {
            name: `${prefix} Outside`,
            categoryId: outSub.id,
            price: "1.15",
            quantity: 5,
          })
        )
        .then((outRes) => {
          expect(outRes.status).to.eq(201);
          context.set("pagingFixture", { prefix, subCatId: subCat.id, created });
        });
    });
  });
});

When("the Admin requests page 2 of the filtered 11 plants at size 10 via the API", () => {
  const { prefix, subCatId } = context.get("pagingFixture");
  plantListApi
    .listPlants(context.adminToken, {
      categoryId: subCatId,
      search: prefix,
      page: 2,
      size: 10,
      sortBy: "price",
      sortDir: "asc",
    })
    .then((res) => {
      context.lastResponse = res;
    });
});

Then("page 2 returns totalElements 11, totalPages 2, and the 11th plant record", () => {
  const body = context.lastResponse.body;
  expect(context.lastResponse.status).to.eq(200);
  expect(body.data.totalElements).to.eq(11);
  expect(body.data.totalPages).to.eq(2);
  expect(body.data.content, "Page 2 must contain the 11th plant instead of being empty (G28-012)").to.have.length(1);
});

// =============================================================================
// API STEPS — CLIENT REGISTRATION (REG-API-01 .. REG-API-09, G28-004)
// =============================================================================

When("a Guest registers via the API with minimum-length Full Name, Username, and Password", () => {
  const uname = `n${randChars(3)}`;
  const payload = {
    fullName: "Ni",
    email: `${uname}@example.com`,
    username: uname,
    password: "Aa1bcdef",
    confirmPassword: "Aa1bcdef",
  };
  context.set("regPayload", payload);
  authApi.clientRegister(payload).then((res) => {
    context.lastResponse = res;
  });
});

Then("the registration succeeds with active CLIENT role and no token or password fields", () => {
  const payload = context.get("regPayload");
  const body = context.lastResponse.body;
  expect(context.lastResponse.status).to.eq(201);
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Registration successful. Please log in.");
  expect(body.data.id).to.be.a("number");
  expect(body.data.username).to.eq(payload.username);
  expect(body.data.email).to.eq(payload.email);
  expect(body.data.role).to.eq("CLIENT");
  expect(body.data.status).to.eq("ACTIVE");
  expect(body.data).to.not.have.property("token");
  expect(body.data).to.not.have.property("password");
  context.set("registeredUserId", body.data.id);
});

Then("a follow-up Admin users search finds the newly registered account", () => {
  const payload = context.get("regPayload");
  const expectedId = context.get("registeredUserId");
  ensureAdminToken().then((token) => {
    plantListApi.searchUsers(token, payload.username).then((res) => {
      expect(res.status).to.eq(200);
      const found = res.body.data.content.find((u) => u.username === payload.username);
      expect(found, "Registered user should exist in Admin Users").to.not.be.undefined;
      expect(found.id).to.eq(expectedId);
      expect(found.email).to.eq(payload.email);
      expect(found.role).to.eq("CLIENT");
    });
  });
});

Then("re-registering the same username with a different email returns status 409 with field error {string}", (expectedErr) => {
  const payload = context.get("regPayload");
  authApi
    .clientRegister({
      ...payload,
      email: `dup_${payload.username}@example.com`,
    })
    .then((res) => {
      expect(res.status).to.eq(409);
      expect(res.body.success).to.eq(false);
      expect(res.body.message).to.eq("Validation failed");
      expect(res.body.errors.username).to.eq(expectedErr);
    });
});

When("a Guest submits an invalid API registration payload for case {string}", (caseKey) => {
  const base = validRegistrationPayload();
  const overrides = {
    short_full_name: { fullName: "N" },
    overlong_email: { email: `${"a".repeat(89)}@example.com` },
    short_username: { username: randChars(3) },
  };
  const payload = { ...base, ...overrides[caseKey] };
  context.set("regPayload", payload);
  authApi.clientRegister(payload).then((res) => {
    context.lastResponse = res;
  });
});

Then("the API validation error for field {string} is {string}", (field, expectedMsg) => {
  expect(context.lastResponse.body.message).to.eq("Validation failed");
  expect(context.lastResponse.body.errors[field]).to.eq(expectedMsg);
});

Then("a follow-up Admin users search confirms the attempted username was not created", () => {
  const payload = context.get("regPayload");
  ensureAdminToken().then((token) => {
    plantListApi.searchUsers(token, payload.username).then((res) => {
      expect(res.status).to.eq(200);
      const match = res.body.data.content.find(
        (u) => u.username.toLowerCase() === payload.username.toLowerCase()
      );
      expect(match).to.be.undefined;
    });
  });
});

Given("a registered Client account already exists", () => {
  const payload = validRegistrationPayload();
  context.set("existingUser", payload);
  authApi.clientRegister(payload).then((res) => {
    expect(res.status).to.eq(201);
    context.set("existingUserId", res.body.data.id);
  });
});

Given("an inactive Client account exists in the system", () => {
  const payload = validRegistrationPayload();
  context.set("inactiveUser", payload);
  authApi.clientRegister(payload).then((res) => {
    expect(res.status).to.eq(201);
    const userId = res.body.data.id;
    context.set("inactiveUserId", userId);
    ensureAdminToken().then((token) => {
      plantListApi.deactivateUser(token, userId).then((deactRes) => {
        expect(deactRes.status).to.eq(200);
      });
    });
  });
});

When("a Guest attempts to register with the existing email in uppercase", () => {
  const existing = context.get("existingUser");
  const payload = validRegistrationPayload({ email: existing.email.toUpperCase() });
  context.set("regPayload", payload);
  authApi.clientRegister(payload).then((res) => {
    context.lastResponse = res;
  });
});

When("a Guest attempts to register with the inactive account's username in uppercase", () => {
  const inactive = context.get("inactiveUser");
  const payload = validRegistrationPayload({ username: inactive.username.toUpperCase() });
  context.set("regPayload", payload);
  authApi.clientRegister(payload).then((res) => {
    context.lastResponse = res;
  });
});

Then("a follow-up Admin users search confirms only the original inactive account remains", () => {
  const inactive = context.get("inactiveUser");
  ensureAdminToken().then((token) => {
    plantListApi.searchUsers(token, inactive.username).then((res) => {
      expect(res.status).to.eq(200);
      const matches = res.body.data.content.filter(
        (u) => u.username.toLowerCase() === inactive.username.toLowerCase()
      );
      expect(matches).to.have.length(1);
      expect(matches[0].email).to.eq(inactive.email);
      expect(matches[0].status).to.eq("INACTIVE");
    });
  });
});

When("a Guest registers via the API with an extra role field set to {string}", (extraRole) => {
  const payload = validRegistrationPayload({ role: extraRole });
  context.set("regPayload", payload);
  authApi.clientRegister(payload).then((res) => {
    context.lastResponse = res;
  });
});

When("a Guest registers a standard Client account directly via the API", () => {
  const payload = validRegistrationPayload();
  context.set("regPayload", payload);
  authApi.clientRegister(payload, { includeXRequestedWith: false }).then((res) => {
    context.lastResponse = res;
  });
});

When("the newly registered Client logs in via the API", () => {
  const payload = context.get("regPayload");
  authApi.clientLogin(payload.username, payload.password).then((res) => {
    context.lastResponse = res;
  });
});

Then("the Client login returns status 200 with a Bearer token", () => {
  expect(
    context.lastResponse.status,
    "Direct API registration should allow immediate login without X-Requested-With (G28-004)"
  ).to.eq(200);
  expect(context.lastResponse.body.data.token).to.be.a("string");
});

When("a Guest sends a plain text registration request body", () => {
  const payload = validRegistrationPayload();
  context.set("regPayload", payload);
  plantListApi.registerClientRaw(JSON.stringify(payload), "text/plain").then((res) => {
    context.lastResponse = res;
  });
});

// =============================================================================
// UI STEPS — ADMIN PLANTS (PL-UI-01 .. PL-UI-06, G28-005, G28-012)
// =============================================================================

Given("the Admin is signed in to the Admin UI", () => {
  Config.adminCredentials().then(({ username, password }) => {
    adminLoginPage.open();
    adminLoginPage.loginAs(username, password);
    adminLoginPage.waitForDashboardRedirect();
  });
});

Given("two plants exist with quantities 4 and 5 in a dedicated category", () => {
  createCategoryPair("Badge").then(({ subCat }) => {
    const tag = randChars(5);
    const lowName = `BadgeFour ${tag}`;
    const normalName = `BadgeFive ${tag}`;
    plantListApi.createPlant(context.adminToken, { name: lowName, categoryId: subCat.id, price: "12.5", quantity: 4 }).then((r1) => {
      expect(r1.status).to.eq(201);
      plantListApi.createPlant(context.adminToken, { name: normalName, categoryId: subCat.id, price: "18", quantity: 5 }).then((r2) => {
        expect(r2.status).to.eq(201);
        context.set("badgeFixture", { subCatId: subCat.id, subCatName: subCat.name, lowName, normalName });
      });
    });
  });
});

When("the Admin views the dedicated category on the Admin Plants page", () => {
  const { subCatId } = context.get("badgeFixture");
  adminPlantsPage.open();
  adminPlantsPage.filterByCategoryId(subCatId);
});

Then("quantity 4 shows a Low badge, quantity 5 shows no Low badge, and prices use two decimals", () => {
  const { lowName, normalName, subCatName } = context.get("badgeFixture");
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    const row4 = rows.find((r) => r.name === lowName);
    const row5 = rows.find((r) => r.name === normalName);
    expect(row4, "Quantity-4 plant row should be visible").to.not.be.undefined;
    expect(row5, "Quantity-5 plant row should be visible").to.not.be.undefined;

    expect(row4.category).to.eq(subCatName);
    expect(row4.price).to.eq("12.50");
    expect(row4.quantity).to.eq("4");
    expect(row4.hasLowBadge).to.eq(true);
    expect(row4.hasEdit).to.eq(true);
    expect(row4.hasDelete).to.eq(true);

    expect(row5.price).to.eq("18.00");
    expect(row5.quantity).to.eq("5");
    expect(row5.hasLowBadge, "Quantity 5 must NOT show a Low badge per SRS 6.4.1 (G28-005)").to.eq(false);
    expect(row5.hasEdit).to.eq(true);
    expect(row5.hasDelete).to.eq(true);
  });
});

Given("a fern plant and a cactus plant exist in a dedicated category", () => {
  createCategoryPair("SearchUI").then(({ subCat }) => {
    const tag = randChars(5);
    const fernName = `Blue Fern ${tag}`;
    const cactusName = `Desert Cactus ${tag}`;
    plantListApi.createPlant(context.adminToken, { name: fernName, categoryId: subCat.id, price: "10.00", quantity: 6 }).then((r1) => {
      expect(r1.status).to.eq(201);
      plantListApi.createPlant(context.adminToken, { name: cactusName, categoryId: subCat.id, price: "12.00", quantity: 6 }).then((r2) => {
        expect(r2.status).to.eq(201);
        context.set("searchFixture", { subCatId: subCat.id, fernName, cactusName });
      });
    });
  });
});

When("the Admin searches for {string} in the dedicated category on Admin Plants", (term) => {
  const { subCatId } = context.get("searchFixture");
  adminPlantsPage.open();
  adminPlantsPage.filterByCategoryId(subCatId);
  adminPlantsPage.searchFor(term);
});

Then("only the matching fern plant appears in the Admin Plants table", () => {
  const { fernName, cactusName } = context.get("searchFixture");
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    const names = rows.map((r) => r.name);
    expect(names).to.include(fernName);
    expect(names).to.not.include(cactusName);
  });
});

When("the Admin searches for an unmatched plant name {string} on Admin Plants", (term) => {
  adminPlantsPage.open();
  adminPlantsPage.searchFor(term);
});

Then("the Admin Plants table displays the empty message {string}", (expectedMsg) => {
  adminPlantsPage.getEmptyMessage().then((msg) => {
    expect(msg).to.eq(expectedMsg);
  });
});

When("the Admin initiates delete for the target plant and cancels the confirmation", () => {
  const plant = context.get("targetPlant");
  adminPlantsPage.open();
  adminPlantsPage.searchFor(plant.name);
  adminPlantsPage.clickDeleteForPlant(plant.name);
  adminPlantsPage.cancelDeleteDialog();
});

Then("no success alert appears and the target plant remains after reload", () => {
  const plant = context.get("targetPlant");
  adminPlantsPage.getAlertText().then((alert) => {
    expect(alert).to.eq("");
  });
  adminPlantsPage.reload();
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows.map((r) => r.name)).to.include(plant.name);
  });
});

When("the Admin deletes the target plant via the UI and confirms the dialog", () => {
  const plant = context.get("targetPlant");
  adminPlantsPage.open();
  adminPlantsPage.searchFor(plant.name);
  adminPlantsPage.clickDeleteForPlant(plant.name);
  adminPlantsPage.confirmDeleteDialog();
});

Then("the Admin Plants alert shows {string} and the plant disappears from Admin and Client catalog", (expectedAlert) => {
  const plant = context.get("targetPlant");
  adminPlantsPage.getAlertText().then((alert) => {
    expect(alert).to.include(expectedAlert);
  });
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows.map((r) => r.name)).to.not.include(plant.name);
  });
  adminPlantsPage.openClientCatalogAndSearch(plant.name).then((gridText) => {
    expect(gridText).to.include("No plants found");
  });
});

Given("two plants with different prices exist in a dedicated category", () => {
  createCategoryPair("SortUI").then(({ subCat }) => {
    const tag = randChars(5);
    const cheapName = `Cheap Fern ${tag}`;
    const expensiveName = `Tall Palm ${tag}`;
    plantListApi.createPlant(context.adminToken, { name: cheapName, categoryId: subCat.id, price: "8.00", quantity: 6 }).then((r1) => {
      expect(r1.status).to.eq(201);
      plantListApi.createPlant(context.adminToken, { name: expensiveName, categoryId: subCat.id, price: "25.00", quantity: 6 }).then((r2) => {
        expect(r2.status).to.eq(201);
        context.set("sortFixture", { subCatId: subCat.id, cheapName, expensiveName });
      });
    });
  });
});

When("the Admin filters the dedicated category and sorts Admin Plants by Price descending", () => {
  const { subCatId } = context.get("sortFixture");
  adminPlantsPage.open();
  adminPlantsPage.filterByCategoryId(subCatId);
  adminPlantsPage.clickPriceSortHeader();
  adminPlantsPage.clickPriceSortHeader();
});

Then("the Price header indicates descending order and the higher-priced plant appears first", () => {
  const { cheapName, expensiveName } = context.get("sortFixture");
  adminPlantsPage.getPriceHeaderAriaSort().then((ariaSort) => {
    expect(ariaSort).to.eq("descending");
  });
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows[0].name).to.eq(expensiveName);
    expect(rows[0].price).to.eq("25.00");
    expect(rows[1].name).to.eq(cheapName);
    expect(rows[1].price).to.eq("8.00");
  });
});

When("the Admin filters Admin Plants for the 11-plant prefix and opens page 2", () => {
  const { prefix, subCatId } = context.get("pagingFixture");
  adminPlantsPage.open();
  adminPlantsPage.filterByCategoryId(subCatId);
  adminPlantsPage.searchFor(prefix);
  adminPlantsPage.goToPage(2);
});

Then("page 2 on Admin Plants shows the 11th plant and summary {string}", (expectedSummary) => {
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows, "Admin Plants page 2 must show the 11th plant instead of No plants found (G28-012)").to.have.length(1);
  });
  adminPlantsPage.getListSummary().then((summary) => {
    expect(summary).to.eq(expectedSummary);
  });
});

// =============================================================================
// UI STEPS — CLIENT REGISTRATION (REG-UI-01 .. REG-UI-09)
// =============================================================================

Given("a Guest opens the Client Registration page", () => {
  clientRegisterPage.open();
});

When("the Guest submits outer-space padded Full Name, Email, and Username", () => {
  const uname = `ru${randChars(6)}`;
  clientRegisterPage.fillForm({
    fullName: `  ${"R".repeat(50)}  `,
    email: `  ${uname}@example.com  `,
    username: `  ${uname}  `,
    password: "RaniPass2",
    confirmPassword: "RaniPass2",
  });
  clientRegisterPage.submit();
});

When("the Guest submits maximum-length valid values in all five fields", () => {
  const tag = randChars(6);
  const local40 = `u${tag}${"b".repeat(40 - 1 - tag.length)}`;
  const domain59 = `${"d".repeat(55)}.com`;
  const maxEmail = `${local40}@${domain59}`; // 40 + 1 + 59 = 100 chars
  const maxUser = `u${tag}${"u".repeat(20 - 1 - tag.length)}`; // 20 chars
  clientRegisterPage.fillForm({
    fullName: "B".repeat(50),
    email: maxEmail,
    username: maxUser,
    password: "Abcdefghijklmnopqrs1",
    confirmPassword: "Abcdefghijklmnopqrs1",
  });
  clientRegisterPage.submit();
});

Then("the Guest is redirected to Client login with message {string} and remains logged out", (expectedMsg) => {
  clientRegisterPage.waitForLoginRedirect();
  clientRegisterPage.getLoginFlashMessage().then((msg) => {
    expect(msg).to.include(expectedMsg);
  });
  clientRegisterPage.isGuestHeaderVisible().then((visible) => {
    expect(visible).to.eq(true);
  });
});

When("the Guest submits an empty registration form", () => {
  clientRegisterPage.submit();
});

Then("the Guest stays on the Registration page and sees all five required-field errors", () => {
  clientRegisterPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/client/register");
  });
  clientRegisterPage.getAllFieldErrors().then((errs) => {
    expect(errs.fullName).to.eq("Full name is required");
    expect(errs.email).to.eq("Email is required");
    expect(errs.username).to.eq("Username is required");
    expect(errs.password).to.eq("Password is required");
    expect(errs.confirmPassword).to.eq("Please confirm your password");
  });
});

When("the Guest submits an invalid UI registration form for case {string}", (caseKey) => {
  const tag = randChars(5);
  const base = {
    fullName: "Rani Silva",
    email: `ui_${tag}@example.com`,
    username: `ui_${tag}`,
    password: "RaniPass2",
    confirmPassword: "RaniPass2",
  };
  const overrides = {
    overlong_full_name: { fullName: "A".repeat(51) },
    single_letter_tld: { email: `rani_${tag}@example.c` },
    hyphen_username: { username: `rani-${tag}` },
    no_uppercase_password: { password: "ranipass2", confirmPassword: "ranipass2" },
    spaced_password_mismatch: { password: " RaniPass2 ", confirmPassword: "RaniPass2" },
  };
  const payload = { ...base, ...overrides[caseKey] };
  context.set("regPayload", payload);
  clientRegisterPage.fillForm(payload);
  clientRegisterPage.submit();
});

Then("the Registration form stays open and shows error {string} on field {string}", (expectedError, fieldName) => {
  clientRegisterPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/client/register");
  });
  clientRegisterPage.getFieldError(fieldName).then((actual) => {
    expect(actual).to.eq(expectedError);
  });
});

Given("the Client is signed in to the Client UI", () => {
  Config.clientCredentials().then(({ username, password }) => {
    clientLoginPage.open();
    clientLoginPage.loginAs(username, password);
    clientLoginPage.waitForCatalogRedirect();
  });
});

When("the signed-in Client navigates to the Registration page", () => {
  clientRegisterPage.visitDirectly();
});

Then("the Client is redirected to the Plant Catalog without seeing the Registration form", () => {
  clientRegisterPage.waitForCatalogRedirect();
  clientRegisterPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/client/plants");
  });
  clientRegisterPage.isRegisterFormPresent().then((present) => {
    expect(present).to.eq(false);
  });
});
