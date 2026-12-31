/**
 * Fresh per-scenario state store.
 * Reset in the Cucumber Before hook so scenarios never share static state or depend on run order.
 */
class ScenarioContext {
  constructor() {
    this.reset();
  }

  reset() {
    this.lastResponse = null;
    this.adminToken = null;
    this.clientToken = null;
    this.data = {};
  }

  set(key, value) {
    this.data[key] = value;
  }

  get(key) {
    return this.data[key];
  }
}

export const context = new ScenarioContext();
