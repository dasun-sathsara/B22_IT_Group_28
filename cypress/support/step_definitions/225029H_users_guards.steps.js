import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { authApi } from "../../api/AuthApi";
import { fixtureApi } from "../../api/FixtureApi";
import { userApi } from "../../api/UserApi";
import { adminNavComponent } from "../../pages/AdminNavComponent";
import { adminUsersPage } from "../../pages/AdminUsersPage";
import { clientLoginPage } from "../../pages/ClientLoginPage";
import { context } from "../context";
import { randChars, uniqueCategoryName } from "../dataFactory";
import {
  ensureAdminToken,
  registerAndLoginClient,
  registerReusableClient,
  seedClientWithPurchase,
  seedElevenClientsFixture,
  seedFilterUsersFixture,
  seedPlantForPurchase,
  seedSortUsersFixture,
  seedUserListPair,
} from "../usersGuardsFixtures";

// =============================================================================
// API STEPS — ADMIN USER MANAGEMENT & ACCESS GUARDS (225029H)
// =============================================================================

Given("two active Client user fixtures exist for the user list check", () => {
  seedUserListPair().then((pair) => {
    context.set("userListPair", pair);
  });
});

When("the Admin requests the Admin users list filtered by the fixture tag", () => {
  const { tag } = context.get("userListPair");
  userApi.listUsers(context.adminToken, { search: tag }).then((res) => {
    context.lastResponse = res;
  });
});

Then(
  "the users list returns both Clients newest first with exact fields and excludes Admin:",
  (dataTable) => {
    const { oldUser, newUser } = context.get("userListPair");
    const res = context.lastResponse;
    const body = res.body;

    expect(res.headers["content-type"]).to.include("application/json");
    expect(body.success).to.eq(true);
    expect(body.message).to.eq("Users retrieved successfully");
    expect(body.data.page).to.eq(1);
    expect(body.data.size).to.eq(10);
    expect(body.data.totalElements).to.eq(2);
    expect(body.data.totalPages).to.eq(1);
    expect(body.data.first).to.eq(true);
    expect(body.data.last).to.eq(true);
    expect(body.data.content).to.have.length(2);

    const usernames = body.data.content.map((u) => u.username);
    expect(usernames[0]).to.eq(newUser.username);
    expect(usernames[1]).to.eq(oldUser.username);
    expect(body.data.content.every((u) => u.role === "CLIENT")).to.eq(true);

    body.data.content.forEach((userRow) => {
      dataTable.hashes().forEach(({ field, type }) => {
        expect(userRow).to.have.property(field);
        expect(typeof userRow[field]).to.eq(type);
      });
      expect(userRow.registeredAt).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.*Z$/);
      expect(userRow).to.not.have.property("password");
      expect(userRow).to.not.have.property("passwordHash");
    });
  }
);

Given("active and inactive Client fixtures exist for status and search filtering", () => {
  seedFilterUsersFixture().then((fixture) => {
    context.set("filterUsersFixture", fixture);
  });
});

When("the Admin lists users with status {string} and search matching the hold prefix", (status) => {
  const { tag } = context.get("filterUsersFixture");
  userApi.listUsers(context.adminToken, { status, search: `hld` }).then((res) => {
    const matchInTag = res.body && res.body.data && res.body.data.content
      ? res.body.data.content.filter((u) => u.username.includes(tag))
      : [];
    context.set("filteredTagMatches", matchInTag);
    context.lastResponse = res;
  });
});

Then("only the matching inactive hold Client is returned", () => {
  const { holdA, holdB, otherC } = context.get("filterUsersFixture");
  const matches = context.get("filteredTagMatches");
  const body = context.lastResponse.body;

  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Users retrieved successfully");
  expect(matches).to.have.length(1);
  expect(matches[0].id).to.eq(holdA.id);
  expect(matches[0].username).to.eq(holdA.username);
  expect(matches[0].status).to.eq("INACTIVE");
  expect(matches[0].role).to.eq("CLIENT");
  expect(matches[0].registeredAt).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.*Z$/);
  const allUsernames = body.data.content.map((u) => u.username);
  expect(allUsernames).to.not.include(holdB.username);
  expect(allUsernames).to.not.include(otherC.username);
});

