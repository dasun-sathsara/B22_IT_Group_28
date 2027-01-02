@225068B @ui
Feature: Admin Categories and Client Plant Details UI (225068B)

  @CAT-UI-01
  Scenario: Admin sees a red required-field error for a space-only category name
    Given the Admin is signed in to the Admin UI
    When the Admin submits the Add Category form with only spaces as the name
    Then the Add Category form stays open with the red Category Name error "Category name is required"

  @CAT-UI-02
  Scenario: Admin saves a category name without its leading and trailing spaces
    Given the Admin is signed in to the Admin UI
    When the Admin adds an unused main category name padded with outer spaces
    Then the category list confirms "Category created successfully"
    And the category list shows the new main category without outer spaces

  @CAT-UI-03
  Scenario: Admin adds a sub-category whose name already exists under a different main category
    Given a main category exists with sub-category "Herbs"
    And another main category exists
    And the Admin is signed in to the Admin UI
    When the Admin adds the sub-category "Herbs" under the other main category
    Then the category list confirms "Category created successfully"
    And the category list shows one "Herbs" under each of the two main categories

  @CAT-UI-04
  Scenario: Admin is offered only other main categories as parents when editing a main category
    Given a main category exists with sub-category "Herbs"
    And another main category exists
    And the Admin is signed in to the Admin UI
    When the Admin opens the Edit Category form of the first main category
    Then the Parent Category dropdown offers the other main category but not the edited one or any sub-category

  @CAT-UI-05
  Scenario: Admin cannot move a main category that has sub-categories under another category
    Given a main category exists with sub-category "Roses"
    And another main category exists
    And the Admin is signed in to the Admin UI
    When the Admin moves the first main category under the other main category
    Then the Edit Category form stays open with the red Parent Category error "A category with sub-categories cannot be moved under another category"
    And that main category keeps its original name and has no parent

  @CAT-UI-06
  Scenario: Admin cannot turn a sub-category that contains plants into a main category
    Given a plant "Fern Leaf" exists in sub-category "FernUI"
    And the Admin is signed in to the Admin UI
    When the Admin clears the Parent Category of that sub-category
    Then the Edit Category form stays open with the red Parent Category error "A category with plants must stay a sub-category"
    And that sub-category keeps its original parent

  @CAT-UI-07
  Scenario: Admin keeps an unused category when cancelling its deletion
    Given a main category exists without sub-categories
    And the Admin is signed in to the Admin UI
    When the Admin asks to delete that category and cancels
    Then the prompt had named the category, no alert appears, and the category is still listed

  @CAT-UI-08
  Scenario: Admin deletes an unused category after confirming
    Given a main category exists without sub-categories
    And the Admin is signed in to the Admin UI
    When the Admin asks to delete that category and confirms
    Then the category list confirms "Category deleted successfully"
    And that category is no longer listed after a reload

  @CAT-UI-09
  Scenario: Renaming a sub-category updates the category path on Plant Details
    Given a plant "Cross Fern" exists in sub-category "Leaves"
    And the Admin is signed in to the Admin UI
    When the Admin renames that sub-category to "Ferns"
    Then the category list confirms "Category updated successfully" and shows "Ferns" under its main category
    When a Guest opens the Plant Details page of that plant
    Then Plant Details shows the category path from the main category to "Ferns"

  @CAT-UI-10
  Scenario: Admin sees a not-found message when editing a category that does not exist
    Given the Admin is signed in to the Admin UI
    When the Admin opens the Edit Category form of missing category ID 999999998
    Then the Edit Category page shows "Category not found"

  @PDET-UI-01
  Scenario: Guest sees the category path and price on Plant Details
    Given a plant "White Lily" priced at 14.50 exists in sub-category "Flowers"
    When a Guest opens the Plant Details page of that plant
    Then Plant Details shows the plant name and price "14.50"
    And Plant Details shows the category path from the main category to "Flowers"

  Scenario Outline: Client sees the "<label>" badge and Buy <buyState> for quantity <quantity> (<tcId>)
    Given a plant priced at 12.50 with <quantity> in stock exists for plant details
    And the Client is signed in to the Client UI
    When the signed-in Client opens the Plant Details page of that plant
    Then Plant Details shows the "<label>" stock badge in <color> with Buy <buyState>
    And Plant Details reveals no other stock quantity

    @PDET-UI-02
    Examples:
      | tcId       | quantity | color  | label       | buyState |
      | PDET-UI-02 | 3        | orange | Only 3 left | enabled  |

    @PDET-UI-05
    Examples:
      | tcId       | quantity | color | label        | buyState |
      | PDET-UI-05 | 0        | red   | Out of Stock | disabled |

  @PDET-UI-03
  Scenario: Guest returns to the Plant Catalog from Plant Details
    Given a plant "Back Fern" exists in sub-category "Ferns"
    When a Guest opens the Plant Details page of that plant
    And the Guest selects Back to Catalog
    Then the Plant Catalog opens at "/client/plants"

  @PDET-UI-04
  Scenario: Guest sees a not-found message for a plant that does not exist
    When a Guest opens the Plant Details page of missing plant ID 999999997
    Then the Plant Details page shows "Plant not found"

  @bug @bug-16 @G28-008 @GAP-UI-04 @DX-ADM-02
  Scenario: Reset on Admin Categories clears the search box, filter, sort, and page (known bug G28-008)
    Given 11 sub-categories with a shared name prefix exist under one main category
    And the Admin is signed in to the Admin UI
    And the Admin has page 2 of those sub-categories open, sorted by Name descending
    And the list keeps its page, search, filter, and sort after a refresh and browser Back
    When the Admin resets the category list
    Then the search box, filter, and sort are cleared and page 1 of all categories is shown
