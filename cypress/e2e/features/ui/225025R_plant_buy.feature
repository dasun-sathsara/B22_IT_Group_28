@225025R @ui
Feature: Admin Add/Edit Plant and Client Buy Plant UI (225025R)

  @PAE-UI-01
  Scenario: Admin sees a red Name error for a 26-character plant name on Add Plant
    Given a sub-category fixture exists for plant form tests
    And the Admin is signed in to the Admin UI
    When the Admin adds a plant on the Add Plant form with a 26-character name, the fixture sub-category, price "17.50" and quantity "9"
    Then the plant form Name field shows the red error "Plant name must be between 3 and 25 characters"
    And the Add Plant form stays open and the submitted plant is not saved

  @PAE-UI-02
  Scenario: Add Plant category dropdown offers only sub-categories
    Given a sub-category fixture exists for plant form tests
    And the Admin is signed in to the Admin UI
    When the Admin opens the Add Plant form
    Then the Category dropdown lists the fixture sub-category and only sub-categories, not its main category

  @PAE-UI-03
  Scenario: Admin sees a red Quantity error for quantity -1 on Add Plant
    Given a sub-category fixture exists for plant form tests
    And the Admin is signed in to the Admin UI
    When the Admin adds a plant on the Add Plant form with a new name, the fixture sub-category, price "8.25" and quantity "-1"
    Then the plant form Quantity field shows the red error "Quantity cannot be negative"
    And the Add Plant form stays open and the submitted plant is not saved

  @PAE-UI-04
  Scenario: Admin saves a 25-character plant name after trimming the outer spaces
    Given a sub-category fixture exists for plant form tests
    And the Admin is signed in to the Admin UI
    When the Admin adds a plant on the Add Plant form with a 25-character name padded with outer spaces, the fixture sub-category, price "0.01" and quantity "1"
    Then the Admin is taken to the plants list with the message "Plant created successfully"
    And the plants list shows the trimmed plant name with price "0.01"
    And the saved plant name has 25 characters and no outer spaces

  @PAE-UI-05
  Scenario: Admin sees a duplicate Name error for an existing plant name in a different letter case
    Given a plant with price 12.00 and quantity 4 exists for plant form tests
    And the Admin is signed in to the Admin UI
    When the Admin adds a plant on the Add Plant form with the existing plant name in a different letter case, the fixture sub-category, price "22.00" and quantity "2"
    Then the plant form Name field shows the red error "Plant name already exists"
    And only one plant with that name exists

  @PAE-UI-06
  Scenario: Admin cancels Edit Plant and the price stays unchanged
    Given a plant with price 15.00 and quantity 6 exists for plant form tests
    And the Admin is signed in to the Admin UI
    When the Admin opens the Edit Plant form of that plant
    And the Admin changes the Price to "99.00" and clicks Cancel
    Then the Admin is taken to the plants list
    And reopening the Edit Plant form of that plant shows Price "15.00"

  @PAE-UI-07
  Scenario: Admin sees Plant not found when editing a non-existent plant
    Given the Admin is signed in to the Admin UI
    When the Admin opens the Edit Plant form of a non-existent plant
    Then the plant form page shows "Plant not found" with a "Back to Plants" button back to the plant list

  @bug @G28-003 @GAP-UI-26
  Scenario: Add Plant rejects price 0 with a red Price error and saves nothing
    Given a sub-category fixture exists for plant form tests
    And the Admin is signed in to the Admin UI
    When the Admin adds a plant on the Add Plant form with a new name, the fixture sub-category, price "0" and quantity "5"
    Then the plant form Price field shows the red error "Price must be greater than 0"
    And the Add Plant form stays open and the submitted plant is not saved

  @BUY-UI-01
  Scenario: Client sees Quantity 1 by default and Total Price 32.50 after changing Quantity to 2
    Given a plant with price 16.25 and stock 7 exists for buy tests
    And the Client is signed in to the Client UI
    When the Client opens the Buy page of that plant
    Then the Buy page shows that plant's name, unit price "16.25" and available stock "7", with Quantity "1" and Total Price "16.25"
    When the Client sets the Buy page Quantity to "2"
    Then the Buy page Total Price shows "32.50"

  @BUY-UI-02
  Scenario: Client sees the out-of-stock message and a disabled Confirm Purchase for a plant with stock 0
    Given a plant with price 9.50 and stock 0 exists for buy tests
    And the Client is signed in to the Client UI
    When the Client opens the Buy page of that plant
    Then the Buy page shows the out-of-stock message "This plant is out of stock" and Confirm Purchase is disabled
    And the out-of-stock message is a yellow banner inside the card
    And the Admin sales list shows 0 sales of that plant

  Scenario Outline: Client sees a red Quantity error and no purchase is made (<tcId>)
    Given a plant with price 9.50 and stock 9 exists for buy tests
    And the Client is signed in to the Client UI
    When the Client submits Quantity "<quantity>" on the Buy page of that plant
    Then the Buy page Quantity field shows the red error "<error>"
    And after reloading, the Buy page shows available stock "9"
    And the Admin sales list shows 0 sales of that plant

    @BUY-UI-03
    Examples:
      | tcId      | quantity | error                |
      | BUY-UI-03 |          | Quantity is required |

    @BUY-UI-04
    Examples:
      | tcId      | quantity | error                           |
      | BUY-UI-04 | 1.5      | Quantity must be a whole number |

  @BUY-UI-05
  Scenario: Client is told only 2 items are left when confirming 4 after the stock dropped from 5 to 2
    Given a plant with price 9.50 and stock 5 exists for buy tests
    And the Client is signed in to the Client UI
    And the Client has entered Quantity "4" on the Buy page of that plant
    When the Client confirms the purchase after the Admin sells 3 of that plant in another session
    Then the Buy page stays open with the message "Only 2 items available in stock" and shows available stock "2" after reloading
    And the Admin sales list shows 1 sale of that plant

  @bug @G28-002 @BUY-UI-06
  Scenario: Only one of two Clients can buy the last item and the final stock is 0
    Given a plant with price 10.00 and stock 1 exists for buy tests
    And the Client is signed in to the Client UI
    And a second Client is authenticated via the API for buy tests
    When both Clients confirm purchasing the last item at the same moment
    Then exactly one of the two purchases succeeds and the other Client is told "This plant is out of stock"
    And the Buy page of that plant shows the out-of-stock banner and stock "0" with 1 sale in the Admin sales list

  @BUY-UI-07
  Scenario: Client returns to Plant Details with the stock unchanged after clicking Cancel on Buy Plant
    Given a plant with price 9.50 and stock 11 exists for buy tests
    And the Client is signed in to the Client UI
    And the Client has entered Quantity "3" on the Buy page of that plant
    When the Client clicks Cancel on the Buy page
    Then the Client is taken to the Plant Details page of that plant
    And the Buy page of that plant shows available stock "11" and no sale was recorded

  @BUY-UI-08
  Scenario: Client sees Plant not found when opening Buy Plant for a non-existent plant
    Given the Client is signed in to the Client UI
    When the Client opens the Buy page of a non-existent plant
    Then the Buy page shows "Plant not found" with the hint "The plant may have been removed or the link is incorrect." and a "Back to Catalog" button to the catalog

  @bug @G28-015 @VER-UI-01
  Scenario: Client sees Total Price 150.00 for Quantity 10 on a plant priced 15.00
    Given a plant with price 15.00 and stock 15 exists for buy tests
    And the Client is signed in to the Client UI
    When the Client opens the Buy page of that plant
    And the Client sets the Buy page Quantity to "10"
    Then the Buy page Total Price shows "150.00"

  @bug @G28-016 @VER-UI-02
  Scenario: Client sees the red error "Quantity must be greater than 0" for Quantity 0 on Buy Plant
    Given a plant with price 9.50 and stock 9 exists for buy tests
    And the Client is signed in to the Client UI
    When the Client submits Quantity "0" on the Buy page of that plant
    Then the Buy page Quantity field shows the red error "Quantity must be greater than 0"

  @bug @G28-002 @GAP-UI-23
  Scenario: Confirm Purchase is disabled while the request is pending and the stock drops exactly once
    Given a plant with price 9.50 and stock 6 exists for buy tests
    And the Client is signed in to the Client UI
    When the Client confirms Quantity "2" on the Buy page while the purchase request is held
    Then Confirm Purchase stays disabled while the request is held
    When the held purchase request is released
    Then the plant stock is 4 and the Admin sales list shows 1 sale of that plant

  @bug @G28-002 @DX-X-02
  Scenario: A cent-price purchase of 3 items creates one sale of 0.30 and drops the stock from 8 to 5
    Given a plant with price 0.10 and stock 8 exists for buy tests
    And the Client is signed in to the Client UI
    When the Client submits Quantity "3" on the Buy page of that plant
    Then the Admin sales list shows one sale of that plant with these values
      | quantity | unitPrice | totalPrice |
      | 3        | 0.1       | 0.3        |
    And the plant stock is 5
    And the Buy page of that plant shows available stock "5"
