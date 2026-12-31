@225014H @ui
Feature: Admin Plants and Client Registration UI (225014H)

  @bug @G28-005 @PL-UI-01
  Scenario: Admin Plants shows Low badge at quantity 4 and no Low badge at quantity 5 (known bug G28-005)
    Given two plants exist with quantities 4 and 5 in a dedicated category
    And the Admin is signed in to the Admin UI
    When the Admin views the dedicated category on the Admin Plants page
    Then quantity 4 shows a Low badge, quantity 5 shows no Low badge, and prices use two decimals

  @PL-UI-02
  Scenario: Admin finds matching plants regardless of letter case on Admin Plants
    Given a fern plant and a cactus plant exist in a dedicated category
    And the Admin is signed in to the Admin UI
    When the Admin searches for "fErN" in the dedicated category on Admin Plants
    Then only the matching fern plant appears in the Admin Plants table

  @PL-UI-03
  Scenario: Admin sees empty state message when searching with an unmatched plant name
    Given the Admin is signed in to the Admin UI
    When the Admin searches for an unmatched plant name "NoSuchAdminPlant99" on Admin Plants
    Then the Admin Plants table displays the empty message "No plants found"

  @PL-UI-04
  Scenario: Admin keeps an unused plant when cancelling the delete confirmation prompt
    Given the Admin is authenticated via the API
    And an unused plant fixture exists with no sales records
    And the Admin is signed in to the Admin UI
    When the Admin initiates delete for the target plant and cancels the confirmation
    Then no success alert appears and the target plant remains after reload

  @PL-UI-05
  Scenario: Admin removes an unused plant from Admin Plants and Client Catalog upon confirming delete
    Given the Admin is authenticated via the API
    And an unused plant fixture exists with no sales records
    And the Admin is signed in to the Admin UI
    When the Admin deletes the target plant via the UI and confirms the dialog
    Then the Admin Plants alert shows "Plant deleted successfully" and the plant disappears from Admin and Client catalog

  @PL-UI-06
  Scenario: Admin sorts the plant list by Price descending
    Given two plants with different prices exist in a dedicated category
    And the Admin is signed in to the Admin UI
    When the Admin filters the dedicated category and sorts Admin Plants by Price descending
    Then the Price header indicates descending order and the higher-priced plant appears first

  @REG-UI-01
  Scenario: Guest registers successfully with outer-space padded Full Name, Email, and Username
    Given a Guest opens the Client Registration page
    When the Guest submits outer-space padded Full Name, Email, and Username
    Then the Guest is redirected to Client login with message "Registration successful. Please log in." and remains logged out

  @REG-UI-02
  Scenario: Guest registers successfully with maximum-length valid values in all five fields
    Given a Guest opens the Client Registration page
    When the Guest submits maximum-length valid values in all five fields
    Then the Guest is redirected to Client login with message "Registration successful. Please log in." and remains logged out

  @REG-UI-03
  Scenario: Guest sees all five required-field validation errors on empty submission
    Given a Guest opens the Client Registration page
    When the Guest submits an empty registration form
    Then the Guest stays on the Registration page and sees all five required-field errors

  @REG-UI-04 @REG-UI-05 @REG-UI-06 @REG-UI-07 @REG-UI-08
  Scenario Outline: Guest sees field validation error and no account is created (<tcId>)
    Given a Guest opens the Client Registration page
    When the Guest submits an invalid UI registration form for case "<caseKey>"
    Then the Registration form stays open and shows error "<expectedError>" on field "<field>"
    And a follow-up Admin users search confirms the attempted username was not created

    Examples:
      | tcId       | caseKey                  | field           | expectedError                                                                           |
      | REG-UI-04  | overlong_full_name       | fullName        | Full name must be between 2 and 50 characters                                           |
      | REG-UI-05  | single_letter_tld        | email           | Please enter a valid email address                                                      |
      | REG-UI-06  | hyphen_username          | username        | Username can only contain letters, numbers and underscores                              |
      | REG-UI-07  | no_uppercase_password    | password        | Password must contain at least one uppercase letter, one lowercase letter and one number |
      | REG-UI-08  | spaced_password_mismatch | confirmPassword | Passwords do not match                                                                  |

  @REG-UI-09
  Scenario: Logged-in Client opening Registration is redirected to the Plant Catalog
    Given the Client is signed in to the Client UI
    When the signed-in Client navigates to the Registration page
    Then the Client is redirected to the Plant Catalog without seeing the Registration form

  @bug @G28-012 @DX-ADM-03
  Scenario: Filtered Admin Plants page 2 displays the 11th plant record (known bug G28-012)
    Given the Admin is authenticated via the API
    And 11 plants with a shared search prefix exist in one sub-category plus 1 outside
    And the Admin is signed in to the Admin UI
    When the Admin filters Admin Plants for the 11-plant prefix and opens page 2
    Then page 2 on Admin Plants shows the 11th plant and summary "Showing 11 of 11 plants"
