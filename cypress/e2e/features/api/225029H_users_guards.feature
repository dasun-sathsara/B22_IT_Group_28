@225029H @api
Feature: Admin User Management and Access Guard APIs (225029H)

  @USR-API-01
  Scenario: Admin retrieves only Client accounts ordered newest first
    Given the Admin is authenticated via the API
    And two active Client user fixtures exist for the user list check
    When the Admin requests the Admin users list filtered by the fixture tag
    Then the API responds with status 200
    And the users list returns both Clients newest first with exact fields and excludes Admin:
      | field        | type   |
      | id           | number |
      | username     | string |
      | fullName     | string |
      | email        | string |
      | role         | string |
      | status       | string |
      | registeredAt | string |

  @USR-API-02
  Scenario: Admin filters users by inactive status and search text
    Given the Admin is authenticated via the API
    And active and inactive Client fixtures exist for status and search filtering
    When the Admin lists users with status "INACTIVE" and search matching the hold prefix
    Then the API responds with status 200
    And only the matching inactive hold Client is returned

  @USR-API-03
  Scenario: Admin deactivating an active Client invalidates its token while retaining purchase history
    Given the Admin is authenticated via the API
    And an active Client fixture with a token and prior purchase exists
    When the Admin deactivates that Client via the API
    Then the deactivation returns status 200 with inactive status and exact message
    And the deactivated Client token returns 401 inactive while Admin sales retains the purchase

  @USR-API-04
  Scenario: Admin receives 409 conflict when deactivating an already inactive Client
    Given the Admin is authenticated via the API
    And an inactive Client fixture exists for user management tests
    When the Admin attempts to deactivate that target Client via the API
    Then the user API confirms status 409, success false, and message "User is already inactive"
    And a follow-up Admin users search confirms the target Client remains "INACTIVE"

  @USR-API-05
  Scenario: Admin reactivating an inactive Client keeps pre-deactivation tokens invalid
    Given the Admin is authenticated via the API
    And a deactivated Client fixture with a saved pre-deactivation token exists
    When the Admin activates that Client via the API
    Then the activation returns status 200 with active status and exact message
    And the old Client token returns 401 invalid token while Admin users shows "ACTIVE"

  @USR-API-06
  Scenario: Admin receives 409 conflict when activating an already active Client
    Given the Admin is authenticated via the API
    And an active Client fixture exists for user management tests
    When the Admin attempts to activate that target Client via the API
    Then the user API confirms status 409, success false, and message "User is already active"
    And a follow-up Admin users search confirms the target Client remains "ACTIVE"

  @USR-API-07
  Scenario: Admin receives 404 when attempting to deactivate the Admin account ID
    Given the Admin is authenticated via the API
    When the Admin attempts to deactivate the seeded Admin account ID
    Then the API responds with status 404
    And the API response reports success false
    And the API response message is "User not found"
    And the user API response omits data and errors

  @USR-API-09
  Scenario: Admin retrieves active Clients sorted alphabetically by username ascending
    Given the Admin is authenticated via the API
    And two active Clients and one inactive Client exist for sorting tests
    When the Admin lists active users sorted by username ascending for the sort fixture
    Then the API responds with status 200
    And only the two active Clients are returned ordered alphabetically by username

  @USR-API-10
  Scenario: Admin receives 400 when passing an unsupported sortDir value
    Given the Admin is authenticated via the API
    When the Admin lists users with sortDir "up"
    Then the API responds with status 400
    And the API response reports success false
    And the API response message is "Invalid sortDir value. Allowed: asc, desc"

  @USR-API-12
  Scenario: Admin receives 404 when activating a non-existent user ID
    Given the Admin is authenticated via the API
    When the Admin attempts to activate user ID 999999995
    Then the API responds with status 404
    And the API response reports success false
    And the API response message is "User not found"

  @NAV-API-01
  Scenario: Client retrieves own account details without password fields
    Given an active Client fixture is registered and logged in via the API
    When that Client requests their own profile via the API
    Then the API responds with status 200
    And the Client profile returns exact account details without password fields

  Scenario Outline: Protected user and profile APIs enforce role and authentication guards (<tcId>)
    Given an authenticated caller context is prepared for role "<role>"
    When caller "<role>" requests endpoint "<endpoint>"
    Then the API responds with status <status>
    And the API response reports success false
    And the API response message is "<message>"

    @USR-API-11
    Examples:
      | tcId       | role  | endpoint         | status | message                 |
      | USR-API-11 | guest | admin_users_list | 401    | Authentication required |

    @USR-API-08
    Examples:
      | tcId       | role   | endpoint             | status | message                                          |
      | USR-API-08 | client | admin_users_list_all | 403    | You do not have permission to access this resource |

    @NAV-API-02
    Examples:
      | tcId       | role  | endpoint  | status | message                 |
      | NAV-API-02 | guest | client_me | 401    | Authentication required |

    @NAV-API-03
    Examples:
      | tcId       | role  | endpoint  | status | message                                          |
      | NAV-API-03 | admin | client_me | 403    | You do not have permission to access this resource |

  @bug @bug-16 @G28-013 @VER-API-01
  Scenario: Deactivated Client token cannot access Client profile or Admin API endpoints (known bug G28-013)
    Given the Admin is authenticated via the API
    And a Client logs in to obtain a token and is then deactivated by the Admin
    When that deactivated Client token calls profile, list users, create category, and self-activate
    Then the Client profile returns 401 inactive and every Admin endpoint rejects the token with 401 or 403
