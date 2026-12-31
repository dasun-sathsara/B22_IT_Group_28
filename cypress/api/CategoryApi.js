import { BaseApiClient } from "./BaseApiClient";

/**
 * API client for 225068B resource scope: Admin Categories.
 * Always returns Cypress request chainables with failOnStatusCode: false and zero assertions.
 */
export class CategoryApi extends BaseApiClient {
  createCategory(token, { name, parentId = null }) {
    return this.post("/api/admin/categories", { token, body: { name, parentId } });
  }

  listCategories(token, qs = {}) {
    return this.get("/api/admin/categories", { token, qs });
  }

  listMainCategories(token, qs = {}) {
    return this.get("/api/admin/categories/main", { token, qs });
  }

  getCategory(token, categoryId) {
    return this.get(`/api/admin/categories/${categoryId}`, { token });
  }

  updateCategory(token, categoryId, { name, parentId = null }) {
    return this.put(`/api/admin/categories/${categoryId}`, { token, body: { name, parentId } });
  }

  deleteCategory(token, categoryId) {
    return this.delete(`/api/admin/categories/${categoryId}`, { token });
  }
}

/**
 * API client for 225068B resource scope: public Plant Details, called as Guest, Client, or Admin.
 */
export class PlantDetailsApi extends BaseApiClient {
  getPublicPlant(plantId, token) {
    return this.get(`/api/client/public/plants/${plantId}`, { token });
  }
}

export const categoryApi = new CategoryApi();
export const plantDetailsApi = new PlantDetailsApi();
