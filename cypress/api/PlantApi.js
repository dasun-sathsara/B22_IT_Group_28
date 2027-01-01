import { BaseApiClient } from "./BaseApiClient";

/**
 * API client for 225025R: plant create/update, sub-category list, and the Client buy flow
 * (buy-info, purchases, Admin sales). Cross-module setup such as creating categories
 * lives in the shared FixtureApi.js. Returns request chainables only, no assertions.
 */
export class PlantApi extends BaseApiClient {
  createPlant(token, body) {
    return this.post("/api/admin/plants", { token, body });
  }

  updatePlant(token, plantId, body) {
    return this.put(`/api/admin/plants/${plantId}`, { token, body });
  }

  getPlant(token, plantId) {
    return this.get(`/api/admin/plants/${plantId}`, { token });
  }

  searchPlants(token, search) {
    return this.get("/api/admin/plants", { token, qs: { search, size: 100 } });
  }

  countPlants(token) {
    return this.get("/api/admin/plants", { token, qs: { size: 1 } });
  }

  deletePlant(token, plantId) {
    return this.delete(`/api/admin/plants/${plantId}`, { token });
  }

  getPublicPlant(plantId) {
    return this.get(`/api/client/public/plants/${plantId}`);
  }

  searchPublicPlants(search) {
    return this.get("/api/client/public/plants", { qs: { search } });
  }

  listSubCategories(token) {
    return this.get("/api/admin/categories/sub", { token });
  }

  deleteCategory(token, categoryId) {
    return this.delete(`/api/admin/categories/${categoryId}`, { token });
  }

  getBuyInfo(token, plantId) {
    return this.get(`/api/client/plants/${plantId}/buy-info`, { token });
  }

  purchase(token, plantId, quantity) {
    return this.post("/api/client/purchases", { token, body: { plantId, quantity } });
  }

  // plain description of the purchase call, for a page that has to send it from the browser itself
  purchaseRequestSpec(token, plantId, quantity) {
    return {
      url: "/api/client/purchases",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ plantId, quantity }),
    };
  }

  purchaseWithRawBody(token, rawBody) {
    return this.post("/api/client/purchases", { token, rawBody, contentType: "application/json" });
  }

  listPurchases(token, qs = {}) {
    return this.get("/api/client/purchases", { token, qs });
  }

  listSales(token, qs = {}) {
    return this.get("/api/admin/sales", { token, qs });
  }

  deleteSale(token, saleId) {
    return this.delete(`/api/admin/sales/${saleId}`, { token });
  }
}

export const plantApi = new PlantApi();
