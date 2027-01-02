@225023J @ui
Feature: Admin Sales and Client My Purchases screens

  @SALE-UI-01
  Scenario: Admin Sales shows the newest sale first with all required sale fields
    Given the Admin is signed in to the Admin UI
    And these Admin sales in creation order
      | plant    | price | quantity |
      | Old Lily | 10.00 | 2        |
      | New Fern | 12.50 | 1        |
    When the Admin opens Sales
    Then the fixture sales show their plant, quantity, total, sold date and customer in newest order

  @SALE-UI-02
  Scenario: A mixed-case customer search finds the Admin sale
    Given the Admin is signed in to the Admin UI
    And an Admin sale and a Client purchase for customer search
    When the Admin searches Sales for "AdMi"
    Then only the expected Admin sale is shown

  @SALE-UI-03
  Scenario: Sell Plant offers only stocked plants in name order
    Given the Admin is signed in to the Admin UI
    And these sales inventory fixtures
      | plant     | price | stock |
      | Zinnia UI | 11.00 | 6     |
      | Aloe UI   | 9.50  | 2     |
      | Empty UI  | 14.00 | 0     |
    When the Admin opens Sell Plant
    Then the plant options show the stocked fixtures in name order with stock labels

  @SALE-UI-04
  Scenario: Sell Plant displays a red validation error for zero quantity
    Given the Admin is signed in to the Admin UI
    And a sales fixture plant "Sell Zero UI" priced at 10.00 with stock 6
    When the Admin submits a sale for 0 fixture units
    Then Sell Plant stays open with the visible red error "Quantity must be greater than 0"
    And Admin Plants shows 6 fixture units in stock

  @SALE-UI-05
  Scenario: A completed Admin sale appears in Sales and reduces stock
    Given the Admin is signed in to the Admin UI
    And a sales fixture plant "Sell One UI" priced at 21.50 with stock 3
    When the Admin completes a sale for 1 fixture unit
    Then Sales confirms the completed sale of 1 unit for "21.50" to Admin
    And Admin Plants shows 2 fixture units in stock

  @SALE-UI-06
  Scenario: Cancelling the sale deletion leaves the sale and plant stock unchanged
    Given the Admin is signed in to the Admin UI
    And an Admin sale of 2 "Cancel Del UI" units with 5 remaining
    When the Admin cancels deletion of the fixture sale and reloads Sales
    Then the confirmation identifies the sale and the sale is retained
    And Admin Plants shows 5 fixture units in stock

  @SALE-UI-07
  Scenario: Admin Sales shows an empty-state message when no sales match
    Given the Admin is signed in to the Admin UI
    When the Admin searches Sales for "NoSuchSaleRecord99"
    Then Sales displays "No sales found"

  @SALE-UI-08
  Scenario: An Admin sale updates the stock badge in the Guest catalog
    Given the Admin is signed in to the Admin UI
    And a sales fixture plant "Stock Cross UI" priced at 10.00 with stock 5
    When the Admin completes a sale for 2 fixture units
    Then Sales confirms the completed sale of 2 units for "20.00" to Admin
    And the Guest catalog displays the orange stock badge "Only 3 left"

  @SALE-UI-09
  Scenario: Cancelling Sell Plant returns to Sales without changing stock
    Given the Admin is signed in to the Admin UI
    And a sales fixture plant "Cancel Sale UI" priced at 12.50 with stock 12
    When the Admin cancels a prepared sale of 4 fixture units
    Then Sales contains no sale for the fixture plant
    And Admin Plants shows 12 fixture units in stock

  @bug @G28-001 @PUR-UI-01
  Scenario: My Purchases shows only the signed-in Client's purchases
    Given these purchase fixtures for one Client
      | plant       | price | quantity |
      | Boston Fern | 15.00 | 10       |
    And a different Client purchased 3 units of "Spider Plant" at 10.00 each
    When the fixture Client opens My Purchases
    Then My Purchases shows only the fixture Client's receipt

  @PUR-UI-02
  Scenario: A new Client sees the My Purchases empty state
    Given a new Client fixture without purchases
    When the fixture Client opens My Purchases
    Then My Purchases displays "You have not made any purchases yet."

  @PUR-UI-03
  Scenario: My Purchases preserves historical prices after a plant is repriced
    Given a Client purchased 2 fixture units at 17.25 before the current price became 30.00
    When the fixture Client opens My Purchases
    Then the purchase history displays unit price "17.25" and total "34.50"

  @PUR-UI-04
  Scenario: The Client purchase rows are read-only
    Given a Client fixture with 2 purchases
    When the fixture Client opens My Purchases
    Then the purchase rows provide plant links and no purchase actions

  @PUR-UI-05
  Scenario: Page two lists the remaining older purchases without duplicates
    Given a Client fixture with 15 purchases
    When the fixture Client reviews the first and second purchase pages
    Then the purchase pages contain 10 newer and 5 older distinct purchases

  @PUR-UI-06
  Scenario: My Purchases can be sorted by ascending quantity
    Given these purchase fixtures for one Client
      | plant       | price | quantity |
      | Seven units | 12.50 | 7        |
      | Two units   | 12.50 | 2        |
      | Four units  | 12.50 | 4        |
    When the fixture Client sorts My Purchases by quantity
    Then the header indicates ascending and the quantities are 2, 4 and 7

  @bug @bug-16 @G28-009 @DX-X-04
  Scenario: Purchase Date renders the receipt timestamp in Sri Lanka time
    Given a Client fixture with 1 purchase
    When the fixture Client opens My Purchases
    Then the purchase date matches the receipt minute in Colombo time

  @bug @G28-009 @GAP-UI-10
  Scenario: Purchase dates stay in Sri Lanka time after sorting and refreshing
    Given these purchase fixtures for one Client
      | plant         | price | quantity |
      | Receipt above | 15.00 | 1        |
      | Receipt below | 10.00 | 1        |
    When the fixture Client sorts My Purchases by total and refreshes
    And the fixture Client follows a plant link and uses Browse plants after the history is emptied
    Then My Purchases retains the sorted totals, links and required column controls on a narrow screen
    And the sorted purchase dates match their receipt minutes in Colombo time

  @bug @G28-014 @VER-API-02
  Scenario: Admin Sales accepts leap day in the sold-date filter
    Given the Admin is signed in to the Admin UI
    When the Admin filters Sales from "2024-02-29"
    Then Sales loads successfully for the requested date

  @bug @G28-002
  Scenario Outline: Cancelling and confirming Client sale deletion reconciles inventory (<tcId>)
    Given the Admin is signed in to the Admin UI
    And a Client buys <quantity> units of "<plant>" priced at <price> from <original> in stock
    When the Admin cancels and then confirms deletion of the Client sale
    Then the purchase and sale are removed and stock reconciles with <original> original and <remaining> after purchase

    @DX-X-07
    Examples:
      | tcId    | quantity | plant         | price | original | remaining |
      | DX-X-07 | 3        | Delta Cents   | 0.10  | 8        | 5         |

    @DX-X-08
    Examples:
      | tcId    | quantity | plant         | price | original | remaining |
      | DX-X-08 | 2        | Delta Restore | 1.10  | 4        | 2         |
