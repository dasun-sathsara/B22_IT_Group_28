import { BaseApiClient } from "./BaseApiClient";

/**
 * Shared fixture setup API client for cross-module test prerequisites
 * (creating categories, plants, sales, and searching/deactivating synthetic users).
 * Owned as shared infrastructure so members do not duplicate fixture calls across resource clients.
 * Contains zero assertions.
 */
export class FixtureApi extends BaseApiClient {
  createCategory(token, name, parentId = null) {
    return this.post("/api/admin/categories", {
      token,
      body: { name, parentId },
    });
  }

  createPlant(token, { name, categoryId, price, quantity }) {
    return this.post("/api/admin/plants", {
      token,
      body: { name, categoryId, price: String(price), quantity },
    });
  }

  createSale(token, plantId, quantity) {
    return this.post("/api/admin/sales", {
      token,
      body: { plantId, quantity },
    });
  }

  searchUsers(token, search, size = 100) {
    return this.get("/api/admin/users", {
      token,
      qs: { search, size },
    });
  }

  deactivateUser(token, userId) {
    return this.patch(`/api/admin/users/${userId}/deactivate`, { token });
  }
}

export const fixtureApi = new FixtureApi();