Given("an active Client fixture with a token and prior purchase exists", () => {
  seedClientWithPurchase({ prefix: "offapi", plantPrefix: "OffLily" }).then((fixture) => {
    context.set("purchaseUserFixture", fixture);
  });
});

When("the Admin deactivates that Client via the API", () => {
  const { user } = context.get("purchaseUserFixture");
  userApi.deactivateUser(context.adminToken, user.id).then((res) => {
    context.lastResponse = res;
  });
});

Then("the deactivation returns status 200 with inactive status and exact message", () => {
  const { user } = context.get("purchaseUserFixture");
  const res = context.lastResponse;
  expect(res.status).to.eq(200);
  expect(res.body.success).to.eq(true);
  expect(res.body.message).to.eq("User deactivated successfully.");
  expect(res.body.data.id).to.eq(user.id);
  expect(res.body.data.username).to.eq(user.username);
  expect(res.body.data.role).to.eq("CLIENT");
  expect(res.body.data.status).to.eq("INACTIVE");
  expect(res.body.data.registeredAt).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.*Z$/);
});

Then("the deactivated Client token returns 401 inactive while Admin sales retains the purchase", () => {
  const { user, token, purchaseId } = context.get("purchaseUserFixture");
  authApi.clientMe(token).then((meRes) => {
    expect(meRes.status).to.eq(401);
    expect(meRes.body.success).to.eq(false);
    expect(meRes.body.message).to.eq("Your account is inactive. Please contact support.");
  });
  userApi.listSales(context.adminToken, { search: user.username, size: 100 }).then((salesRes) => {
    expect(salesRes.status).to.eq(200);
    const retained = salesRes.body.data.content.find((s) => s.id === purchaseId);
    expect(retained, "Prior purchase must be retained after deactivation").to.not.be.undefined;
  });
});

Given("an inactive Client fixture exists for user management tests", () => {
  registerReusableClient({ prefix: "inoff" }).then(({ user }) => {
    fixtureApi.deactivateUser(context.adminToken, user.id).then((res) => {
      expect(res.status).to.eq(200);
      context.set("targetUser", res.body.data);
    });
  });
});

Given("an active Client fixture exists for user management tests", () => {
  registerReusableClient({ prefix: "acton" }).then(({ user }) => {
    context.set("targetUser", user);
  });
});

When("the Admin attempts to deactivate that target Client via the API", () => {
  const targetUser = context.get("targetUser");
  userApi.deactivateUser(context.adminToken, targetUser.id).then((res) => {
    context.lastResponse = res;
  });
});

When("the Admin attempts to activate that target Client via the API", () => {
  const targetUser = context.get("targetUser");
  userApi.activateUser(context.adminToken, targetUser.id).then((res) => {
    context.lastResponse = res;
  });
});

Then(
  "the user API confirms status {int}, success {word}, and message {string}",
  (expectedStatus, expectedBool, expectedMsg) => {
    const res = context.lastResponse;
    expect(res.status).to.eq(expectedStatus);
    expect(res.body.success).to.eq(expectedBool === "true");
    expect(res.body.message).to.eq(expectedMsg);
  }
);

Then("a follow-up Admin users search confirms the target Client remains {string}", (expectedStatus) => {
  const targetUser = context.get("targetUser");
  userApi.listUsers(context.adminToken, { search: targetUser.username }).then((res) => {
    expect(res.status).to.eq(200);
    const found = res.body.data.content.find((u) => u.id === targetUser.id);
    expect(found, "Target user should still exist").to.not.be.undefined;
    expect(found.status).to.eq(expectedStatus);
  });
});

Given("a deactivated Client fixture with a saved pre-deactivation token exists", () => {
  registerAndLoginClient({ prefix: "onapi" }).then(({ user, token }) => {
    fixtureApi.deactivateUser(context.adminToken, user.id).then((deactRes) => {
      expect(deactRes.status).to.eq(200);
      context.set("reactivateFixture", { user: deactRes.body.data, oldToken: token });
    });
  });
});

When("the Admin activates that Client via the API", () => {
  const { user } = context.get("reactivateFixture");
  userApi.activateUser(context.adminToken, user.id).then((res) => {
    context.lastResponse = res;
  });
});

