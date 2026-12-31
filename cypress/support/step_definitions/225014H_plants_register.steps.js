import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { authApi } from "../../api/AuthApi";
import { fixtureApi } from "../../api/FixtureApi";
import { plantListApi } from "../../api/PlantListApi";
import { adminPlantsPage } from "../../pages/AdminPlantsPage";
import { clientRegisterPage } from "../../pages/ClientRegisterPage";
import { Config } from "../config";
import { context } from "../context";
import {
  randChars,
  uniqueCategoryName,
  uniquePlantName,
  validRegistrationPayload,
} from "../dataFactory";

function isRedRgb(colorStr) {
  const m = String(colorStr || "").match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i);
  if (!m) return false;
  const [, r, g, b] = m.map(Number);
  return r >= 180 && r > g && r > b;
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
    fixtureApi.createCategory(token, uniqueCategoryName(`${prefix}M`)).then((mainRes) => {
      expect(mainRes.status).to.eq(201);
      const mainCat = mainRes.body.data;
      return fixtureApi.createCategory(token, uniqueCategoryName(`${prefix}S`), mainCat.id).then((subRes) => {
        expect(subRes.status).to.eq(201);
        return { mainCat, subCat: subRes.body.data };
      });
    })
  );
}

function assertVisibleRedError(details, expectedText, fieldLabel) {
  expect(details.visible, `${fieldLabel} error should be visible`).to.eq(true);
  expect(details.isInvalid, `${fieldLabel} input should have is-invalid and aria-invalid`).to.eq(true);
  expect(isRedRgb(details.color), `${fieldLabel} error should be red, got ${details.color}`).to.eq(true);
  expect(details.text).to.eq(expectedText);
}

// =============================================================================
// API STEPS — PLANT LIST & DELETE (PL-API-01 .. PL-API-06, G28-012)
// =============================================================================

