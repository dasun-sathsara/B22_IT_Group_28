import { BaseApiClient } from "./BaseApiClient";

const PROTECTED_RESOURCES = {
  "admin dashboard summary": "/api/admin/dashboard/summary",
  "admin categories list": "/api/admin/categories",
  "admin plants list": "/api/admin/plants",
  "admin sales list": "/api/admin/sales",
  "admin users list": "/api/admin/users",
  "client profile": "/api/client/me",
  "client purchases list": "/api/client/purchases",
  "client buy plant info": "/api/client/plants/1/buy-info",
};

/**
 * Shared authentication and access-guard API client for Admin and Client endpoints.
 * Owned as shared infrastructure; coordinate before changing method signatures.
 */
export class AuthApi extends BaseApiClient {
  adminLogin(username, password) {
    return this.post("/api/admin/auth/login", {
      body: { username, password },
    });
  }

  adminLogout(token) {
    return this.post("/api/admin/auth/logout", { token });
  }

  clientRegister(payload, { includeXRequestedWith = false } = {}) {
    return this.post("/api/client/public/auth/register", {
      body: payload,
      includeXRequestedWith,
    });
  }

  clientRegisterRaw(rawBody, contentType = "text/plain") {
    return this.post("/api/client/public/auth/register", {
      rawBody,
      contentType,
    });
  }

  clientLogin(username, password) {
    return this.post("/api/client/public/auth/login", {
      body: { username, password },
    });
  }

  clientLogout(token) {
    return this.post("/api/client/auth/logout", { token });
  }

  clientMe(token) {
    return this.get("/api/client/me", { token });
  }

  requestProtectedResource(resourceName, token) {
    const path = PROTECTED_RESOURCES[resourceName];
    if (!path) {
      throw new Error(`Unknown protected resource label: "${resourceName}"`);
    }
    return this.get(path, { token });
  }
}

export const authApi = new AuthApi();