Then("the activation returns status 200 with active status and exact message", () => {
  const { user } = context.get("reactivateFixture");
  const res = context.lastResponse;
  expect(res.status).to.eq(200);
  expect(res.body.success).to.eq(true);
  expect(res.body.message).to.eq("User activated successfully.");
  expect(res.body.data.id).to.eq(user.id);
  expect(res.body.data.username).to.eq(user.username);
  expect(res.body.data.role).to.eq("CLIENT");
  expect(res.body.data.status).to.eq("ACTIVE");
});

Then("the old Client token returns 401 invalid token while Admin users shows {string}", (expectedStatus) => {
  const { user, oldToken } = context.get("reactivateFixture");
  authApi.clientMe(oldToken).then((meRes) => {
    expect(meRes.status).to.eq(401);
    expect(meRes.body.success).to.eq(false);
    expect(meRes.body.message).to.eq("Invalid or expired token");
  });
  userApi.listUsers(context.adminToken, { search: user.username }).then((listRes) => {
    expect(listRes.status).to.eq(200);
    const found = listRes.body.data.content.find((u) => u.id === user.id);
    expect(found).to.not.be.undefined;
    expect(found.status).to.eq(expectedStatus);
  });
});

When("the Admin attempts to deactivate the seeded Admin account ID", () => {
  ensureAdminToken().then((token) => {
    const adminId = context.get("adminUserId");
    expect(adminId, "Seeded Admin ID must be resolved from login response").to.be.a("number");
    userApi.deactivateUser(token, adminId).then((res) => {
      context.lastResponse = res;
    });
  });
});

Then("the user API response omits data and errors", () => {
  expect(context.lastResponse.body).to.not.have.property("data");
  expect(context.lastResponse.body).to.not.have.property("errors");
});

Given("two active Clients and one inactive Client exist for sorting tests", () => {
  seedSortUsersFixture().then((fixture) => {
    context.set("sortUsersFixture", fixture);
  });
});

When("the Admin lists active users sorted by username ascending for the sort fixture", () => {
  const { tag } = context.get("sortUsersFixture");
  userApi
    .listUsers(context.adminToken, {
      status: "ACTIVE",
      search: tag,
      sortBy: "username",
      sortDir: "asc",
    })
    .then((res) => {
      context.lastResponse = res;
    });
});

Then("only the two active Clients are returned ordered alphabetically by username", () => {
  const { amyUser, zedUser, benUser } = context.get("sortUsersFixture");
  const body = context.lastResponse.body;

  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Users retrieved successfully");
  const usernames = body.data.content.map((u) => u.username);
  expect(usernames).to.deep.eq([amyUser.username, zedUser.username]);
  expect(usernames).to.not.include(benUser.username);
  expect(body.data.content.every((u) => u.role === "CLIENT" && u.status === "ACTIVE")).to.eq(true);
});

When("the Admin lists users with sortDir {string}", (sortDir) => {
  userApi.listUsers(context.adminToken, { sortDir }).then((res) => {
    context.lastResponse = res;
  });
});

When("the Admin attempts to activate user ID {int}", (userId) => {
  userApi.activateUser(context.adminToken, userId).then((res) => {
    context.lastResponse = res;
  });
});

Given("an active Client fixture is registered and logged in via the API", () => {
  registerAndLoginClient({ prefix: "meapi", fullName: "Me API" }).then((fixture) => {
    context.set("meClientFixture", fixture);
    context.clientToken = fixture.token;
  });
});

When("that Client requests their own profile via the API", () => {
  const { token } = context.get("meClientFixture");
  authApi.clientMe(token).then((res) => {
    context.lastResponse = res;
  });
});

Then("the Client profile returns exact account details without password fields", () => {
  const { user } = context.get("meClientFixture");
  const body = context.lastResponse.body;
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Account details retrieved successfully");
  expect(body.data.id).to.eq(user.id);
  expect(body.data.username).to.eq(user.username);
  expect(body.data.fullName).to.eq(user.fullName);
  expect(body.data.email).to.eq(user.email);
  expect(body.data.role).to.eq("CLIENT");
  expect(body.data.status).to.eq("ACTIVE");
  expect(body.data.registeredAt).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.*Z$/);
  expect(body.data).to.not.have.property("password");
  expect(body.data).to.not.have.property("passwordHash");
  expect(body.data).to.not.have.property("hash");
});

