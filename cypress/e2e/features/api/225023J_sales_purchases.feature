@225023J @api
Feature: Admin Sales and Client My Purchases API

  @SALE-API-01
  Scenario: An Admin sale records the customer and reduces inventory
    Given a sales fixture plant "Sale API" priced at 14.25 with stock 7
    When the Admin records a sale of 2 fixture units
    Then the sale is created with these values
      | quantity | unitPrice | totalPrice | customer | customerType |
      | 2        | 14.25     | 28.50      | Admin    | ADMIN        |
    And the recorded sale can be retrieved and the fixture stock is 5

  Scenario Outline: Invalid Admin sale inputs preserve inventory and sales (<tcId>)
    Given a sales fixture plant "Sale validation" priced at 14.25 with stock 4
    When the Admin attempts a sale of <quantity> units with the fixture plant <plant>
    Then the sales API rejects the <field> field with "<error>"
    And the sales count and fixture stock of 4 remain unchanged

    @SALE-API-02
    Examples:
      | tcId        | quantity | plant   | field    | error                           |
      | SALE-API-02 | 1        | omitted | plantId  | Plant is required               |

    @SALE-API-03
    Examples:
      | tcId        | quantity | plant    | field    | error                           |
      | SALE-API-03 | 5        | included | quantity | Only 4 items available in stock |

  @SALE-API-04
  Scenario: The Client customer-type filter returns only Client purchases newest first
    Given one Admin sale and two Client fixture purchases
    When the Admin lists sales for Client customers
    Then the two Client sales are returned newest first with their customer details

  @SALE-API-05
  Scenario: Both Colombo calendar boundaries are inclusive
    Given four sales bracket the Colombo date range
      | plant           | price | quantity | utc                  |
      | Before boundary | 12.50 | 1        | 2026-11-15T18:29:59Z |
      | Date Plant 1    | 12.50 | 1        | 2026-11-15T18:30:00Z |
      | Date Plant 2    | 12.50 | 1        | 2026-11-17T18:29:59Z |
      | After boundary  | 12.50 | 1        | 2026-11-17T18:30:00Z |
    When the Admin lists sales from "2026-11-16" through "2026-11-17"
    Then only the inclusive sale fixtures are returned newest first

  @SALE-API-06
  Scenario: The Admin Sales API rejects a reversed date range
    Given the Admin is authenticated via the API
    When the Admin lists sales from "2026-11-18" through "2026-11-17"
    Then the sales API returns error 400 with message "soldFrom must be on or before soldTo"

  @SALE-API-07
  Scenario: Deleting a Client sale restores stock and removes its purchase entry
    Given a Client purchase of 3 units and another purchase to keep
    And the sale fixture inventory has 4 units remaining
    When the Admin deletes the Client fixture sale through the API
    Then the sale deletion succeeds
    And the deleted purchase is absent, the other remains, and fixture stock is 7

  @SALE-API-08
  Scenario: The Admin cannot delete a nonexistent sale
    Given the Admin is authenticated via the API
    When the Admin deletes the nonexistent sale 999999996
    Then the sales API returns error 404 with message "Sale not found"

  @SALE-API-09
  Scenario: Admin sales require authentication
    When an unauthenticated caller requests the "admin sales list" resource
    Then the sales API returns error 401 with message "Authentication required"

  @SALE-API-10
  Scenario: Only in-stock plants are returned in name order with stock labels
    Given these sales inventory fixtures
      | plant       | price | stock |
      | Zinnia API  | 11.00 | 6     |
      | Aloe API    | 9.50  | 2     |
      | Empty API   | 14.00 | 0     |
    When the Admin lists the in-stock sale plants
    Then only the two stocked fixture plants are listed in name order with their stock labels

  @bug @G28-001 @PUR-API-01
  Scenario: The purchase API counts and returns only the signed-in Client's purchases
    Given these purchase fixtures for one Client
      | plant       | price | quantity |
      | Boston Fern | 15.00 | 10       |
    And a different Client purchased 3 units of "Spider Plant" at 10.00 each
    When the Client requests purchase page 1 with size 20
    Then the purchase response contains only the fixture Client's receipt

  @PUR-API-02
  Scenario: A Client with no purchases receives an empty page
    Given a new Client fixture without purchases
    When the Client requests purchase page 1 with size 10
    Then the purchase response is empty with page 1, size 10, total 0 and 0 pages

  @PUR-API-03
  Scenario: Total-price sorting uses purchase ID to break ties
    Given these purchase fixtures for one Client
      | plant  | price | quantity |
      | Item 1 | 8.00  | 1        |
      | Item 2 | 8.00  | 1        |
      | Item 3 | 15.00 | 1        |
    When the Client requests size 100 sorted by "totalPrice" ascending
    Then the three purchases are ordered by ascending total and ID

  @PUR-API-04
  Scenario: A page beyond the end has no items and retains the pagination totals
    Given a Client fixture with 11 purchases
    When the Client requests purchase page 3 with size 10
    Then the purchase response is empty with page 3, size 10, total 11 and 2 pages

  @PUR-API-05
  Scenario: Admin credentials cannot read Client purchases
    Given the Admin is authenticated via the API
    When the Admin requests Client purchase page 1
    Then the sales API returns error 403 with message "You do not have permission to access this resource"

  @PUR-API-06
  Scenario: My Purchases rejects an unsupported sort
    Given a new Client fixture without purchases
    When the Client requests size 10 sorted by "customer" ascending
    Then the sales API returns error 400 with message "Invalid sortBy value. Allowed: purchaseDate, plantName, quantity, totalPrice"

  @bug @G28-014 @VER-API-02
  Scenario: Leap day is accepted by the Admin Sales API
    Given the Admin is authenticated via the API
    When the Admin lists sales from "2024-02-29"
    Then the sales API returns a successful sales page
