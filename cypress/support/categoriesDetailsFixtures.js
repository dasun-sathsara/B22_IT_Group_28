import { authApi } from "../api/AuthApi";
import { categoryApi } from "../api/CategoryApi";
import { fixtureApi } from "../api/FixtureApi";
import { Config } from "./config";
import { randChars, uniqueCategoryName, uniquePlantName } from "./dataFactory";
import { ensureAdminToken } from "./plantFixtures";

/**
 * Reusable API fixture builders for 225068B Admin Categories and Client Plant Details scenarios.
 * Main categories always get unique names, so sub-categories can keep readable names such as "Herbs"
 * (SRS 6.3.2: names are unique only within the same parent).
 */
export function seedCategory(name, parentId = null) {
  return ensureAdminToken().then((token) =>
    fixtureApi.createCategory(token, name, parentId).then((res) => {
      expect(res.status, `Fixture category "${name}" should be created`).to.eq(201);
      return res.body.data;
    })
  );
}

export function seedMainCategory(prefix) {
  return seedCategory(uniqueCategoryName(prefix));
}

export function seedMainWithSub(mainPrefix, subName) {
  return seedMainCategory(mainPrefix).then((main) =>
    seedCategory(subName, main.id).then((sub) => ({ main, sub }))
  );
}

export function seedPlantInSub({ mainPrefix, subName, plantPrefix, price = 12.5, quantity = 5 }) {
  return seedMainWithSub(mainPrefix, subName).then(({ main, sub }) =>
    ensureAdminToken().then((token) =>
      fixtureApi
        .createPlant(token, { name: uniquePlantName(plantPrefix), categoryId: sub.id, price, quantity })
        .then((res) => {
          expect(res.status, `Fixture plant "${plantPrefix}" should be created`).to.eq(201);
          return { main, sub, plant: res.body.data };
        })
    )
  );
}

/** Zulu is created before Alpha, so ordering by parent name differs from ordering by parent ID. */
export function seedParentSortCategories() {
  const tag = randChars(5);
  return seedCategory(`Zulu${tag}`).then((zulu) =>
    seedCategory(`Alph${tag}`).then((alpha) =>
      seedCategory(`ZSub${tag}`, zulu.id).then((zuluSub) =>
        seedCategory(`ASub${tag}`, alpha.id).then((alphaSub) => ({ tag, zulu, alpha, zuluSub, alphaSub }))
      )
    )
  );
}

/** Creates "<prefix>01" .. "<prefix>NN" under one new main category, enough to need a second page. */
export function seedPagedSubCategories(count) {
  const prefix = `Grp${randChars(4)}`;
  const created = [];
  return seedMainCategory("Ind").then((main) => {
    let chain = cy.wrap(null);
    for (let i = 1; i <= count; i++) {
      chain = chain.then(() =>
        seedCategory(`${prefix}${String(i).padStart(2, "0")}`, main.id).then((sub) => {
          created.push(sub);
        })
      );
    }
    return chain.then(() => ({ prefix, main, created }));
  });
}

/** Short names can collide with earlier runs, so check that no main category already uses the name. */
export function pickUnusedMainCategoryName(length, attemptsLeft = 5) {
  const candidate = randChars(length);
  return ensureAdminToken().then((token) =>
    categoryApi.listMainCategories(token).then((res) => {
      const taken = res.body.data.some((c) => c.name.toLowerCase() === candidate.toLowerCase());
      if (!taken || attemptsLeft <= 1) return candidate;
      return pickUnusedMainCategoryName(length, attemptsLeft - 1);
    })
  );
}

/** Returns a fresh token for "Admin" or "Client", and null for "Guest" (no Authorization header). */
export function tokenForCaller(caller) {
  if (caller === "Admin") return ensureAdminToken();
  if (caller === "Guest") return cy.wrap(null);
  return Config.clientCredentials().then(({ username, password }) =>
    authApi.clientLogin(username, password).then((res) => {
      expect(res.status, "Client fixture login should succeed").to.eq(200);
      return res.body.data.token;
    })
  );
}