Given("an authenticated caller context is prepared for role {string}", (role) => {
  if (role === "admin") {
    ensureAdminToken();
  } else if (role === "client") {
    registerAndLoginClient({ prefix: "grdcl" }).then(({ token }) => {
      context.clientToken = token;
    });
  }
});

When("caller {string} requests endpoint {string}", (role, endpoint) => {
  const token = role === "admin" ? context.adminToken : role === "client" ? context.clientToken : undefined;
  let req;
  if (endpoint === "admin_users_list") {
    req = userApi.listUsers(token);
  } else if (endpoint === "admin_users_list_all") {
    req = userApi.listUsers(token, { status: "ALL" });
  } else {
    req = authApi.clientMe(token);
  }
  req.then((res) => {
    context.lastResponse = res;
  });
});

// G28-013 (VER-API-01) — Deactivated Client token must not access Admin endpoints
Given("a Client logs in to obtain a token and is then deactivated by the Admin", () => {
  registerAndLoginClient({ prefix: "b04t" }).then(({ user, token }) => {
    fixtureApi.deactivateUser(context.adminToken, user.id).then((deactRes) => {
      expect(deactRes.status).to.eq(200);
      context.set("deactivatedBugUser", { user: deactRes.body.data, token });
    });
  });
});

When("that deactivated Client token calls profile, list users, create category, and self-activate", () => {
  const { user, token } = context.get("deactivatedBugUser");
  const catName = uniqueCategoryName("B13");
  authApi.clientMe(token).then((meRes) => {
    userApi.listUsers(token).then((usersRes) => {
      fixtureApi.createCategory(token, catName).then((catRes) => {
        userApi.activateUser(token, user.id).then((actRes) => {
          context.set("b13Results", { meRes, usersRes, catRes, actRes });
          context.lastResponse = usersRes;
        });
      });
    });
  });
});

Then("the Client profile returns 401 inactive and every Admin endpoint rejects the token with 401 or 403", () => {
  const { meRes, usersRes, catRes, actRes } = context.get("b13Results");
  expect(meRes.status, "Client profile endpoint must reject deactivated token").to.eq(401);
  expect(meRes.body.message).to.eq("Your account is inactive. Please contact support.");

  expect(
    [401, 403],
    `Admin users list endpoint must reject deactivated Client token (G28-013), got ${usersRes.status}`
  ).to.include(usersRes.status);
  expect(
    [401, 403],
    `Admin categories create endpoint must reject deactivated Client token (G28-013), got ${catRes.status}`
  ).to.include(catRes.status);
  expect(
    [401, 403],
    `Admin user activate endpoint must reject deactivated Client token (G28-013), got ${actRes.status}`
  ).to.include(actRes.status);
});

// =============================================================================
// UI STEPS — ADMIN USER MANAGEMENT (USR-UI-01 .. USR-UI-10, G28-007)
// =============================================================================

Given("an active and an inactive Client fixture exist for Admin Users badges", () => {
  const tag = randChars(5);
  ensureAdminToken().then((adminToken) => {
    registerReusableClient({ username: `bdon_${tag}`, fullName: "Badge On" }).then(({ user: onUser }) => {
      registerReusableClient({ username: `bdoff_${tag}`, fullName: "Badge Off" }).then(({ user: offUser }) => {
        fixtureApi.deactivateUser(adminToken, offUser.id).then((res) => {
          expect(res.status).to.eq(200);
          context.set("badgeUsersFixture", { tag, onUser, offUser: res.body.data });
        });
      });
    });
  });
});

When("the Admin opens Admin Users and searches for the badge fixture tag", () => {
  const { tag } = context.get("badgeUsersFixture");
  adminUsersPage.open();
  adminUsersPage.searchFor(tag);
});

