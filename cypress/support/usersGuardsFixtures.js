import { authApi } from "../api/AuthApi";
import { fixtureApi } from "../api/FixtureApi";
import { userApi } from "../api/UserApi";
import { Config } from "./config";
import { context } from "./context";
import {
  randChars,
  uniqueCategoryName,
  uniquePlantName,
  uniqueUsername,
  validRegistrationPayload,
} from "./dataFactory";

/**
 * Reusable API fixture builders for 225029H User Management, Navigation & Access Guard scenarios.
 * Always passes { includeXRequestedWith: true } when registering reusable Clients so fixture
 * accounts can log in cleanly without triggering known bug G28-004.
 */
export function ensureAdminToken() {
  if (context.adminToken && context.get("adminUserId")) {
    return cy.wrap(context.adminToken);
  }
  return Config.adminCredentials().then(({ username, password }) =>
    authApi.adminLogin(username, password).then((res) => {
      expect(res.status, "Admin fixture login should succeed").to.eq(200);
      context.adminToken = res.body.data.token;
      if (res.body.data.user && res.body.data.user.id) {
        context.set("adminUserId", res.body.data.user.id);
      }
      return context.adminToken;
    })
  );
}

export function registerReusableClient(overrides = {}) {
  const uname = overrides.username || uniqueUsername(overrides.prefix || "usr");
  const password = overrides.password || "ValidPass1";
  const payload = validRegistrationPayload({
    fullName: overrides.fullName || "Test Client",
    email: overrides.email || `${uname}@example.com`,
    username: uname,
    password,
    confirmPassword: password,
  });

  return authApi
    .clientRegister(payload, { includeXRequestedWith: true })
    .then((res) => {
      expect(res.status, `Fixture client registration for ${uname} should succeed`).to.eq(201);
      return {
        user: res.body.data,
        credentials: { username: uname, password },
      };
    });
}

export function registerAndLoginClient(overrides = {}) {
  return registerReusableClient(overrides).then(({ user, credentials }) =>
    authApi.clientLogin(credentials.username, credentials.password).then((loginRes) => {
      expect(loginRes.status, `Fixture client login for ${credentials.username} should succeed`).to.eq(200);
      return {
        user,
        token: loginRes.body.data.token,
        credentials,
      };
    })
  );
}

export function seedPlantForPurchase(prefix = "Usr") {
  return ensureAdminToken().then((adminToken) =>
    fixtureApi.createCategory(adminToken, uniqueCategoryName(`${prefix}M`)).then((mainRes) => {
      expect(mainRes.status).to.eq(201);
      return fixtureApi
        .createCategory(adminToken, uniqueCategoryName(`${prefix}S`), mainRes.body.data.id)
        .then((subRes) => {
          expect(subRes.status).to.eq(201);
          return fixtureApi
            .createPlant(adminToken, {
              name: uniquePlantName(prefix),
              categoryId: subRes.body.data.id,
              price: "15.00",
              quantity: 10,
            })
            .then((plantRes) => {
              expect(plantRes.status).to.eq(201);
              return {
                mainCat: mainRes.body.data,
                subCat: subRes.body.data,
                plant: plantRes.body.data,
              };
            });
        });
    })
  );
}

export function seedClientWithPurchase({ prefix = "buy", plantPrefix = "OffLily", deactivate = false } = {}) {
  return ensureAdminToken().then((adminToken) =>
    registerAndLoginClient({ prefix }).then(({ user, token, credentials }) =>
      seedPlantForPurchase(plantPrefix).then(({ plant }) =>
        userApi.createClientPurchase(token, plant.id, 1).then((purchaseRes) => {
          expect(purchaseRes.status, "Fixture client purchase should succeed").to.eq(201);
          return userApi.listSales(adminToken, { search: user.username, size: 100 }).then((salesRes) => {
            expect(salesRes.status).to.eq(200);
            const match = salesRes.body.data.content.find(
              (s) => s.plantName === plant.name && s.customer === user.username
            );
            expect(match, "Recorded purchase should appear in Admin sales").to.not.be.undefined;
            if (deactivate) {
              return fixtureApi.deactivateUser(adminToken, user.id).then((deactRes) => {
                expect(deactRes.status).to.eq(200);
                return {
                  user: deactRes.body.data,
                  token,
                  credentials,
                  plant,
                  purchaseId: match.id,
                };
              });
            }
            return { user, token, credentials, plant, purchaseId: match.id };
          });
        })
      )
    )
  );
}

export function seedUserListPair() {
  const tag = randChars(5);
  return registerReusableClient({
    username: `lold_${tag}`,
    fullName: "List Old",
    email: `lold_${tag}@example.com`,
  }).then(({ user: oldUser }) =>
    registerReusableClient({
      username: `lnew_${tag}`,
      fullName: "List New",
      email: `lnew_${tag}@example.com`,
    }).then(({ user: newUser }) => ({ tag, oldUser, newUser }))
  );
}

export function seedFilterUsersFixture() {
  const tag = randChars(5);
  return ensureAdminToken().then((adminToken) =>
    registerReusableClient({
      username: `hlda_${tag}`,
      fullName: "Hold A",
      email: `hlda_${tag}@example.com`,
    }).then(({ user: holdA }) =>
      fixtureApi.deactivateUser(adminToken, holdA.id).then((d1) => {
        expect(d1.status).to.eq(200);
        return registerReusableClient({
          username: `hldb_${tag}`,
          fullName: "Hold B",
          email: `hldb_${tag}@example.com`,
        }).then(({ user: holdB }) =>
          registerReusableClient({
            username: `othc_${tag}`,
            fullName: "Other C",
            email: `othc_${tag}@other.test`,
          }).then(({ user: otherC }) =>
            fixtureApi.deactivateUser(adminToken, otherC.id).then((d2) => {
              expect(d2.status).to.eq(200);
              return { tag, holdA: d1.body.data, holdB, otherC: d2.body.data };
            })
          )
        );
      })
    )
  );
}

export function seedSortUsersFixture() {
  const tag = randChars(5);
  return ensureAdminToken().then((adminToken) =>
    registerReusableClient({
      username: `zed_${tag}`,
      fullName: "Zed Sort",
      email: `zed_${tag}@example.com`,
    }).then(({ user: zedUser }) =>
      registerReusableClient({
        username: `amy_${tag}`,
        fullName: "Amy Sort",
        email: `amy_${tag}@example.com`,
      }).then(({ user: amyUser }) =>
        registerReusableClient({
          username: `ben_${tag}`,
          fullName: "Ben Inactive",
          email: `ben_${tag}@example.com`,
        }).then(({ user: benUser }) =>
          fixtureApi.deactivateUser(adminToken, benUser.id).then((dRes) => {
            expect(dRes.status).to.eq(200);
            return { tag, amyUser, zedUser, benUser: dRes.body.data };
          })
        )
      )
    )
  );
}

export function seedElevenClientsFixture() {
  const tag = randChars(4);
  const prefix = `p11${tag}`;
  const created = [];
  let chain = cy.wrap(null);

  for (let i = 1; i <= 11; i++) {
    const label = String(i).padStart(2, "0");
    chain = chain.then(() =>
      registerReusableClient({
        username: `${prefix}_u${label}`,
        fullName: `Page User ${label}`,
        email: `${prefix}_u${label}@example.com`,
      }).then(({ user }) => {
        created.push(user);
      })
    );
  }

  return chain.then(() => ({ prefix, created }));
}
