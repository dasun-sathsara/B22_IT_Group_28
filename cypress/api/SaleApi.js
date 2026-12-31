import { BaseApiClient } from "./BaseApiClient";

const SALES = "/api/admin/sales";
const PURCHASES = "/api/client/purchases";

export class SaleApi extends BaseApiClient {
  list(token, qs = {}) {
    return this.get(SALES, { token, qs });
  }

  create(token, body) {
    return this.post(SALES, { token, body });
  }

  remove(token, id) {
    return this.delete(`${SALES}/${id}`, { token });
  }
}

export class PurchaseApi extends BaseApiClient {
  list(token, qs = {}) {
    return this.get(PURCHASES, { token, qs });
  }

  buy(token, plantId, quantity) {
    return this.post(PURCHASES, { token, body: { plantId, quantity } });
  }
}

export class SalesInventoryApi extends BaseApiClient {
  inStock(token) {
    return this.get("/api/admin/plants/in-stock", { token });
  }

  update(token, id, body) {
    return this.put(`/api/admin/plants/${id}`, { token, body });
  }
}

export const saleApi = new SaleApi();
export const purchaseApi = new PurchaseApi();
export const salesInventoryApi = new SalesInventoryApi();
