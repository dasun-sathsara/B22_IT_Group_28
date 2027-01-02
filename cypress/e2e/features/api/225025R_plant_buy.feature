@225025R @api
Feature: Plant Add/Edit and Buy Plant APIs (225025R)

  @PAE-API-01
  Scenario: Admin creates a plant at the maximum price 10000.00 with quantity 0
    Given the Admin is authenticated via the API
    And a sub-category fixture exists for plant form tests
    When the Admin creates a plant with price 10000.00 and quantity 0
    Then the API answers 201 with success true and message "Plant created successfully"
    And the created plant has these values
      | price | quantity | lowStock |
      | 10000 | 0        | true     |
    And a later Admin lookup returns the same plant
 
  Scenario Outline: Admin cannot create a plant with an invalid price (<tcId>)
    Given a sub-category fixture exists for plant form tests
    When the Admin creates a plant with price <price> and quantity 6
    Then the API returns 400 with the only field error "price": "<error>"
    And the plant is not saved

    @PAE-API-02
    Examples:
      | tcId       | price    | error                        |
      | PAE-API-02 | 10000.01 | Price cannot exceed 10000.00 |

    @bug @bug-16 @G28-003 @PAE-API-03
    Examples:
      | tcId       | price | error                        |
      | PAE-API-03 | 0     | Price must be greater than 0 |

    @PAE-API-04
    Examples:
      | tcId       | price  | error                                   |
      | PAE-API-04 | 12.501 | Price can have at most 2 decimal places |

  @PAE-API-05
  Scenario: Admin creates a plant with the price and quantity sent as strings
    Given the Admin is authenticated via the API
    And a sub-category fixture exists for plant form tests
    When the Admin creates a plant with price "10.500" and quantity "3" as strings
    Then the API answers 201 with success true and message "Plant created successfully"
    And the created plant has these values
      | price | quantity | lowStock |
      | 10.5  | 3        | true     |
    And a later Admin lookup returns price 10.5 and quantity 3 as numbers

  @PAE-API-06
  Scenario: Admin gets only the quantity error for an empty name and quantity 2.5
    Given a sub-category fixture exists for plant form tests
    And the plant count is noted for plant form tests
    When the Admin submits a plant with an empty name, price 12.5 and quantity 2.5
    Then the API returns 400 with the only field error "quantity": "Quantity must be a whole number"
    And the plant count is unchanged

  @PAE-API-07
  Scenario: Admin updates a plant price and Guests see the new price
    Given a plant with price 19.00 and quantity 7 exists for plant form tests
    When the Admin updates that plant to price 28.75
    Then the API answers 200 with success true and message "Plant updated successfully"
    And the updated plant has these values
      | price | quantity | lowStock |
      | 28.75 | 7        | false    |
    And a Guest sees price 28.75 in the plant details and the catalog

  @PAE-API-08
  Scenario: Admin lists only sub-categories sorted by parent name, then name
    Given the Admin is authenticated via the API
    And these categories exist for plant form tests
      | main  | sub  |
      | Alpha | Moss |
      | Alpha | Fern |
      | Beta  | Rose |
    When the Admin lists the sub-categories through the plant API
    Then the API answers 200 with success true and message "Sub-categories retrieved successfully"
    And the new sub-categories are listed by parent name, then name
    And the whole list is sorted and holds no main category

  @BUY-API-01
  Scenario: Client reads the exact available stock from buy-info
    Given the Client is authenticated via the API
    And a plant with price 13.25 and stock 12 exists for buy tests
    When the Client requests the buy-info of that plant
    Then the API responds with status 200
    And the buy-info shows these values
      | unitPrice | availableStock | outOfStock |
      | 13.25     | 12             | false      |

  @bug @bug-16 @G28-002 @BUY-API-02
  Scenario: Client buys the full stock of 6 and the sale shows in Admin sales and My Purchases
    Given the Client is authenticated via the API
    And a plant with price 11.50 and stock 6 exists for buy tests
    When the Client buys 6 of that plant through the API
    Then the purchase succeeds with status 201 and these values
      | quantity | unitPrice | totalPrice |
      | 6        | 11.5      | 69         |
    And the stock of that plant is 0
    And the sale shows in Admin sales and in the Client purchases

  Scenario Outline: Client cannot buy an invalid quantity (<tcId>)
    Given the Client is authenticated via the API
    And a plant with price 9.00 and stock 8 exists for buy tests
    And the Client purchase count is noted for buy tests
    When the Client buys <quantity> of that plant through the API
    Then the API returns 400 with the only field error "quantity": "<error>"
    And the stock is still 8 and no purchase was added

    @BUY-API-03
    Examples:
      | tcId       | quantity | error                           |
      | BUY-API-03 | 0        | Quantity must be greater than 0 |

    @BUY-API-04
    Examples:
      | tcId       | quantity | error                           |
      | BUY-API-04 | 9        | Only 8 items available in stock |

  @BUY-API-05
  Scenario: Client gets a 409 when buying a plant with stock 0
    Given the Client is authenticated via the API
    And a plant with price 9.00 and stock 0 exists for buy tests
    And the Client purchase count is noted for buy tests
    When the Client buys 1 of that plant through the API
    Then the API returns 409 with only the message "This plant is out of stock"
    And the stock is still 0 and no purchase was added

  @BUY-API-06
  Scenario: Guest cannot read buy-info without logging in
    Given a plant with price 9.00 and stock 10 exists for buy tests
    When a Guest requests the buy-info of that plant
    Then the API returns 401 with only the message "Authentication required"

  @BUY-API-07
  Scenario: Admin token cannot be used to buy a plant
    Given a plant with price 9.00 and stock 10 exists for buy tests
    And the Admin sales count is noted for buy tests
    When the Admin tries to buy 2 of that plant through the Client API
    Then the API returns 403 with only the message "You do not have permission to access this resource"
    And the plant still has quantity 10 and no sale was added

  @BUY-API-08
  Scenario: Client gets a malformed body error for cut-off JSON
    Given the Client is authenticated via the API
    And the Client purchase count is noted for buy tests
    When the Client sends the cut-off JSON '{"plantId":' to the purchase API
    Then the API returns 400 with only the message "Malformed request body"
    And no purchase was added
