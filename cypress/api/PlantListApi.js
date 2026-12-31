import { BaseApiClient } from "./BaseApiClient";

/**
 * API client for 225014H scope: Admin Plant List/Delete, Client Registration,
 * and minimal fixture/verification helpers for independent, repeatable tests.
 * Always returns Cypress request chainables with failOnStatusCode: false and zero assertions.
 */
export class PlantListApi extends BaseApiClient {
  listPlants(token, qs = {}) {
    return this.get("/api/admin/plants", { token, qs });
  }

  getPlant(token, plantId) {
    return this.get(`/api/admin/plants/${plantId}`, { token });
  }

  deletePlant(token, plantId) {
    return this.delete(`/api/admin/plants/${plantId}`, { token });
  }

  getPublicPlant(plantId) {
    return this.get(`/api/client/public/plants/${plantId}`);
  }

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

  registerClientRaw(rawBody, contentType = "text/plain") {
    return cy.request({
      method: "POST",
      url: "/api/client/public/auth/register",
      headers: {
        Accept: "application/json",
        "Content-Type": contentType,
      },
      body: rawBody,
      failOnStatusCode: false,
    });
  }
}

export const plantListApi = new PlantListApi();
