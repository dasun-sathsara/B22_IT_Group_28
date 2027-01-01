@225004D @api
Feature: Admin Dashboard Summary and Client Public Catalog APIs (225004D)

  @DASH-API-01
  Scenario: Admin gets dashboard summary with valid counts and revenue
    Given the Admin is authenticated via the API
    When the Admin requests the dashboard summary API
    Then the API responds with status 200
    And the dashboard summary API returns valid integer counts, numeric revenue, and at least one active Client

  @DASH-API-02
  Scenario: Dashboard summary updates after adding categories, plants, sales, and clients
    Given the Admin is authenticated via the API
    And test categories, plants, sales, and clients are created for the dashboard summary check
    When the Admin requests the dashboard summary API
    Then the API responds with status 200
    And the dashboard summary matches the newly added counts and excludes Admin from user totals

  @DASH-API-03
  Scenario: Guest gets 401 on dashboard summary without an auth token
    When an unauthenticated Guest requests the dashboard summary API
    Then the API responds with status 401
    And the API response reports success false
    And the API response message is "Authentication required"
    And the dashboard error response has no data, errors, or trace fields

  @DASH-API-04
  Scenario: Client gets 403 when calling dashboard summary with a Client token
    Given the Client is authenticated via the API
    When the Client requests the dashboard summary API
    Then the API responds with status 403
    And the API response reports success false
    And the API response message is "You do not have permission to access this resource"

  Scenario Outline: Dashboard summary rejects malformed and invalidated tokens (<tcId>)
    When a request is sent to the dashboard summary API with a "<tokenType>" token
    Then the API responds with status 401
    And the API response reports success false
    And the API response message is "Invalid or expired token"
    And the dashboard error response has no data, errors, or trace fields

    @DASH-API-05
    Examples:
      | tcId        | tokenType |
      | DASH-API-05 | malformed |

    @DASH-API-06
    Examples:
      | tcId        | tokenType   |
      | DASH-API-06 | invalidated |

  @DASH-API-07
  Scenario: Guest can check application health without authentication
    When the health endpoint is checked
    Then the API responds with status 200
    And the API response reports success true
    And the API response message is "Application is running"
    And the application and database health are both UP
    And the health response is JSON with only status and database fields

  @DASH-API-08
  Scenario: Admin gets 405 when sending POST to dashboard summary
    Given the Admin is authenticated via the API
    When the Admin sends POST to the dashboard summary API
    Then the API responds with status 405
    And the API response reports success false
    And the API response message is "Method POST is not supported for this endpoint"
    And the dashboard error response has no data, errors, or trace fields

  Scenario Outline: Public plant catalog rejects invalid query parameters (<tcId>)
    When a Guest requests the public plant catalog with "<param>" set to "<value>"
    Then the API responds with status 400
    And the API response reports success false
    And the API response message is "<expectedMessage>"

    @PCAT-API-01
    Examples:
      | tcId        | param  | value    | expectedMessage                             |
      | PCAT-API-01 | sortBy | quantity | Invalid sortBy value. Allowed: name, price |

    @PCAT-API-04
    Examples:
      | tcId        | param | value | expectedMessage                  |
      | PCAT-API-04 | size  | 101   | Size must be between 1 and 100   |

    @PCAT-API-05
    Examples:
      | tcId        | param | value | expectedMessage             |
      | PCAT-API-05 | page  | 0     | Page must be 1 or greater   |

  @PCAT-API-02
  Scenario: Guest gets the default 12-item catalog page sorted by name ascending
    Given 13 plants exist in a catalog test category
    When a Guest requests the default public catalog page for those 13 plants
    Then the API responds with status 200
    And the public catalog returns the first 12 plants in name order with hidden exact stock

  @PCAT-API-03
  Scenario: Client gets the second plant when requesting page 2 with size 1
    Given the Client is authenticated via the API
    And 13 plants exist in a catalog test category
    When the Client requests page 2 with size 1 on the public catalog for those 13 plants
    Then the API responds with status 200
    And the public catalog returns only the second plant with page 2 of 13 metadata

  @PCAT-API-06
  Scenario: Guest filters public catalog by a main category and gets plants from all its sub-categories
    Given two sub-categories under one main category and a third plant in another main category exist
    When a Guest filters the public catalog by the main category
    Then the API responds with status 200
    And the public catalog returns only the two plants from both child sub-categories

  @PCAT-API-07
  Scenario: Guest can search the public catalog case-insensitively even with an invalid token
    Given Silver Fern and Palm API plants exist in a catalog test category
    When a Guest searches that catalog category for "FeRn" with an invalid token
    Then the API responds with status 200
    And the public catalog returns only the matching Silver Fern plant

  @PCAT-API-08
  Scenario: Searching public catalog for "%_" treats wildcards as plain text and returns no plants
    Given Fern and Palm plants exist in a catalog test category
    When a Guest searches that catalog category for literal "%_"
    Then the API responds with status 200
    And the public catalog returns an empty first page with zero total elements

  @PCAT-API-09
  Scenario: Admin sorts public catalog by price descending with ID tie-breaker
    Given the Admin is authenticated via the API
    And three test plants with prices 9.00, 20.00, and 20.00 exist in a catalog category
    When the Admin sorts that catalog category by price descending
    Then the API responds with status 200
    And the public catalog orders equal top prices by ascending ID ahead of the cheaper plant

  @PCAT-API-10
  Scenario: Guest retrieves main categories with nested sub-categories from public categories API
    Given a main category with two sub-categories and an empty main category exist
    When a Guest requests the public catalog categories API
    Then the API responds with status 200
    And the public categories response lists the nested sub-categories and empty main category cleanly
