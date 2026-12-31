@225025R @api
Feature: Plant Add/Edit and Buy Plant APIs (225025R)

  @PAE-API-01
  Scenario: Admin creates a plant at the maximum price 10000.00 with quantity 0
    Given the Admin is authenticated via the API
    And a sub-category fixture exists for plant form tests
    When the Admin creates a plant with price 10000.00 and quantity 0
    Then the plant API confirms status 201, success true and message "Plant created successfully"
    And the created plant is in the fixture sub-category with these values
      | price | quantity | lowStock |
      | 10000 | 0        | true     |
    And a follow-up Admin lookup returns the same values and JSON types

  Scenario Outline: Admin cannot create a plant with an invalid price (<tcId>)
    Given a sub-category fixture exists for plant form tests
    When the Admin creates a plant with price <price> and quantity 6
    Then the plant API rejects the request with status 400 and the single validation error "price" with message "<error>"
    And no plant with that name exists after the request

    @PAE-API-02
    Examples:
      | tcId       | price    | error                        |
      | PAE-API-02 | 10000.01 | Price cannot exceed 10000.00 |

    @bug @G28-003 @PAE-API-03
    Examples:
      | tcId       | price | error                        |
      | PAE-API-03 | 0     | Price must be greater than 0 |

    @PAE-API-04
    Examples:
      | tcId       | price  | error                                   |
      | PAE-API-04 | 12.501 | Price can have at most 2 decimal places |

  @PAE-API-05
  Scenario: Admin creates a plant from a string price "10.500" and string quantity "3" and gets numeric values back
    Given the Admin is authenticated via the API
    And a sub-category fixture exists for plant form tests
    When the Admin creates a plant with price text "10.500" and quantity text "3"
    Then the plant API confirms status 201, success true and message "Plant created successfully"
    And the created plant is in the fixture sub-category with these values
      | price | quantity | lowStock |
      | 10.5  | 3        | true     |
    And a follow-up Admin lookup returns numeric price 10.5 and integer quantity 3

  @PAE-API-06
  Scenario: Admin sending an empty name and quantity 2.5 only gets the whole-number quantity error
    Given a sub-category fixture exists for plant form tests
    And the plant count is noted for plant form tests
    When the Admin submits a plant with an empty name, price 12.5 and quantity 2.5
    Then the plant API rejects the request with status 400 and the single validation error "quantity" with message "Quantity must be a whole number"
    And the plant count is unchanged

  @PAE-API-07
  Scenario: Admin updates a plant price and Guests see the new price in plant details and the catalog
    Given a plant with price 19.00 and quantity 7 exists for plant form tests
    When the Admin updates that plant to price 28.75
    Then the plant API confirms status 200, success true and message "Plant updated successfully"
    And the updated plant keeps its id and shows these values
      | price | quantity | lowStock |
      | 28.75 | 7        | false    |
    And a Guest sees price 28.75 for that plant in the public details and the public catalog

  @PAE-API-08
  Scenario: Admin lists only sub-categories sorted by parent name and then name
    Given main category "Alpha" has sub-categories "Moss" and "Fern" and main category "Beta" has sub-category "Rose"
    When the Admin lists the sub-categories through the plant API
    Then the plant API confirms status 200, success true and message "Sub-categories retrieved successfully"
    And the new sub-categories appear sorted by parent name and then name with id, name, parentId and parentName
    And the whole list is ordered by parent name then name and holds no main category

  @BUY-API-01
  Scenario: Client reads the exact available stock from buy-info
    Given the Client is authenticated via the API
    And a plant with price 13.25 and stock 12 exists for buy tests
    When the Client requests the buy-info of that plant
    Then the API responds with status 200
    And the buy-info shows that plant with these values
      | unitPrice | availableStock | outOfStock |
      | 13.25     | 12             | false      |

  @bug @G28-002 @BUY-API-02
  Scenario: Client buys the full stock of 6 and the sale shows up in the Admin and Client apps
    Given the Client is authenticated via the API
    And a plant with price 11.50 and stock 6 exists for buy tests
    When the Client purchases 6 of that plant through the purchase API
    Then the purchase is confirmed with status 201 and these values
      | quantity | unitPrice | totalPrice |
      | 6        | 11.5      | 69         |
    And the stock of that plant is 0
    And the purchase appears in the Admin sales list for the Client and in the Client purchase list

  Scenario Outline: Client cannot purchase an invalid quantity (<tcId>)
    Given the Client is authenticated via the API
    And a plant with price 9.00 and stock 8 exists for buy tests
    And the Client purchase count is noted for buy tests
    When the Client purchases <quantity> of that plant through the purchase API
    Then the plant API rejects the request with status 400 and the single validation error "quantity" with message "<error>"
    And the stock of that plant is still 8 and the number of Client purchases is unchanged

    @BUY-API-03
    Examples:
      | tcId       | quantity | error                           |
      | BUY-API-03 | 0        | Quantity must be greater than 0 |

    @BUY-API-04
    Examples:
      | tcId       | quantity | error                           |
      | BUY-API-04 | 9        | Only 8 items available in stock |

  @BUY-API-05
  Scenario: Client gets a 409 conflict when buying a plant with stock 0
    Given the Client is authenticated via the API
    And a plant with price 9.00 and stock 0 exists for buy tests
    And the Client purchase count is noted for buy tests
    When the Client purchases 1 of that plant through the purchase API
    Then the plant API rejects the request with status 409 and the plain error "This plant is out of stock"
    And the stock of that plant is still 0 and the number of Client purchases is unchanged

  @BUY-API-06
  Scenario: Guest cannot read buy-info without an Authorization header
    Given a plant with price 9.00 and stock 10 exists for buy tests
    When a Guest requests the buy-info of that plant without an Authorization header
    Then the plant API rejects the request with status 401 and the plain error "Authentication required"

  @BUY-API-07
  Scenario: Admin token cannot be used to submit a Client purchase
    Given a plant with price 9.00 and stock 10 exists for buy tests
    And the Admin sales count is noted for buy tests
    When the Admin posts a purchase of 2 of that plant to the Client purchase endpoint
    Then the plant API rejects the request with status 403 and the plain error "You do not have permission to access this resource"
    And the Admin sees that plant still has quantity 10 and the number of Admin sales is unchanged

  @BUY-API-08
  Scenario: Client gets a malformed body error for truncated JSON on the purchase endpoint
    Given the Client is authenticated via the API
    And the Client purchase count is noted for buy tests
    When the Client posts the truncated JSON '{"plantId":' to the purchase endpoint
    Then the plant API rejects the request with status 400 and the plain error "Malformed request body"
    And the number of Client purchases is unchanged