Then(
  "the table lists the expected columns without Admins and renders matching badges and actions:",
  (dataTable) => {
    const { onUser, offUser } = context.get("badgeUsersFixture");
    const expectedColumns = dataTable.hashes().map((row) => row.column);

    adminUsersPage.getColumnHeaders().then((headers) => {
      expect(headers).to.deep.eq(expectedColumns);
    });
    adminUsersPage.getVisibleUserRows().then((rows) => {
      expect(rows.some((r) => r.username.toLowerCase() === "admin")).to.eq(false);
      const onRow = rows.find((r) => r.username === onUser.username);
      const offRow = rows.find((r) => r.username === offUser.username);
      expect(onRow, "Active fixture row should appear").to.not.be.undefined;
      expect(onRow.fullName).to.eq(onUser.fullName);
      expect(onRow.email).to.eq(onUser.email);
      expect(onRow.registeredDate).to.not.be.empty;
      expect(onRow.statusText).to.eq("Active");
      expect(onRow.isGreenBadge).to.eq(true);
      expect(onRow.hasDeactivate).to.eq(true);

      expect(offRow, "Inactive fixture row should appear").to.not.be.undefined;
      expect(offRow.statusText).to.eq("Inactive");
      expect(offRow.isGreyBadge).to.eq(true);
      expect(offRow.hasActivate).to.eq(true);
    });
  }
);

Given("two Client fixtures exist with distinct email domains for case-insensitive search", () => {
  const tag = randChars(5);
  registerReusableClient({
    username: `mail_${tag}`,
    email: `mail_${tag}@ex${tag}.example.com`,
  }).then(({ user: mailUser }) => {
    registerReusableClient({
      username: `othr_${tag}`,
      email: `othr_${tag}@other.test.org`,
    }).then(({ user: otherUser }) => {
      context.set("emailSearchFixture", {
        query: `EX${tag.toUpperCase()}`,
        mailUser,
        otherUser,
      });
    });
  });
});

When("the Admin searches Admin Users using the uppercase partial email domain", () => {
  const { query } = context.get("emailSearchFixture");
  adminUsersPage.open();
  adminUsersPage.searchFor(query);
});

Then("only the matching Client appears and the non-matching Client is absent", () => {
  const { mailUser, otherUser } = context.get("emailSearchFixture");
  adminUsersPage.getVisibleUserRows().then((rows) => {
    const names = rows.map((r) => r.username);
    expect(names).to.include(mailUser.username);
    expect(names).to.not.include(otherUser.username);
  });
});

// G28-007 (USR-UI-03 / DX-ADM-04)
When("the Admin opens deactivate confirmation for the target Client and clicks Cancel", () => {
  const targetUser = context.get("targetUser");
  adminUsersPage.open();
  adminUsersPage.searchFor(targetUser.username);
  adminUsersPage.clickDeactivateForUser(targetUser.username);
  adminUsersPage.getConfirmDialogMessage().then((msg) => {
    context.set("confirmPromptMsg", msg);
  });
  adminUsersPage.cancelDeactivateDialog();
  adminUsersPage.reload();
});

Then("the confirmation message matches SRS text and the Client stays Active after reload and API check", () => {
  const targetUser = context.get("targetUser");
  expect(context.get("confirmPromptMsg")).to.eq(`Are you sure you want to deactivate ${targetUser.username}?`);
  adminUsersPage.getVisibleUserRows().then((rows) => {
    const row = rows.find((r) => r.username === targetUser.username);
    expect(row, "Target user row should still be visible after reload").to.not.be.undefined;
    expect(row.statusText, "Cancelled deactivation must keep Client Active (G28-007)").to.eq("Active");
    expect(row.hasDeactivate, "Deactivate button must remain after Cancel (G28-007)").to.eq(true);
  });
  ensureAdminToken().then((adminToken) => {
    userApi.listUsers(adminToken, { search: targetUser.username }).then((res) => {
      expect(res.status).to.eq(200);
      const found = res.body.data.content.find((u) => u.id === targetUser.id);
      expect(found.status, "API status must remain ACTIVE after Cancel (G28-007)").to.eq("ACTIVE");
    });
  });
});

When("the Admin confirms deactivation of that Client on Admin Users", () => {
  const { user } = context.get("purchaseUserFixture");
  adminUsersPage.open();
  adminUsersPage.searchFor(user.username);
  adminUsersPage.clickDeactivateForUser(user.username);
  adminUsersPage.confirmDeactivateDialog();
});

