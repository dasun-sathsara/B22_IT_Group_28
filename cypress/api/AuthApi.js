import { BaseApiClient } from "./BaseApiClient";

/**
 * Shared authentication API client for Admin and Client endpoints.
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

  getEndpoint(path, token) {
    return this.get(path, { token });
  }
}

export const authApi = new AuthApi();