Given("a plant-list filtering fixture exists across two main categories", () => {
  ensureAdminToken().then((token) => {
    const tag = randChars(5);
    fixtureApi.createCategory(token, uniqueCategoryName("PM")).then((mainRes) => {
      expect(mainRes.status).to.eq(201);
      const mainCat = mainRes.body.data;

      fixtureApi.createCategory(token, uniqueCategoryName("PS1"), mainCat.id).then((sub1Res) => {
        expect(sub1Res.status).to.eq(201);
        const sub1 = sub1Res.body.data;

        fixtureApi.createCategory(token, uniqueCategoryName("PS2"), mainCat.id).then((sub2Res) => {
          expect(sub2Res.status).to.eq(201);
          const sub2 = sub2Res.body.data;

          fixtureApi.createCategory(token, uniqueCategoryName("OM")).then((outMainRes) => {
            expect(outMainRes.status).to.eq(201);
            fixtureApi.createCategory(token, uniqueCategoryName("OS"), outMainRes.body.data.id).then((outSubRes) => {
              expect(outSubRes.status).to.eq(201);
              const outSub = outSubRes.body.data;

              const bostonName = `Boston Fern ${tag}`;
              const jadeName = `Jade Plant ${tag}`;
              const maidenName = `Maiden Fern ${tag}`;
              const treeName = `Tree Fern ${tag}`;

              fixtureApi.createPlant(token, { name: bostonName, categoryId: sub1.id, price: "15.00", quantity: 4 }).then((r1) => {
                expect(r1.status).to.eq(201);
                fixtureApi.createPlant(token, { name: jadeName, categoryId: sub1.id, price: "9.00", quantity: 8 }).then((r2) => {
                  expect(r2.status).to.eq(201);
                  fixtureApi.createPlant(token, { name: maidenName, categoryId: sub2.id, price: "18.50", quantity: 6 }).then((r3) => {
                    expect(r3.status).to.eq(201);
                    fixtureApi.createPlant(token, { name: treeName, categoryId: outSub.id, price: "22.00", quantity: 5 }).then((r4) => {
                      expect(r4.status).to.eq(201);
                      context.set("filterFixture", {
                        mainCat,
                        sub1,
                        sub2,
                        boston: r1.body.data,
                        maiden: r3.body.data,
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
  const { mainCat } = context.get("filterFixture");
  plantListApi.listPlants(context.adminToken, { categoryId: mainCat.id, search }).then((res) => {
    context.lastResponse = res;
  });
});

Then("the Admin plant list contains only the two matching ferns with all expected fields and types", () => {
  const { mainCat, sub1, sub2, boston, maiden, jadeName, treeName } = context.get("filterFixture");
  const res = context.lastResponse;
  const body = res.body;

  expect(res.headers["content-type"]).to.include("application/json");
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Plants retrieved successfully");
  expect(body.data.page).to.eq(1);
  expect(body.data.size).to.eq(10);
  expect(body.data.totalElements).to.eq(2);
  expect(body.data.totalPages).to.eq(1);
  expect(body.data.first).to.eq(true);
  expect(body.data.last).to.eq(true);
  expect(body.data.content).to.have.length(2);

  const names = body.data.content.map((p) => p.name);
  expect(names).to.include(boston.name);
  expect(names).to.include(maiden.name);
  expect(names).to.not.include(jadeName);
  expect(names).to.not.include(treeName);

  const bostonRow = body.data.content.find((p) => p.name === boston.name);
  const maidenRow = body.data.content.find((p) => p.name === maiden.name);

  expect(bostonRow.id).to.be.a("number").and.to.eq(boston.id);
  expect(bostonRow.categoryId).to.eq(sub1.id);
  expect(bostonRow.categoryName).to.eq(sub1.name);
  expect(bostonRow.parentCategoryId).to.eq(mainCat.id);
  expect(bostonRow.parentCategoryName).to.eq(mainCat.name);
  expect(bostonRow.price).to.be.a("number").and.to.eq(15);
  expect(Number.isInteger(bostonRow.quantity)).to.eq(true);
  expect(bostonRow.quantity).to.eq(4);
  expect(bostonRow.lowStock).to.be.a("boolean").and.to.eq(true);

  expect(maidenRow.id).to.be.a("number").and.to.eq(maiden.id);
  expect(maidenRow.categoryId).to.eq(sub2.id);
  expect(maidenRow.categoryName).to.eq(sub2.name);
  expect(maidenRow.parentCategoryId).to.eq(mainCat.id);
  expect(maidenRow.parentCategoryName).to.eq(mainCat.name);
  expect(maidenRow.price).to.be.a("number").and.to.eq(18.5);
  expect(Number.isInteger(maidenRow.quantity)).to.eq(true);
  expect(maidenRow.quantity).to.eq(6);
  expect(maidenRow.lowStock).to.be.a("boolean").and.to.eq(false);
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

Given("an unused plant fixture exists for plant-list tests", () => {
  createCategoryPair("UN").then(({ subCat }) => {
    const name = uniquePlantName("UnusedDel");
    fixtureApi.createPlant(context.adminToken, { name, categoryId: subCat.id, price: "12.00", quantity: 2 }).then((res) => {
      expect(res.status).to.eq(201);
      context.set("targetPlant", res.body.data);
    });
  });
});

Given("a sold plant fixture exists for plant-list tests", () => {
  createCategoryPair("SL").then(({ subCat }) => {
    const name = uniquePlantName("SoldFern");
    fixtureApi.createPlant(context.adminToken, { name, categoryId: subCat.id, price: "14.00", quantity: 5 }).then((res) => {
      expect(res.status).to.eq(201);
      const plant = res.body.data;
      fixtureApi.createSale(context.adminToken, plant.id, 1).then((saleRes) => {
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

When("the Admin attempts to delete a non-existent plant ID", () => {
  const missingId = 999999000 + Math.floor(Math.random() * 900);
  plantListApi.deletePlant(context.adminToken, missingId).then((res) => {
    context.lastResponse = res;
  });
});

Then("the API response omits data", () => {
  expect(context.lastResponse.body).to.not.have.property("data");
});

Then("the API response omits data and errors", () => {
  expect(context.lastResponse.body).to.not.have.property("data");
  expect(context.lastResponse.body).to.not.have.property("errors");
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
  createCategoryPair("DP").then(({ subCat }) => {
    createCategoryPair("DO").then(({ subCat: outSub }) => {
      const prefix = `DPag${randChars(5)}`;
      const created = [];
      let chain = cy.wrap(null);
      for (let i = 1; i <= 11; i++) {
        const label = String(i).padStart(2, "0");
        chain = chain.then(() =>
          fixtureApi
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
          fixtureApi.createPlant(context.adminToken, {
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

When("the Admin inspects pages 1, 2, 3 at size 10 and page 2 at size 1 for the 11-plant filter", () => {
  const { prefix, subCatId } = context.get("pagingFixture");
  const baseQs = { categoryId: subCatId, search: prefix, sortBy: "price", sortDir: "asc" };
  plantListApi.listPlants(context.adminToken, { ...baseQs, page: 1, size: 10 }).then((p1) => {
    plantListApi.listPlants(context.adminToken, { ...baseQs, page: 2, size: 10 }).then((p2) => {
      plantListApi.listPlants(context.adminToken, { ...baseQs, page: 3, size: 10 }).then((p3) => {
        plantListApi.listPlants(context.adminToken, { ...baseQs, page: 2, size: 1 }).then((s1p2) => {
          context.set("pagingResponses", { p1, p2, p3, s1p2 });
          context.lastResponse = p2;
        });
      });
    });
  });
});

Then("the paginated Admin plant responses return exact ordered IDs including the 11th plant on page 2", () => {
  const { created } = context.get("pagingFixture");
  const { p1, p2, p3, s1p2 } = context.get("pagingResponses");
  const expectedIds = created.map((c) => c.id).sort((a, b) => a - b);

  expect(p1.status).to.eq(200);
  expect(p1.body.success).to.eq(true);
  expect(p1.body.message).to.eq("Plants retrieved successfully");
  expect(p1.body.data.page).to.eq(1);
  expect(p1.body.data.size).to.eq(10);
  expect(p1.body.data.totalElements).to.eq(11);
  expect(p1.body.data.totalPages).to.eq(2);
  expect(p1.body.data.content.map((c) => c.id)).to.deep.eq(expectedIds.slice(0, 10));

  expect(p2.status).to.eq(200);
  expect(p2.body.data.totalElements).to.eq(11);
  expect(p2.body.data.totalPages).to.eq(2);
  expect(p2.body.data.content, "Page 2 at size=10 must return the 11th plant instead of empty list (G28-012)").to.have.length(1);
  expect(p2.body.data.content[0].id).to.eq(expectedIds[10]);
  expect(p2.body.data.content[0].name).to.eq(created[10].name);

  expect(p3.status).to.eq(200);
  expect(p3.body.data.content).to.have.length(0);

  expect(s1p2.status).to.eq(200);
  expect(s1p2.body.data.content).to.have.length(1);
  expect(s1p2.body.data.content[0].id, "Page 2 at size=1 must return the 2nd plant (G28-012)").to.eq(expectedIds[1]);
});

// =============================================================================
// API STEPS — CLIENT REGISTRATION (REG-API-01 .. REG-API-09, G28-004)
// =============================================================================

When("a Guest registers via the API with minimum-length Full Name, Username, and Password", () => {
  ensureAdminToken().then((token) => {
    const pickUnusedMinUsername = (attemptsLeft = 5) => {
      const candidate = `n${randChars(3)}`;
      return fixtureApi.searchUsers(token, candidate, 100).then((res) => {
        const exists = res.body.data.content.some((u) => u.username.toLowerCase() === candidate);
        if (!exists || attemptsLeft <= 1) return candidate;
        return pickUnusedMinUsername(attemptsLeft - 1);
      });
    };
    pickUnusedMinUsername().then((uname) => {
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
  });
});

Then("the registration succeeds with active CLIENT fields and no sensitive properties", () => {
  const payload = context.get("regPayload");
  const res = context.lastResponse;
  const body = res.body;

  expect(res.status).to.eq(201);
  expect(res.headers["content-type"]).to.include("application/json");
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Registration successful. Please log in.");
  expect(body.data.id).to.be.a("number");
  expect(body.data.fullName).to.eq(payload.fullName);
  expect(body.data.username).to.eq(payload.username);
  expect(body.data.email).to.eq(payload.email);
  expect(body.data.role).to.eq("CLIENT");
  expect(body.data.status).to.eq("ACTIVE");
  expect(body.data.registeredAt).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.*Z$/);
  expect(body.data).to.not.have.property("token");
  expect(body.data).to.not.have.property("password");
  expect(body.data).to.not.have.property("passwordHash");
  expect(body.data).to.not.have.property("hash");
  context.set("registeredUserId", body.data.id);
});

Then("a follow-up Admin users search finds the newly registered account", () => {
  const payload = context.get("regPayload");
  const expectedId = context.get("registeredUserId");
  ensureAdminToken().then((token) => {
    fixtureApi.searchUsers(token, payload.username).then((res) => {
      expect(res.status).to.eq(200);
      const found = res.body.data.content.find((u) => u.username === payload.username);
      expect(found, "Registered user should exist in Admin Users").to.not.be.undefined;
      expect(found.id).to.eq(expectedId);
      expect(found.email).to.eq(payload.email);
      expect(found.role).to.eq("CLIENT");
    });
  });
});

When("a Guest attempts to register with the existing username and a new email", () => {
  const existing = context.get("existingUser");
  const payload = {
    ...existing,
    email: `dup_${existing.username}@example.com`,
  };
  context.set("regPayload", payload);
  authApi.clientRegister(payload).then((res) => {
    context.lastResponse = res;
  });
});

When("a Guest submits an API registration with field {string} set to {string}", (field, invalidValue) => {
  const payload = validRegistrationPayload({ [field]: invalidValue });
  context.set("regPayload", payload);
  authApi.clientRegister(payload).then((res) => {
    context.lastResponse = res;
  });
});

Then("the API validation error for field {string} is {string}", (field, expectedMsg) => {
  expect(context.lastResponse.body.success).to.eq(false);
  expect(context.lastResponse.body.message).to.eq("Validation failed");
  expect(context.lastResponse.body.errors[field]).to.eq(expectedMsg);
});

Then("a follow-up Admin users search confirms the attempted username was not created", () => {
  const payload = context.get("regPayload");
  ensureAdminToken().then((token) => {
    fixtureApi.searchUsers(token, payload.username).then((res) => {
      expect(res.status).to.eq(200);
      const match = res.body.data.content.find(
        (u) => u.username.toLowerCase() === payload.username.toLowerCase()
      );
      expect(match).to.be.undefined;
    });
  });
});

Given("a registered Client account already exists for registration tests", () => {
  const payload = validRegistrationPayload();
  context.set("existingUser", payload);
  authApi.clientRegister(payload, { includeXRequestedWith: true }).then((res) => {
    expect(res.status).to.eq(201);
    context.set("existingUserId", res.body.data.id);
  });
});

Given("an inactive Client account exists for registration tests", () => {
  const payload = validRegistrationPayload();
  context.set("inactiveUser", payload);
  authApi.clientRegister(payload, { includeXRequestedWith: true }).then((res) => {
    expect(res.status).to.eq(201);
    const userId = res.body.data.id;
    context.set("inactiveUserId", userId);
    ensureAdminToken().then((token) => {
      fixtureApi.deactivateUser(token, userId).then((deactRes) => {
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
    fixtureApi.searchUsers(token, inactive.username).then((res) => {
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

Given("a Guest has registered a fresh Client account directly via the API", () => {
  const payload = validRegistrationPayload();
  context.set("regPayload", payload);
  authApi.clientRegister(payload, { includeXRequestedWith: false }).then((res) => {
    expect(res.status).to.eq(201);
    expect(res.body.data.status).to.eq("ACTIVE");
    context.set("registeredUserId", res.body.data.id);
  });
});

When("that newly registered Client logs in via the API", () => {
  const payload = context.get("regPayload");
  authApi.clientLogin(payload.username, payload.password).then((res) => {
    context.lastResponse = res;
  });
});

Then("the Client login returns status 200 with a working Bearer token", () => {
  const payload = context.get("regPayload");
  const res = context.lastResponse;
  expect(
    res.status,
    "Direct API registration should allow immediate login without X-Requested-With (G28-004)"
  ).to.eq(200);
  expect(res.body.success).to.eq(true);
  expect(res.body.message).to.eq("Login successful");
  expect(res.body.data.token).to.be.a("string").and.not.be.empty;

  authApi.clientMe(res.body.data.token).then((meRes) => {
    expect(meRes.status).to.eq(200);
    expect(meRes.body.data.username).to.eq(payload.username);
  });
});

When("a Guest sends a plain text registration request body", () => {
  const payload = validRegistrationPayload();
  context.set("regPayload", payload);
  authApi.clientRegisterRaw(JSON.stringify(payload), "text/plain").then((res) => {
    context.lastResponse = res;
  });
});

// =============================================================================
// UI STEPS — ADMIN PLANTS (PL-UI-01 .. PL-UI-06, G28-005, G28-012)
// =============================================================================

Given("two plants exist with quantities 4 and 5 in two distinct sub-categories", () => {
  createCategoryPair("B1").then(({ subCat: sub1 }) => {
    createCategoryPair("B2").then(({ subCat: sub2 }) => {
      const tag = randChars(5);
      const lowName = `Badge4 ${tag}`;
      const normalName = `Badge5 ${tag}`;
      fixtureApi.createPlant(context.adminToken, { name: lowName, categoryId: sub1.id, price: "12.5", quantity: 4 }).then((r1) => {
        expect(r1.status).to.eq(201);
        fixtureApi.createPlant(context.adminToken, { name: normalName, categoryId: sub2.id, price: "18", quantity: 5 }).then((r2) => {
          expect(r2.status).to.eq(201);
          context.set("badgeFixture", {
            tag,
            sub1Name: sub1.name,
            sub2Name: sub2.name,
            lowPlant: r1.body.data,
            normalPlant: r2.body.data,
          });
        });
      });
    });
  });
});

When("the Admin searches for the stock-badge fixture pair on the Admin Plants page", () => {
  const { tag } = context.get("badgeFixture");
  adminPlantsPage.open();
  adminPlantsPage.searchFor(tag);
});

Then("quantity 4 shows a yellow Low badge, quantity 5 shows no Low badge, and prices use two decimals", () => {
  const { lowPlant, normalPlant, sub1Name, sub2Name } = context.get("badgeFixture");

  // Cross-check API lowStock flags first to document API vs UI mismatch on G28-005
  plantListApi.getPlant(context.adminToken, lowPlant.id).then((r4) => {
    expect(r4.body.data.lowStock).to.eq(true);
  });
  plantListApi.getPlant(context.adminToken, normalPlant.id).then((r5) => {
    expect(r5.body.data.lowStock).to.eq(false);
  });

  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows).to.have.length(2);
    const row4 = rows.find((r) => r.name === lowPlant.name);
    const row5 = rows.find((r) => r.name === normalPlant.name);
    expect(row4, "Quantity-4 plant row should be visible").to.not.be.undefined;
    expect(row5, "Quantity-5 plant row should be visible").to.not.be.undefined;

    expect(row4.category).to.eq(sub1Name);
    expect(row4.price).to.eq("12.50");
    expect(row4.quantity).to.eq("4");
    expect(row4.hasLowBadge).to.eq(true);
    expect(row4.lowBadgeText).to.eq("Low");
    expect(row4.lowBadgeIsYellow).to.eq(true);
    expect(row4.hasEdit).to.eq(true);
    expect(row4.hasDelete).to.eq(true);

    expect(row5.category).to.eq(sub2Name);
    expect(row5.price).to.eq("18.00");
    expect(row5.quantity).to.eq("5");
    expect(row5.hasLowBadge, "Quantity 5 must NOT show a Low badge per SRS 6.4.1 (G28-005)").to.eq(false);
    expect(row5.hasEdit).to.eq(true);
    expect(row5.hasDelete).to.eq(true);
  });
});

Given("a fern plant and a cactus plant exist in a dedicated plant-list category", () => {
  createCategoryPair("SU").then(({ subCat }) => {
    const tag = randChars(5);
    const fernName = `Blue Fern ${tag}`;
    const cactusName = `Desert Cactus ${tag}`;
    fixtureApi.createPlant(context.adminToken, { name: fernName, categoryId: subCat.id, price: "10.00", quantity: 6 }).then((r1) => {
      expect(r1.status).to.eq(201);
      fixtureApi.createPlant(context.adminToken, { name: cactusName, categoryId: subCat.id, price: "12.00", quantity: 6 }).then((r2) => {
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

Then("only the single matching fern plant appears in the Admin Plants table", () => {
  const { fernName, cactusName } = context.get("searchFixture");
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows).to.have.length(1);
    expect(rows[0].name).to.eq(fernName);
    expect(rows.map((r) => r.name)).to.not.include(cactusName);
  });
});

When("the Admin searches for an unmatched plant name {string} on Admin Plants", (term) => {
  adminPlantsPage.open();
  adminPlantsPage.searchFor(term);
});

Then("the Admin Plants table displays zero rows and empty message {string}", (expectedMsg) => {
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows).to.have.length(0);
  });
  adminPlantsPage.getEmptyMessage().then((msg) => {
    expect(msg).to.eq(expectedMsg);
  });
});

When("the Admin opens delete confirmation for the target plant and cancels it", () => {
  const plant = context.get("targetPlant");
  adminPlantsPage.open();
  adminPlantsPage.searchFor(plant.name);
  adminPlantsPage.clickDeleteForPlant(plant.name);
  adminPlantsPage.getConfirmDialogMessage().then((msg) => {
    context.set("confirmPromptText", msg);
  });
  adminPlantsPage.cancelDeleteDialog();
});

Then("the delete prompt matches SRS text, no alert appears, and the plant remains after reload", () => {
  const plant = context.get("targetPlant");
  expect(context.get("confirmPromptText")).to.eq(
    `Are you sure you want to delete the plant "${plant.name}"?`
  );
  adminPlantsPage.getAlertText().then((alert) => {
    expect(alert).to.eq("");
  });
  adminPlantsPage.reload();
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows.map((r) => r.name)).to.include(plant.name);
  });
});

When("the Admin confirms deletion of the target plant on Admin Plants", () => {
  const plant = context.get("targetPlant");
  adminPlantsPage.open();
  adminPlantsPage.searchFor(plant.name);
  adminPlantsPage.clickDeleteForPlant(plant.name);
  adminPlantsPage.getConfirmDialogMessage().then((msg) => {
    context.set("confirmPromptText", msg);
  });
  adminPlantsPage.confirmDeleteDialog();
});

Then("the Admin Plants alert equals {string} and the plant is gone from Admin and public API", (expectedAlert) => {
  const plant = context.get("targetPlant");
  expect(context.get("confirmPromptText")).to.eq(
    `Are you sure you want to delete the plant "${plant.name}"?`
  );
  adminPlantsPage.getAlertText().then((alert) => {
    expect(alert).to.eq(expectedAlert);
  });
  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows.map((r) => r.name)).to.not.include(plant.name);
  });
  plantListApi.getPublicPlant(plant.id).then((res) => {
    expect(res.status).to.eq(404);
    expect(res.body.message).to.eq("Plant not found");
  });
});

Given("two plants with different prices exist in a dedicated plant-list category", () => {
  createCategoryPair("SO").then(({ subCat }) => {
    const tag = randChars(5);
    const cheapName = `Cheap Fern ${tag}`;
    const expensiveName = `Tall Palm ${tag}`;
    fixtureApi.createPlant(context.adminToken, { name: cheapName, categoryId: subCat.id, price: "8.00", quantity: 6 }).then((r1) => {
      expect(r1.status).to.eq(201);
      fixtureApi.createPlant(context.adminToken, { name: expensiveName, categoryId: subCat.id, price: "25.00", quantity: 6 }).then((r2) => {
        expect(r2.status).to.eq(201);
        context.set("sortFixture", { subCatId: subCat.id, cheapName, expensiveName });
      });
    });
  });
});

When("the Admin filters the dedicated category and toggles Price sort twice on Admin Plants", () => {
  const { subCatId } = context.get("sortFixture");
  adminPlantsPage.open();
  adminPlantsPage.filterByCategoryId(subCatId);

  adminPlantsPage.clickPriceSortHeader("ascending");
  adminPlantsPage.getPriceHeaderAriaSort().then((ascSort) => {
    adminPlantsPage.getVisiblePlantRows().then((ascRows) => {
      context.set("ascSortResult", { ariaSort: ascSort, rows: ascRows });
    });
  });

  adminPlantsPage.clickPriceSortHeader("descending");
  adminPlantsPage.getPriceHeaderAriaSort().then((descSort) => {
    adminPlantsPage.getVisiblePlantRows().then((descRows) => {
      context.set("descSortResult", { ariaSort: descSort, rows: descRows });
    });
  });
});

Then("Price sort orders cheap-first on first click and expensive-first on second click", () => {
  const { cheapName, expensiveName } = context.get("sortFixture");
  const asc = context.get("ascSortResult");
  const desc = context.get("descSortResult");

  expect(asc.ariaSort).to.eq("ascending");
  expect(asc.rows[0].name).to.eq(cheapName);
  expect(asc.rows[0].price).to.eq("8.00");
  expect(asc.rows[1].name).to.eq(expensiveName);
  expect(asc.rows[1].price).to.eq("25.00");

  expect(desc.ariaSort).to.eq("descending");
  expect(desc.rows[0].name).to.eq(expensiveName);
  expect(desc.rows[0].price).to.eq("25.00");
  expect(desc.rows[1].name).to.eq(cheapName);
  expect(desc.rows[1].price).to.eq("8.00");
});

When("the Admin filters Admin Plants for the 11-plant prefix and opens page 2", () => {
  const { prefix, subCatId } = context.get("pagingFixture");
  adminPlantsPage.open();
  adminPlantsPage.filterByCategoryId(subCatId);
  adminPlantsPage.searchFor(prefix);
  adminPlantsPage.goToPage(2);
});

Then("page 2 shows the 11th plant with summary {string} and deleting it leaves 10 survivors on page 1", (expectedSummary) => {
  const { created } = context.get("pagingFixture");
  const eleventh = created[10];

  adminPlantsPage.getVisiblePlantRows().then((rows) => {
    expect(rows, "Admin Plants page 2 must show the 11th plant instead of No plants found (G28-012)").to.have.length(1);
    expect(rows[0].id).to.eq(eleventh.id);
    expect(rows[0].name).to.eq(eleventh.name);
  });
  adminPlantsPage.getListSummary().then((summary) => {
    expect(summary).to.eq(expectedSummary);
  });

  // Full DX-ADM-03 post-page-2 delete & survivor check (executes once G28-012 is fixed)
  adminPlantsPage.clickDeleteForPlant(eleventh.name);
  adminPlantsPage.confirmDeleteDialog();
  adminPlantsPage.getVisiblePlantRows().then((survivors) => {
    expect(survivors).to.have.length(10);
    expect(survivors.map((r) => r.id)).to.not.include(eleventh.id);
  });
  plantListApi.getPlant(context.adminToken, eleventh.id).then((res) => {
    expect(res.status).to.eq(404);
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
  const maxEmail = `${local40}@${domain59}`;
  const maxUser = `u${tag}${"u".repeat(20 - 1 - tag.length)}`;
  clientRegisterPage.fillForm({
    fullName: "B".repeat(50),
    email: maxEmail,
    username: maxUser,
    password: "Abcdefghijklmnopqrs1",
    confirmPassword: "Abcdefghijklmnopqrs1",
  });
  clientRegisterPage.submit();
});

Then("the Guest is redirected to Client login with exact message {string} and remains logged out", (expectedMsg) => {
  clientRegisterPage.waitForLoginRedirect();
  clientRegisterPage.getLoginFlashMessage().then((msg) => {
    expect(msg).to.eq(expectedMsg);
  });
  clientRegisterPage.isGuestHeaderVisible().then((visible) => {
    expect(visible).to.eq(true);
  });
});

When("the Guest submits an empty registration form", () => {
  clientRegisterPage.submit();
});

Then("the Guest stays on the Registration page and sees all five visible red required-field errors", () => {
  clientRegisterPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/client/register");
  });
  clientRegisterPage.getAllFieldErrorDetails().then((errs) => {
    assertVisibleRedError(errs.fullName, "Full name is required", "fullName");
    assertVisibleRedError(errs.email, "Email is required", "email");
    assertVisibleRedError(errs.username, "Username is required", "username");
    assertVisibleRedError(errs.password, "Password is required", "password");
    assertVisibleRedError(errs.confirmPassword, "Please confirm your password", "confirmPassword");
  });
});

When("the Guest submits a UI registration with field {string} set to {string}", (field, invalidValue) => {
  const payload = validRegistrationPayload();
  if (field === "confirmPassword" && invalidValue === "mismatch_space") {
    payload.password = " RaniPass2 ";
    payload.confirmPassword = "RaniPass2";
  } else if (field === "password") {
    payload.password = invalidValue;
    payload.confirmPassword = invalidValue;
  } else {
    payload[field] = invalidValue;
  }
  context.set("regPayload", payload);
  clientRegisterPage.fillForm(payload);
  clientRegisterPage.submit();
});

Then("the Registration form stays open and shows visible red error {string} on field {string}", (expectedError, fieldName) => {
  clientRegisterPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/client/register");
  });
  clientRegisterPage.getFieldErrorDetails(fieldName).then((details) => {
    assertVisibleRedError(details, expectedError, fieldName);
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
