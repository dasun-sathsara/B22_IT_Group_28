@smoke @api
Feature: Application health and unauthenticated API access guards

  Scenario: Health endpoint reports application and database as UP
    When the health endpoint is checked
    Then the API responds with status 200
    And the API response reports success true
    And the API response message is "Application is running"
    And the application and database health are both UP

  Scenario Outline: Protected API endpoints reject unauthenticated requests (<resource>)
    When an unauthenticated caller requests the "<resource>" resource
    Then the API responds with status 401
    And the API response reports success false
    And the API response message is "Authentication required"

    Examples:
      | resource                |
      | admin dashboard summary |
      | admin categories list   |
      | admin plants list       |
      | admin sales list        |
      | admin users list        |
      | client profile          |
      | client purchases list   |
      | client buy plant info   |
