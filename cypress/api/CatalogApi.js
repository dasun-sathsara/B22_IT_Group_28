import { BaseApiClient } from "./BaseApiClient";

export class CatalogApi extends BaseApiClient {
  listPlants(qs = {}, token) {
    return this.get("/api/client/public/plants", { qs, token });
  }

  getPlant(plantId) {
    return this.get(`/api/client/public/plants/${plantId}`);
  }

  listCategories() {
    return this.get("/api/client/public/categories");
  }
}

export const catalogApi = new CatalogApi();
