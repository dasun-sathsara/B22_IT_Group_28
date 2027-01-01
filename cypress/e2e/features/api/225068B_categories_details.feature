@225068B @api
Feature: Admin Categories and public Plant Details APIs (225068B)

  Scenario Outline: Admin creates a main category with a <length>-character name (<tcId>)
    Given the Admin is authenticated via the API
    When the Admin creates a main category through the API with an unused <length>-character name
    Then the category API confirms creation of a main category with that name
    And reading the new category by its ID returns the same saved record

    @CAT-API-01
    Examples:
      | tcId       | length |
      | CAT-API-01 | 3      |

    @CAT-API-02
    Examples:
      | tcId       | length |
      | CAT-API-02 | 10     |

  Scenario Outline: Admin cannot create a category named "<name>" outside the 3 to 10 character limit (<tcId>)
    Given the Admin is authenticated via the API
    When the Admin creates a main category through the API named "<name>"
    Then the category API rejects "name" with status 400 and "Category name must be between 3 and 10 characters"
    And no main category named "<name>" exists

    @CAT-API-03
    Examples:
      | tcId       | name |
      | CAT-API-03 | AB   |

    @CAT-API-04
    Examples:
      | tcId       | name        |
      | CAT-API-04 | ABCDEFGHIJK |

  @CAT-API-05
  Scenario: Admin cannot create a duplicate sub-category that differs only in letter case and outer spaces
    Given the Admin is authenticated via the API
    And a main category exists with sub-category "Cactus"
    When the Admin creates a category through the API named " cAcTuS " under the same main category
    Then the category API rejects "name" with status 409 and "Category name already exists"
    And the main category still has only the sub-category "Cactus"

  @CAT-API-06
  Scenario: Admin cannot make a category its own parent
    Given the Admin is authenticated via the API
    And a main category exists without sub-categories
    When the Admin updates that main category through the API to be its own parent
    Then the category API rejects "parentId" with status 400 and "A category cannot be its own parent"
    And that main category keeps its original name and has no parent

  @CAT-API-07
  Scenario: Admin cannot delete a main category that has 1 sub-category
    Given the Admin is authenticated via the API
    And a main category exists with sub-category "Child"
    When the Admin deletes that main category through the API
    Then the category API refuses with status 409 and "Category cannot be deleted because it has 1 sub-category."
    And that main category keeps its original name and has no parent
    And the main category still has only the sub-category "Child"

  @CAT-API-08
  Scenario: Admin sorts categories by parent and gets main categories first, then sub-categories by parent name
    Given the Admin is authenticated via the API
    And main categories Zulu and Alpha exist in that order, each with one sub-category
    When the Admin lists those four categories sorted by parent ascending
    Then the categories are returned in the order Zulu, Alpha, Alpha's sub-category, Zulu's sub-category

  @CAT-API-09
  Scenario: Admin lists the other main categories without the excluded category or any sub-category
    Given the Admin is authenticated via the API
    And a main category exists with sub-category "Herbs"
    And another main category exists
    When the Admin lists main categories excluding the first main category
    Then the main category list contains the other main category but not the excluded one or any sub-category

  @CAT-API-10
  Scenario: Client cannot list Admin categories
    Given the Client is authenticated via the API
    When the Client requests the Admin category list
    Then the category API refuses with status 403 and "You do not have permission to access this resource"

  Scenario Outline: <caller> gets public details of a plant with <quantity> in stock (<tcId>)
    Given a plant priced at <price> with <quantity> in stock exists for plant details
    When a "<caller>" caller requests the public details of that plant
    Then the public plant details describe that plant with these stock values:
      | stockStatus   | stockLabel   | availableQuantity | canBuy   |
      | <stockStatus> | <stockLabel> | <available>       | <canBuy> |

    @PDET-API-01
    Examples:
      | tcId        | caller | price | quantity | stockStatus | stockLabel | available | canBuy |
      | PDET-API-01 | Guest  | 18.50 | 9        | IN_STOCK    | In Stock   | null      | true   |

    @PDET-API-03
    Examples:
      | tcId        | caller | price | quantity | stockStatus | stockLabel  | available | canBuy |
      | PDET-API-03 | Client | 12.50 | 1        | LOW_STOCK   | Only 1 left | 1         | true   |

    @PDET-API-04
    Examples:
      | tcId        | caller | price | quantity | stockStatus  | stockLabel   | available | canBuy |
      | PDET-API-04 | Guest  | 12.50 | 0        | OUT_OF_STOCK | Out of Stock | null      | false  |

    @PDET-API-05
    Examples:
      | tcId        | caller | price | quantity | stockStatus | stockLabel  | available | canBuy |
      | PDET-API-05 | Admin  | 12.50 | 4        | LOW_STOCK   | Only 4 left | 4         | true   |

  @PDET-API-02
  Scenario: Client gets a clean 404 for a plant that does not exist
    When a "Client" caller requests the public details of plant ID 999999999
    Then the public plant details API refuses with status 404 and "Plant not found"
