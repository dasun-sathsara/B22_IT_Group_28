// Global Cypress support entry point.
// Keep hooks minimal; per-scenario state resets live in Cucumber Before hooks (common.steps.js).

Cypress.on("uncaught:exception", () => {
  // Let genuine application errors fail UI tests so real defects are not hidden.
  return true;
});
