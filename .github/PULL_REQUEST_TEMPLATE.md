## Summary

- Scope / member index: `<2250XXY>`
- Test case counts added: `<API count> API + <UI count> UI = <total> (target: 30+ per member)`
- Bug IDs covered (`@bug @G28-XXX`): `<list>`

## Verification

- [ ] `npm run check` passes with zero violations
- [ ] All passing scenarios (including `Scenario Outline` rows) pass against the Task 3 QA Training App
- [ ] Known bug scenarios (`@G28-XXX`) assert SRS v2.2 behavior and fail intentionally against the buggy build
- [ ] Tested running my tag alone (`npx cypress run --env tags="@2250XXY"`)

## Framework review checklist (reviewer fills before merge)

- [ ] Scenarios are declarative ("what"), concise (~6 steps or fewer), and readable
- [ ] Step definitions contain zero raw `cy.get`, `cy.visit`, `cy.contains`, or `cy.request` calls
- [ ] Page Objects keep locators private, expose user-action methods, handle waits internally, and contain zero assertions (`expect` / `.should`)
- [ ] API clients use `BaseApiClient` (`failOnStatusCode: false`) and contain zero assertions
- [ ] Zero hardcoded URLs, credentials, or fixed `cy.wait(<ms>)` sleeps
- [ ] Tests create independent data (`dataFactory`) and do not rely on hardcoded IDs or run order
- [ ] PR touches only files owned by this member (or shared changes were coordinated first)