Then(
  "the alert confirms deactivation, the row shows Inactive with Activate, and Admin Sales retains the purchase",
  () => {
    const { user, plant } = context.get("purchaseUserFixture");
    adminUsersPage.getAlertText().then((alert) => {
      expect(alert).to.eq("User deactivated successfully.");
    });
    adminUsersPage.getVisibleUserRows().then((rows) => {
      const row = rows.find((r) => r.username === user.username);
      expect(row).to.not.be.undefined;
      expect(row.statusText).to.eq("Inactive");
      expect(row.isGreyBadge).to.eq(true);
      expect(row.hasActivate).to.eq(true);
    });
    adminNavComponent.openAdminSalesAndSearch(user.username);
    adminNavComponent.getVisibleAdminSaleRows().then((sales) => {
      const retained = sales.find((s) => s.plantName === plant.name && s.customer === user.username);
      expect(retained, "Admin Sales must retain prior purchase after deactivation").to.not.be.undefined;
    });
  }
);

Given("an inactive Client fixture with a prior purchase exists", () => {
  seedClientWithPurchase({ prefix: "onui", plantPrefix: "OnOrch", deactivate: true }).then((fixture) => {
    context.set("purchaseUserFixture", fixture);
  });
});

When("the Admin clicks Activate for that Client on Admin Users", () => {
  const { user } = context.get("purchaseUserFixture");
  adminUsersPage.open();
  adminUsersPage.searchFor(user.username);
  adminUsersPage.clickActivateForUser(user.username);
  adminUsersPage.isConfirmDialogVisible().then((visible) => {
    context.set("activateDialogShown", visible);
  });
});

Then("no dialog appears, the alert confirms activation, and Admin Sales retains the purchase", () => {
  const { user, plant } = context.get("purchaseUserFixture");
  expect(context.get("activateDialogShown")).to.eq(false);
  adminUsersPage.getAlertText().then((alert) => {
    expect(alert).to.eq("User activated successfully.");
  });
  adminUsersPage.getVisibleUserRows().then((rows) => {
    const row = rows.find((r) => r.username === user.username);
    expect(row).to.not.be.undefined;
    expect(row.statusText).to.eq("Active");
    expect(row.isGreenBadge).to.eq(true);
  });
  adminNavComponent.openAdminSalesAndSearch(user.username);
  adminNavComponent.getVisibleAdminSaleRows().then((sales) => {
    const retained = sales.find((s) => s.plantName === plant.name && s.customer === user.username);
    expect(retained, "Admin Sales must retain prior purchase after reactivation").to.not.be.undefined;
  });
});

When("the Admin searches for the target Client on Admin Users", () => {
  const targetUser = context.get("targetUser");
  adminUsersPage.open();
  adminUsersPage.searchFor(targetUser.username);
});

Then("the Client row omits Edit details, Reset Password, and Delete controls", () => {
  const targetUser = context.get("targetUser");
  adminUsersPage.getVisibleUserRows().then((rows) => {
    const row = rows.find((r) => r.username === targetUser.username);
    expect(row).to.not.be.undefined;
    expect(row.actionCount).to.eq(1);
    const joined = row.actionTexts.join(" ").toLowerCase();
    expect(joined).to.not.include("edit");
    expect(joined).to.not.include("reset");
    expect(joined).to.not.include("password");
    expect(joined).to.not.include("delete");
  });
});

When("the Admin filters Admin Users by the Inactive status", () => {
  adminUsersPage.open();
  adminUsersPage.filterByStatus("INACTIVE");
});

Then("the inactive Client is shown with a grey Inactive badge and the active Client is excluded", () => {
  const { onUser, offUser } = context.get("badgeUsersFixture");
  adminUsersPage.getVisibleUserRows().then((rows) => {
    const offRow = rows.find((r) => r.username === offUser.username);
    expect(offRow, "Inactive fixture should appear").to.not.be.undefined;
    expect(offRow.statusText).to.eq("Inactive");
    expect(offRow.isGreyBadge).to.eq(true);
    expect(rows.some((r) => r.username === onUser.username)).to.eq(false);
    expect(rows.every((r) => r.statusText === "Inactive")).to.eq(true);
  });
});

