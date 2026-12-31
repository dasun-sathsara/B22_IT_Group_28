import { BaseApiClient } from "./BaseApiClient";

/**
 * API client for 225014H resource scope: Admin Plant List, Plant Delete, and Public Plant Lookup.
 * Cross-module setup fixtures live in shared FixtureApi.js.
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
}

export const plantListApi = new PlantListApi();
