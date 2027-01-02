@225014H @ui
Feature: Admin Plants and Client Registration UI (225014H)

  @bug @bug-16 @G28-005 @PL-UI-01
  Scenario: Admin Plants shows yellow Low badge at quantity 4 and no Low badge at quantity 5 (known bug G28-005)
    Given two plants exist with quantities 4 and 5 in two distinct sub-categories
    And the Admin is signed in to the Admin UI
    When the Admin searches for the stock-badge fixture pair on the Admin Plants page
    Then quantity 4 shows a yellow Low badge, quantity 5 shows no Low badge, and prices use two decimals

  @PL-UI-02
  Scenario: Admin finds only matching plants regardless of letter case on Admin Plants
    Given a fern plant and a cactus plant exist in a dedicated plant-list category
    And the Admin is signed in to the Admin UI
    When the Admin searches for "fErN" in the dedicated category on Admin Plants
    Then only the single matching fern plant appears in the Admin Plants table

  @PL-UI-03
  Scenario: Admin sees empty state message and zero rows when searching an unmatched plant name
    Given the Admin is signed in to the Admin UI
    When the Admin searches for an unmatched plant name "NoSuchAdminPlant99" on Admin Plants
    Then the Admin Plants table displays zero rows and empty message "No plants found"

  @PL-UI-04
  Scenario: Admin keeps an unused plant when cancelling the delete confirmation prompt
    Given the Admin is authenticated via the API
    And an unused plant fixture exists for plant-list tests
    And the Admin is signed in to the Admin UI
    When the Admin opens delete confirmation for the target plant and cancels it
    Then the delete prompt matches SRS text, no alert appears, and the plant remains after reload

  @PL-UI-05
  Scenario: Admin removes an unused plant from Admin Plants and public catalog upon confirming delete
    Given the Admin is authenticated via the API
    And an unused plant fixture exists for plant-list tests
    And the Admin is signed in to the Admin UI
    When the Admin confirms deletion of the target plant on Admin Plants
    Then the Admin Plants alert equals "Plant deleted successfully" and the plant is gone from Admin and public API

  @PL-UI-06
  Scenario: Admin sorts the plant list by Price ascending on first click and descending on second click
    Given two plants with different prices exist in a dedicated plant-list category
    And the Admin is signed in to the Admin UI
    When the Admin filters the dedicated category and toggles Price sort twice on Admin Plants
    Then Price sort orders cheap-first on first click and expensive-first on second click

  @REG-UI-01
  Scenario: Guest registers successfully with outer-space padded Full Name, Email, and Username
    Given a Guest opens the Client Registration page
    When the Guest submits outer-space padded Full Name, Email, and Username
    Then the Guest is redirected to Client login with exact message "Registration successful. Please log in." and remains logged out

  @REG-UI-02
  Scenario: Guest registers successfully with maximum-length valid values in all five fields
    Given a Guest opens the Client Registration page
    When the Guest submits maximum-length valid values in all five fields
    Then the Guest is redirected to Client login with exact message "Registration successful. Please log in." and remains logged out

  @REG-UI-03
  Scenario: Guest sees all five visible red required-field validation errors on empty submission
    Given a Guest opens the Client Registration page
    When the Guest submits an empty registration form
    Then the Registration form stays open and displays these visible red field errors:
      | field           | message                      |
      | fullName        | Full name is required        |
      | email           | Email is required            |
      | username        | Username is required         |
      | password        | Password is required         |
      | confirmPassword | Please confirm your password |

  Scenario Outline: Guest sees visible red field validation error and no account is created (<tcId>)
    Given a Guest opens the Client Registration page
    When the Guest submits a UI registration with field "<field>" set to "<invalidValue>"
    Then the Registration form stays open and shows visible red error "<expectedError>" on field "<field>"
    And a follow-up Admin users search confirms the attempted username was not created

    @REG-UI-04
    Examples:
      | tcId      | field    | invalidValue                                        | expectedError                                 |
      | REG-UI-04 | fullName | AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA | Full name must be between 2 and 50 characters |

    @REG-UI-05
    Examples:
      | tcId      | field | invalidValue   | expectedError                      |
      | REG-UI-05 | email | rani@example.c | Please enter a valid email address |

    @REG-UI-06
    Examples:
      | tcId      | field    | invalidValue | expectedError                                              |
      | REG-UI-06 | username | rani-ui      | Username can only contain letters, numbers and underscores |

    @REG-UI-07
    Examples:
      | tcId      | field    | invalidValue | expectedError                                                                           |
      | REG-UI-07 | password | ranipass2    | Password must contain at least one uppercase letter, one lowercase letter and one number |

    @REG-UI-08
    Examples:
      | tcId      | field           | invalidValue   | expectedError          |
      | REG-UI-08 | confirmPassword | mismatch_space | Passwords do not match |

  @REG-UI-09
  Scenario: Logged-in Client opening Registration is redirected to the Plant Catalog
    Given the Client is signed in to the Client UI
    When the signed-in Client navigates to the Registration page
    Then the Client is redirected to the Plant Catalog without seeing the Registration form

  @bug @G28-012 @DX-ADM-03
  Scenario: Filtered Admin Plants page 2 displays and allows deleting the 11th plant record (known bug G28-012)
    Given the Admin is authenticated via the API
    And 11 plants with a shared search prefix exist in one sub-category plus 1 outside
    And the Admin is signed in to the Admin UI
    When the Admin filters Admin Plants for the 11-plant prefix and opens page 2
    Then page 2 shows the 11th plant with summary "Showing 11 of 11 plants" and deleting it leaves 10 survivors on page 1