When("the Admin searches the sort fixture tag and clicks the Username sort header once", () => {
  const { tag } = context.get("sortUsersFixture");
  adminUsersPage.open();
  adminUsersPage.searchFor(tag);
  adminUsersPage.clickUsernameSortHeader("ascending");
});

Then("Username shows ascending order with the earlier username first and Admin excluded", () => {
  const { amyUser, zedUser } = context.get("sortUsersFixture");
  adminUsersPage.getUsernameSortState().then(({ ariaSort, hasAscIcon }) => {
    expect(ariaSort).to.eq("ascending");
    expect(hasAscIcon).to.eq(true);
  });
  adminUsersPage.getVisibleUserRows().then((rows) => {
    const names = rows.map((r) => r.username);
    expect(names.indexOf(amyUser.username)).to.be.lessThan(names.indexOf(zedUser.username));
    expect(names.some((n) => n.toLowerCase() === "admin")).to.eq(false);
  });
});

When("the Admin searches Admin Users for {string}", (query) => {
  adminUsersPage.open();
  adminUsersPage.searchFor(query);
});

Then("Admin Users displays zero rows and empty message {string}", (expectedEmpty) => {
  adminUsersPage.getVisibleUserRows().then((rows) => {
    expect(rows).to.have.length(0);
  });
  adminUsersPage.getEmptyMessage().then((msg) => {
    expect(msg).to.eq(expectedEmpty);
  });
});

Given("11 Client fixtures with a shared prefix exist for pagination", () => {
  seedElevenClientsFixture().then((fixture) => {
    context.set("pagingUsersFixture", fixture);
  });
});

When("the Admin searches the pagination prefix on Admin Users and opens page 2", () => {
  const { prefix } = context.get("pagingUsersFixture");
  adminUsersPage.open();
  adminUsersPage.searchFor(prefix);
  adminUsersPage.getVisibleUserRows().then((page1Rows) => {
    context.set("page1Users", page1Rows);
    adminUsersPage.goToPage(2);
    adminUsersPage.getVisibleUserRows().then((page2Rows) => {
      context.set("page2Users", page2Rows);
    });
  });
});

Then("page 1 showed the 10 newest Clients and page 2 shows only the oldest Client", () => {
  const { created } = context.get("pagingUsersFixture");
  const expectedNewestFirst = [...created].reverse().map((u) => u.username);
  const page1Names = context.get("page1Users").map((r) => r.username);
  const page2Names = context.get("page2Users").map((r) => r.username);

  expect(page1Names).to.have.length(10);
  expect(page2Names).to.have.length(1);
  expect(page2Names[0]).to.eq(expectedNewestFirst[10]);
  expect(page1Names).to.not.include(expectedNewestFirst[10]);
});

// =============================================================================
// UI STEPS — NAVIGATION, BRANDING & ACCESS GUARDS (NAV-UI-01 .. NAV-UI-05, G28-010)
// =============================================================================

When("a Guest opens the Client root route", () => {
  adminNavComponent.visitClientRoot();
});

Then("the browser redirects to {string} and displays the Plant Catalog", (expectedPath) => {
  adminNavComponent.getCatalogPageState().then(({ pathname, pageTitle, gridVisible }) => {
    expect(pathname).to.eq(expectedPath);
    expect(pageTitle).to.eq("Plant Catalog");
    expect(gridVisible).to.eq(true);
  });
});

Given("an in-stock plant fixture exists for Client navigation checks", () => {
  seedPlantForPurchase("NavPlt").then(({ plant }) => {
    context.set("navPlant", plant);
  });
});

When("a Guest inspects the header on the Client catalog and plant details pages", () => {
  const plant = context.get("navPlant");
  adminNavComponent.openClientCatalog();
  adminNavComponent.getClientHeaderState().then((catalogHeader) => {
    adminNavComponent.openClientPlantDetails(plant.id);
    adminNavComponent.getClientHeaderState().then((detailHeader) => {
      context.set("guestHeaders", { catalogHeader, detailHeader });
    });
  });
});

Then("both pages show Login and Register links without My Purchases or Logout", () => {
  const { catalogHeader, detailHeader } = context.get("guestHeaders");
  [catalogHeader, detailHeader].forEach((header) => {
    expect(header.headerVisible).to.eq(true);
    expect(header.hasLogin).to.eq(true);
    expect(header.hasRegister).to.eq(true);
    expect(header.hasMyPurchases).to.eq(false);
    expect(header.hasLogout).to.eq(false);
  });
});

