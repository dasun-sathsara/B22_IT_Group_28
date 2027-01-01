import { BaseApiClient } from "./BaseApiClient";

export class DashboardApi extends BaseApiClient {
  getSummary(token) {
    return this.get("/api/admin/dashboard/summary", { token });
  }

  postSummary(token) {
    return this.post("/api/admin/dashboard/summary", { token });
  }
}

export const dashboardApi = new DashboardApi();
