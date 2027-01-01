import { authApi } from "../api/AuthApi";
import { fixtureApi } from "../api/FixtureApi";
import { plantApi } from "../api/PlantApi";
import { Config } from "./config";
import { context } from "./context";
import { randChars, uniqueCategoryName, uniquePlantName, validRegistrationPayload } from "./dataFactory";

/**
 * Fixture builders and cleanup for 225025R Plant Add/Edit and Buy Plant scenarios.
 * Everything a scenario creates is remembered in the context and removed again after the scenario.
 */
function remember(key, value, atFront = false) {
  const list = context.get(key) || [];
  if (atFront) list.unshift(value);
  else list.push(value);
  context.set(key, list);
}

export function trackPlant(plant) {
  remember("cleanupPlants", { id: plant.id, name: plant.name });
}

export function trackPlantName(name) {
  remember("cleanupNames", name);
}

export function ensureAdminToken() {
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

export function seedFixtureCategory() {
  return ensureAdminToken().then((token) =>
    fixtureApi.createCategory(token, uniqueCategoryName("PM")).then((mainRes) => {
      expect(mainRes.status, "fixture main category").to.eq(201);
      const main = mainRes.body.data;
      remember("cleanupCategories", main.id);
      return fixtureApi.createCategory(token, uniqueCategoryName("PS"), main.id).then((subRes) => {
        expect(subRes.status, "fixture sub-category").to.eq(201);
        const sub = subRes.body.data;
        remember("cleanupCategories", sub.id, true);
        context.set("fixtureCategory", { main, sub });
        return { main, sub };
      });
    })
  );
}

export function seedPlant(prefix, price, quantity) {
  const existing = context.get("fixtureCategory");
  const category = existing ? cy.wrap(existing) : seedFixtureCategory();
  return category.then(({ sub }) =>
    fixtureApi
      .createPlant(context.adminToken, { name: uniquePlantName(prefix), categoryId: sub.id, price, quantity })
      .then((res) => {
        expect(res.status, "fixture plant").to.eq(201);
        trackPlant(res.body.data);
        context.set("plant", res.body.data);
        return res.body.data;
      })
  );
}

/** Creates the given main categories (each with its sub-categories) and records what the list should return. */
export function seedSubCategoryLayout(layout) {
  // the database already holds other categories, so the main names get a random suffix
  const tag = randChars(3);
  const expected = [];
  context.set("expectedSubs", expected);
  return ensureAdminToken().then((token) => {
    layout.forEach(({ main, subs }) => {
      const mainName = `${main}${tag}`;
      fixtureApi.createCategory(token, mainName).then((mainRes) => {
        expect(mainRes.status, `create ${mainName}`).to.eq(201);
        const mainId = mainRes.body.data.id;
        remember("cleanupCategories", mainId);
        remember("mainIds", mainId);
        subs.forEach((subName) => {
          fixtureApi.createCategory(token, subName, mainId).then((subRes) => {
            expect(subRes.status, `create ${subName}`).to.eq(201);
            remember("cleanupCategories", subRes.body.data.id, true);
            expected.push({ id: subRes.body.data.id, name: subName, parentId: mainId, parentName: mainName });
          });
        });
      });
    });
  });
}

export function seedSecondClient() {
  const payload = validRegistrationPayload();
  return authApi.clientRegister(payload, { includeXRequestedWith: true }).then((registered) => {
    expect(registered.status, "second Client registration").to.eq(201);
    return authApi.clientLogin(payload.username, payload.password).then((login) => {
      expect(login.status, "second Client login").to.eq(200);
      context.set("secondClientToken", login.body.data.token);
    });
  });
}

function removePlant(token, plant) {
  return plantApi.listSales(token, { search: plant.name, size: 100 }).then((res) => {
    const sales = res.status === 200 ? res.body.data.content.filter((s) => s.plantId === plant.id) : [];
    sales.forEach((sale) => plantApi.deleteSale(token, sale.id));
    return plantApi.deletePlant(token, plant.id);
  });
}

function removePlantsNamed(token, name) {
  return plantApi.searchPlants(token, name).then((res) => {
    const found = res.status === 200 ? res.body.data.content : [];
    found.filter((p) => p.name.toLowerCase() === name.toLowerCase()).forEach((p) => removePlant(token, p));
  });
}

// afterEach and not a Cucumber After hook: After doesn't run when a Cypress command fails,
// so the bug scenarios would leave their data in the DB
afterEach(() => {
  const plants = context.get("cleanupPlants") || [];
  const names = context.get("cleanupNames") || [];
  const categories = context.get("cleanupCategories") || [];
  if (plants.length + names.length + categories.length === 0) return;

  Config.adminCredentials()
    .then(({ username, password }) => authApi.adminLogin(username, password))
    .then((res) => {
      const token = res.body.data.token;
      plants.forEach((plant) => removePlant(token, plant));
      names.forEach((name) => removePlantsNamed(token, name));
      categories.forEach((id) => plantApi.deleteCategory(token, id));
    });
});
