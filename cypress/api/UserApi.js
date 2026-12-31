import { BaseApiClient } from "./BaseApiClient";

/**
 * API client for 225029H resource scope: Admin User Management and purchase retention checks.
 * Cross-module setup fixtures live in shared FixtureApi.js; auth/profile endpoints live in AuthApi.js.
 * Always returns Cypress request chainables with failOnStatusCode: false and zero assertions.
 */
export class UserApi extends BaseApiClient {
  listUsers(token, qs = {}) {
    return this.get("/api/admin/users", { token, qs });
  }

  deactivateUser(token, userId) {
    return this.patch(`/api/admin/users/${userId}/deactivate`, { token });
  }

  activateUser(token, userId) {
    return this.patch(`/api/admin/users/${userId}/activate`, { token });
  }

  listSales(token, qs = {}) {
    return this.get("/api/admin/sales", { token, qs });
  }

  createClientPurchase(clientToken, plantId, quantity) {
    return this.post("/api/client/purchases", {
      token: clientToken,
      body: { plantId, quantity },
    });
  }
}

export const userApi = new UserApi();
