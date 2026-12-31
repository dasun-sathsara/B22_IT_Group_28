import { Config } from "../support/config";

/**
 * Shared HTTP API client base class.
 * Always sets failOnStatusCode: false so negative QA tests (400, 401, 403, 404, 409, 415, 500)
 * receive the full response and assert status + SRS message in step definitions.
 * Never place assertions inside API client classes.
 */
export class BaseApiClient {
  request(
    method,
    path,
    { body, rawBody, contentType, token, qs, headers = {}, includeXRequestedWith = false } = {}
  ) {
    const reqHeaders = {
      Accept: "application/json",
      ...headers,
    };

    if (contentType) {
      reqHeaders["Content-Type"] = contentType;
    } else if (body !== undefined) {
      reqHeaders["Content-Type"] = "application/json";
    }
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`;
    }
    if (includeXRequestedWith) {
      reqHeaders["X-Requested-With"] = "XMLHttpRequest";
    }

    return cy.request({
      method,
      url: path,
      body: rawBody !== undefined ? rawBody : body,
      qs,
      headers: reqHeaders,
      timeout: Config.timeoutMs(),
      failOnStatusCode: false,
    });
  }

  get(path, options) {
    return this.request("GET", path, options);
  }

  post(path, options) {
    return this.request("POST", path, options);
  }

  put(path, options) {
    return this.request("PUT", path, options);
  }

  patch(path, options) {
    return this.request("PATCH", path, options);
  }

  delete(path, options) {
    return this.request("DELETE", path, options);
  }
}
