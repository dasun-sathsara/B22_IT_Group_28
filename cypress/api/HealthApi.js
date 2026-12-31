import { BaseApiClient } from "./BaseApiClient";

export class HealthApi extends BaseApiClient {
  checkHealth() {
    return this.get("/api/health");
  }
}

export const healthApi = new HealthApi();
