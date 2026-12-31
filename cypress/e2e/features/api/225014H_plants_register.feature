@225014H @api
Feature: Admin Plant List, Plant Delete, and Client Registration APIs (225014H)

  @PL-API-01
  Scenario: Admin filters plants by main category and mixed-case search text
    Given the Admin is authenticated via the API
    And a fixture set of plants across two main categories exists for filtering
    When the Admin lists plants filtered by the fixture main category and search text "feRn"
    Then the API responds with status 200
    And the Admin plant list contains only the two matching ferns with expected field types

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
    And an unused plant fixture exists with no sales records
    When the Admin deletes the target plant via the API
    Then the API responds with status 200
    And the API response message is "Plant deleted successfully"
    And a follow-up Guest lookup of the deleted plant returns status 404 with "Plant not found"

  @PL-API-05
  Scenario: Admin cannot delete a plant that has existing sales records
    Given the Admin is authenticated via the API
    And a plant fixture exists with an existing sale record
    When the Admin deletes the target plant via the API
    Then the API responds with status 409
    And the API response message is "Plant cannot be deleted because it has sales records."
    And a follow-up Admin lookup confirms the target plant still exists

  @PL-API-06
  Scenario: Admin receives 404 when deleting a non-existent plant ID
    Given the Admin is authenticated via the API
    When the Admin attempts to delete non-existent plant ID 999999994
    Then the API responds with status 404
    And the API response message is "Plant not found"

  @REG-API-01
  Scenario: Guest registers with minimum-length fields and duplicate username returns 409
    When a Guest registers via the API with minimum-length Full Name, Username, and Password
    Then the registration succeeds with active CLIENT role and no token or password fields
    And a follow-up Admin users search finds the newly registered account
    And re-registering the same username with a different email returns status 409 with field error "Username is already taken"

  @REG-API-02 @REG-API-03 @REG-API-05
  Scenario Outline: Guest registration rejects invalid field lengths (<tcId>)
    When a Guest submits an invalid API registration payload for case "<caseKey>"
    Then the API responds with status 400
    And the API validation error for field "<field>" is "<expectedError>"
    And a follow-up Admin users search confirms the attempted username was not created

    Examples:
      | tcId       | caseKey         | field    | expectedError                                 |
      | REG-API-02 | short_full_name | fullName | Full name must be between 2 and 50 characters |
      | REG-API-03 | overlong_email  | email    | Email must not exceed 100 characters          |
      | REG-API-05 | short_username  | username | Username must be between 4 and 20 characters  |

  @REG-API-04
  Scenario: Guest cannot register when email already exists in a different letter case
    Given a registered Client account already exists
    When a Guest attempts to register with the existing email in uppercase
    Then the API responds with status 409
    And the API validation error for field "email" is "Email is already registered"
    And a follow-up Admin users search confirms the attempted username was not created

  @REG-API-06
  Scenario: Guest cannot register when username belongs to an inactive Client in a different case
    Given an inactive Client account exists in the system
    When a Guest attempts to register with the inactive account's username in uppercase
    Then the API responds with status 409
    And the API validation error for field "username" is "Username is already taken"
    And a follow-up Admin users search confirms only the original inactive account remains

  @REG-API-07
  Scenario: Guest sending extra role ADMIN still receives a standard CLIENT account
    When a Guest registers via the API with an extra role field set to "ADMIN"
    Then the registration succeeds with active CLIENT role and no token or password fields
    And a follow-up Admin users search finds the newly registered account

  @REG-API-08
  Scenario: New Guest registration appears in the Admin users list
    When a Guest registers a standard Client account directly via the API
    Then the registration succeeds with active CLIENT role and no token or password fields
    And a follow-up Admin users search finds the newly registered account

  @REG-API-09
  Scenario: Guest receives 415 when sending a plain text registration body
    When a Guest sends a plain text registration request body
    Then the API responds with status 415
    And the API response message is "Content-Type must be application/json"
    And a follow-up Admin users search confirms the attempted username was not created

  @bug @G28-004 @DX-API-03
  Scenario: Direct API registration allows immediate Client login (known bug G28-004)
    When a Guest registers a standard Client account directly via the API
    Then the registration succeeds with active CLIENT role and no token or password fields
    When the newly registered Client logs in via the API
    Then the Client login returns status 200 with a Bearer token

  @bug @G28-012 @DX-API-02
  Scenario: Filtered Admin plant list returns the 11th plant on page 2 (known bug G28-012)
    Given the Admin is authenticated via the API
    And 11 plants with a shared search prefix exist in one sub-category plus 1 outside
    When the Admin requests page 2 of the filtered 11 plants at size 10 via the API
    Then page 2 returns totalElements 11, totalPages 2, and the 11th plant record
