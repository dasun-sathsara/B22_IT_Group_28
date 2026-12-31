import { Before, Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { authApi } from "../../api/AuthApi";
import { healthApi } from "../../api/HealthApi";
import { adminLoginPage } from "../../pages/AdminLoginPage";
import { clientLoginPage } from "../../pages/ClientLoginPage";
import { Config } from "../config";
import { context } from "../context";

function isRedRgb(colorStr) {
  const m = String(colorStr || "").match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i);
  if (!m) return false;
  const [, r, g, b] = m.map(Number);
  return r >= 180 && r > g && r > b;
}

Before(() => {
  context.reset();
});

Given("the Admin is authenticated via the API", () => {
  Config.adminCredentials().then(({ username, password }) => {
    authApi.adminLogin(username, password).then((res) => {
      expect(res.status, "Admin API login should succeed").to.eq(200);
      expect(res.body.data.token).to.be.a("string").and.not.be.empty;
      context.adminToken = res.body.data.token;
      context.lastResponse = res;
    });
  });
});

Given("the Client is authenticated via the API", () => {
  Config.clientCredentials().then(({ username, password }) => {
    authApi.clientLogin(username, password).then((res) => {
      expect(res.status, "Client API login should succeed").to.eq(200);
      expect(res.body.data.token).to.be.a("string").and.not.be.empty;
      context.clientToken = res.body.data.token;
      context.lastResponse = res;
    });
  });
});

Given("the Admin is signed in to the Admin UI", () => {
  Config.adminCredentials().then(({ username, password }) => {
    adminLoginPage.open();
    adminLoginPage.loginAs(username, password);
    adminLoginPage.waitForDashboardRedirect();
  });
});

Given("the Client is signed in to the Client UI", () => {
  Config.clientCredentials().then(({ username, password }) => {
    clientLoginPage.open();
    clientLoginPage.loginAs(username, password);
    clientLoginPage.waitForCatalogRedirect();
  });
});

When("the health endpoint is checked", () => {
  healthApi.checkHealth().then((res) => {
    context.lastResponse = res;
  });
});

When("an unauthenticated caller requests the {string} resource", (resourceName) => {
  authApi.requestProtectedResource(resourceName).then((res) => {
    context.lastResponse = res;
  });
});

Then("the API responds with status {int}", (expectedStatus) => {
  expect(context.lastResponse, "API response must be recorded in context").to.not.be.null;
  expect(context.lastResponse.status).to.eq(expectedStatus);
});

Then("the API response reports success {word}", (expectedBool) => {
  const expected = expectedBool === "true";
  expect(context.lastResponse.body.success).to.eq(expected);
});

Then("the API response message is {string}", (expectedMessage) => {
  expect(context.lastResponse.body.message).to.eq(expectedMessage);
});

Then("the application and database health are both UP", () => {
  expect(context.lastResponse.body.data.status).to.eq("UP");
  expect(context.lastResponse.body.data.database).to.eq("UP");
});

Given("the Admin opens the Admin login page", () => {
  adminLoginPage.open();
});

When("the Admin signs in with valid credentials", () => {
  Config.adminCredentials().then(({ username, password }) => {
    adminLoginPage.loginAs(username, password);
  });
});

When("the Admin submits the login form without entering credentials", () => {
  adminLoginPage.submitEmpty();
});

Then("the Admin reaches the Admin dashboard", () => {
  adminLoginPage.waitForDashboardRedirect();
  adminLoginPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/admin/dashboard");
  });
});

Then("the Admin login form shows validation errors {string} and {string}", (userErr, passErr) => {
  adminLoginPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/admin/login");
  });
  adminLoginPage.getUsernameErrorDetails().then((details) => {
    expect(details.visible, "Username error should be visible").to.eq(true);
    expect(details.isInvalid, "Username input should be marked invalid").to.eq(true);
    expect(isRedRgb(details.color), `Expected red error color, got ${details.color}`).to.eq(true);
    expect(details.text).to.eq(userErr);
  });
  adminLoginPage.getPasswordErrorDetails().then((details) => {
    expect(details.visible, "Password error should be visible").to.eq(true);
    expect(details.isInvalid, "Password input should be marked invalid").to.eq(true);
    expect(isRedRgb(details.color), `Expected red error color, got ${details.color}`).to.eq(true);
    expect(details.text).to.eq(passErr);
  });
});

Given("the Client opens the Client login page", () => {
  clientLoginPage.open();
});

When("the Client signs in with valid credentials", () => {
  Config.clientCredentials().then(({ username, password }) => {
    clientLoginPage.loginAs(username, password);
  });
});

Then("the Client reaches the Plant Catalog", () => {
  clientLoginPage.waitForCatalogRedirect();
  clientLoginPage.getCurrentPath().then((pathname) => {
    expect(pathname).to.eq("/client/plants");
  });
});