Given("a registered Client signs in to the Client UI", () => {
  registerReusableClient({ prefix: "hdrui" }).then(({ credentials }) => {
    context.set("headerClientCreds", credentials);
    clientLoginPage.open();
    clientLoginPage.loginAs(credentials.username, credentials.password);
    clientLoginPage.waitForCatalogRedirect();
  });
});

When("that Client inspects the header on catalog, plant details, and My Purchases", () => {
  const plant = context.get("navPlant");
  adminNavComponent.openClientCatalog();
  adminNavComponent.getClientHeaderState().then((catalogHeader) => {
    adminNavComponent.openClientPlantDetails(plant.id);
    adminNavComponent.getClientHeaderState().then((detailHeader) => {
      adminNavComponent.openClientPurchases();
      adminNavComponent.getClientHeaderState().then((purchasesHeader) => {
        context.set("clientHeaders", { catalogHeader, detailHeader, purchasesHeader });
      });
    });
  });
});

Then("all three pages show the username, My Purchases, and Logout without Login or Register", () => {
  const { username } = context.get("headerClientCreds");
  const { catalogHeader, detailHeader, purchasesHeader } = context.get("clientHeaders");
  [catalogHeader, detailHeader, purchasesHeader].forEach((header) => {
    expect(header.headerVisible).to.eq(true);
    expect(header.usernameText).to.eq(username);
    expect(header.hasMyPurchases).to.eq(true);
    expect(header.hasLogout).to.eq(true);
    expect(header.hasLogin).to.eq(false);
    expect(header.hasRegister).to.eq(false);
  });
});

When("a Guest directly opens protected route {string}", (protectedRoute) => {
  const expectedLogin = protectedRoute.startsWith("/admin") ? "/admin/login" : "/client/login";
  adminNavComponent.visitProtectedRouteAsGuest(protectedRoute, expectedLogin);
});

Then("the Guest is redirected to {string} without seeing protected {string} data", (loginRoute, surface) => {
  adminNavComponent.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq(loginRoute);
  });
  adminNavComponent.isProtectedTablePresent(surface).then((present) => {
    expect(present).to.eq(false);
  });
});

// G28-010 (GAP-UI-01) — Admin navigation branding and responsive collapse
When("the Admin inspects the dashboard navigation across desktop, tablet, and phone widths", () => {
  adminNavComponent.setViewport(1280, 800);
  adminNavComponent.openAdminDashboard();
  adminNavComponent.getAdminBrandingInfo().then((branding) => {
    adminNavComponent.setViewport(992, 800);
    adminNavComponent.isSidebarToggleVisible().then((toggleAt992) => {
      adminNavComponent.setViewport(991, 800);
      adminNavComponent.isSidebarToggleVisible().then((toggleAt991) => {
        adminNavComponent.openCollapsedMenuAndClick("Plants");
        adminNavComponent.setViewport(575, 800);
        adminNavComponent.getTopbarResponsiveState().then((phoneBar) => {
          context.set("responsiveNavState", {
            branding,
            toggleAt992,
            toggleAt991,
            phoneBar,
          });
        });
      });
    });
  });
});

Then("the branding reads {string} with 5 menu items and responsive collapse rules", (expectedBrand) => {
  const { branding, toggleAt992, toggleAt991, phoneBar } = context.get("responsiveNavState");
  expect(branding.brandText, "Admin topbar brand text must spell Training correctly (G28-010)").to.eq(expectedBrand);
  expect(branding.logoVisible).to.eq(true);
  expect(branding.faviconHref).to.include("logo.svg");
  expect(branding.pageTitle).to.include("Dashboard");
  expect(branding.menuLabels).to.deep.eq(["Dashboard", "Categories", "Plants", "Sales", "Users"]);
  expect(toggleAt992).to.eq(false);
  expect(toggleAt991).to.eq(true);
  expect(phoneBar.logoutButtonVisible).to.eq(true);
  expect(phoneBar.usernameVisible).to.eq(false);
  expect(phoneBar.logoutTextVisible).to.eq(false);
});
