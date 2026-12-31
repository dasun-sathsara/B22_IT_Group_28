@225014H @api
Feature: Admin Plant List, Plant Delete, and Client Registration APIs (225014H)

  @PL-API-01
  Scenario: Admin filters plants by main category and mixed-case search text
    Given the Admin is authenticated via the API
    And a plant-list filtering fixture exists across two main categories
    When the Admin lists plants filtered by the fixture main category and search text "feRn"
    Then the API responds with status 200
    And the Admin plant list contains only the two matching ferns with all expected fields and types

  @PL-API-02
  Scenario: Admin cannot list plants when sorting by an unsupported sortBy field
    Given the Admin is authenticated via the API
    When the Admin lists plants sorted by "category"
    Then the API responds with status 400
    And the API response reports success false
    And the API response message is "Invalid sortBy value. Allowed: name, price, quantity"

  @PL-API-03
  Scenario: Client cannot access the Admin plant list with a Client token
    Given the Client is authenticated via the API
    When the Client requests the Admin plant list
    Then the API responds with status 403
    And the API response reports success false
    And the API response message is "You do not have permission to access this resource"

  @PL-API-04
  Scenario: Admin deletes an unused plant and follow-up Guest lookup returns 404
    Given the Admin is authenticated via the API
    And an unused plant fixture exists for plant-list tests
    When the Admin deletes the target plant via the API
    Then the API responds with status 200
    And the API response reports success true
    And the API response message is "Plant deleted successfully"
    And the API response omits data and errors
    And a follow-up Guest lookup of the deleted plant returns status 404 with "Plant not found"

  @PL-API-05
  Scenario: Admin cannot delete a plant that has existing sales records
    Given the Admin is authenticated via the API
    And a sold plant fixture exists for plant-list tests
    When the Admin deletes the target plant via the API
    Then the API responds with status 409
    And the API response reports success false
    And the API response message is "Plant cannot be deleted because it has sales records."
    And the API response omits data and errors
    And a follow-up Admin lookup confirms the target plant still exists

  @PL-API-06
  Scenario: Admin receives 404 when deleting a non-existent plant ID
    Given the Admin is authenticated via the API
    When the Admin attempts to delete a non-existent plant ID
    Then the API responds with status 404
    And the API response reports success false
    And the API response message is "Plant not found"
    And the API response omits data and errors

  @REG-API-01
  Scenario: Guest registers with minimum-length Full Name, Username, and Password
    When a Guest registers via the API with minimum-length Full Name, Username, and Password
    Then the registration succeeds with active CLIENT fields and no sensitive properties
    And a follow-up Admin users search finds the newly registered account

  @REG-API-01
  Scenario: Guest cannot re-register an already taken username with a different email
    Given a registered Client account already exists for registration tests
    When a Guest attempts to register with the existing username and a new email
    Then the API responds with status 409
    And the API validation error for field "username" is "Username is already taken"

  Scenario Outline: Guest registration rejects invalid field lengths (<tcId>)
    When a Guest submits an API registration with field "<field>" set to "<invalidValue>"
    Then the API responds with status 400
    And the API validation error for field "<field>" is "<expectedError>"
    And a follow-up Admin users search confirms the attempted username was not created

    @REG-API-02
    Examples:
      | tcId       | field    | invalidValue | expectedError                                 |
      | REG-API-02 | fullName | N            | Full name must be between 2 and 50 characters |

    @REG-API-03
    Examples:
      | tcId       | field | invalidValue                                                                                          | expectedError                        |
      | REG-API-03 | email | aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa@example.com | Email must not exceed 100 characters |

    @REG-API-05
    Examples:
      | tcId       | field    | invalidValue | expectedError                                |
      | REG-API-05 | username | nil          | Username must be between 4 and 20 characters |

  @REG-API-04
  Scenario: Guest cannot register when email already exists in a different letter case
    Given a registered Client account already exists for registration tests
    When a Guest attempts to register with the existing email in uppercase
    Then the API responds with status 409
    And the API validation error for field "email" is "Email is already registered"
    And the API response omits data
    And a follow-up Admin users search confirms the attempted username was not created

  @REG-API-06
  Scenario: Guest cannot register when username belongs to an inactive Client in a different case
    Given an inactive Client account exists for registration tests
    When a Guest attempts to register with the inactive account's username in uppercase
    Then the API responds with status 409
    And the API validation error for field "username" is "Username is already taken"
    And a follow-up Admin users search confirms only the original inactive account remains

  @REG-API-07
  Scenario: Guest sending extra role ADMIN still receives a standard CLIENT account
    When a Guest registers via the API with an extra role field set to "ADMIN"
    Then the registration succeeds with active CLIENT fields and no sensitive properties
    And a follow-up Admin users search finds the newly registered account

  @REG-API-08
  Scenario: New Guest registration appears in the Admin users list
    When a Guest registers a standard Client account directly via the API
    Then the registration succeeds with active CLIENT fields and no sensitive properties
    And a follow-up Admin users search finds the newly registered account

  @REG-API-09
  Scenario: Guest receives 415 when sending a plain text registration body
    When a Guest sends a plain text registration request body
    Then the API responds with status 415
    And the API response reports success false
    And the API response message is "Content-Type must be application/json"
    And the API response omits data and errors
    And a follow-up Admin users search confirms the attempted username was not created

  @bug @G28-004 @DX-API-03
  Scenario: Direct API registration allows immediate Client login (known bug G28-004)
    Given a Guest has registered a fresh Client account directly via the API
    When that newly registered Client logs in via the API
    Then the Client login returns status 200 with a working Bearer token

  @bug @G28-012 @DX-API-02
  Scenario: Filtered Admin plant list returns ordered pages and the 11th plant on page 2 (known bug G28-012)
    Given the Admin is authenticated via the API
    And 11 plants with a shared search prefix exist in one sub-category plus 1 outside
    When the Admin inspects pages 1, 2, 3 at size 10 and page 2 at size 1 for the 11-plant filter
    Then the paginated Admin plant responses return exact ordered IDs including the 11th plant on page 2
