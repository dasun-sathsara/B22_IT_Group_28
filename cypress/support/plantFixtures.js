import { authApi } from "../api/AuthApi";
import { fixtureApi } from "../api/FixtureApi";
import { Config } from "./config";
import { context } from "./context";
import { randChars, uniqueCategoryName, uniquePlantName } from "./dataFactory";

/**
 * Reusable API fixture builders for 225014H Plant List & Registration scenarios.
 * Keeps step definitions thin and free of nested Cypress command chains.
 */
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

export function createCategoryPair(prefix) {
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

export function seedFilterPlantsFixture() {
  return ensureAdminToken().then((token) => {
    const tag = randChars(5);
    return fixtureApi.createCategory(token, uniqueCategoryName("PM")).then((mainRes) => {
      expect(mainRes.status).to.eq(201);
      const mainCat = mainRes.body.data;
      return fixtureApi.createCategory(token, uniqueCategoryName("PS1"), mainCat.id).then((sub1Res) => {
        expect(sub1Res.status).to.eq(201);
        const sub1 = sub1Res.body.data;
        return fixtureApi.createCategory(token, uniqueCategoryName("PS2"), mainCat.id).then((sub2Res) => {
          expect(sub2Res.status).to.eq(201);
          const sub2 = sub2Res.body.data;
          return createCategoryPair("OM").then(({ subCat: outSub }) => {
            const bostonName = `Boston Fern ${tag}`;
            const jadeName = `Jade Plant ${tag}`;
            const maidenName = `Maiden Fern ${tag}`;
            const treeName = `Tree Fern ${tag}`;
            return fixtureApi.createPlant(token, { name: bostonName, categoryId: sub1.id, price: "15.00", quantity: 4 }).then((r1) => {
              expect(r1.status).to.eq(201);
              return fixtureApi.createPlant(token, { name: jadeName, categoryId: sub1.id, price: "9.00", quantity: 8 }).then((r2) => {
                expect(r2.status).to.eq(201);
                return fixtureApi.createPlant(token, { name: maidenName, categoryId: sub2.id, price: "18.50", quantity: 6 }).then((r3) => {
                  expect(r3.status).to.eq(201);
                  return fixtureApi.createPlant(token, { name: treeName, categoryId: outSub.id, price: "22.00", quantity: 5 }).then((r4) => {
                    expect(r4.status).to.eq(201);
                    return {
                      mainCat,
                      sub1,
                      sub2,
                      boston: r1.body.data,
                      maiden: r3.body.data,
                      jadeName,
                      treeName,
                    };
                  });
                });
              });
            });
          });
        });
      });
    });
  });
}

export function seedUnusedPlantFixture(prefix = "UnusedDel") {
  return createCategoryPair("UN").then(({ subCat }) =>
    fixtureApi
      .createPlant(context.adminToken, {
        name: uniquePlantName(prefix),
        categoryId: subCat.id,
        price: "12.00",
        quantity: 2,
      })
      .then((res) => {
        expect(res.status).to.eq(201);
        return res.body.data;
      })
  );
}

export function seedSoldPlantFixture() {
  return createCategoryPair("SL").then(({ subCat }) =>
    fixtureApi
      .createPlant(context.adminToken, {
        name: uniquePlantName("SoldFern"),
        categoryId: subCat.id,
        price: "14.00",
        quantity: 5,
      })
      .then((res) => {
        expect(res.status).to.eq(201);
        const plant = res.body.data;
        return fixtureApi.createSale(context.adminToken, plant.id, 1).then((saleRes) => {
          expect(saleRes.status).to.eq(201);
          return plant;
        });
      })
  );
}

export function seedPagingPlantsFixture() {
  return createCategoryPair("DP").then(({ subCat }) =>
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
      return chain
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
          return { prefix, subCatId: subCat.id, created };
        });
    })
  );
}

export function seedStockBadgeFixture() {
  return createCategoryPair("B1").then(({ subCat: sub1 }) =>
    createCategoryPair("B2").then(({ subCat: sub2 }) => {
      const tag = randChars(5);
      return fixtureApi
        .createPlant(context.adminToken, { name: `Badge4 ${tag}`, categoryId: sub1.id, price: "12.5", quantity: 4 })
        .then((r1) => {
          expect(r1.status).to.eq(201);
          return fixtureApi
            .createPlant(context.adminToken, { name: `Badge5 ${tag}`, categoryId: sub2.id, price: "18", quantity: 5 })
            .then((r2) => {
              expect(r2.status).to.eq(201);
              return {
                tag,
                sub1Name: sub1.name,
                sub2Name: sub2.name,
                lowPlant: r1.body.data,
                normalPlant: r2.body.data,
              };
            });
        });
    })
  );
}

export function pickUnusedMinUsername(attemptsLeft = 5) {
  return ensureAdminToken().then((token) => {
    const candidate = `n${randChars(3)}`;
    return fixtureApi.searchUsers(token, candidate, 100).then((res) => {
      const exists = res.body.data.content.some((u) => u.username.toLowerCase() === candidate);
      if (!exists || attemptsLeft <= 1) return candidate;
      return pickUnusedMinUsername(attemptsLeft - 1);
    });
  });
}
