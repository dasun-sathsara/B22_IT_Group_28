@225029H @ui
Feature: Admin User Management, Navigation, and Access Guard UI (225029H)

  @USR-UI-01
  Scenario: Admin Users shows all Client columns, status badges, and matching actions without Admins
    Given an active and an inactive Client fixture exist for Admin Users badges
    And the Admin is signed in to the Admin UI
    When the Admin opens Admin Users and searches for the badge fixture tag
    Then the table lists the expected columns without Admins and renders matching badges and actions:
      | column          |
      | Username        |
      | Full Name       |
      | Email           |
      | Registered Date |
      | Status          |
      | Action          |

  @USR-UI-02
  Scenario: Admin finds matching Clients regardless of letter case when searching by partial email
    Given two Client fixtures exist with distinct email domains for case-insensitive search
    And the Admin is signed in to the Admin UI
    When the Admin searches Admin Users using the uppercase partial email domain
    Then only the matching Client appears and the non-matching Client is absent

  @bug @bug-16 @G28-007 @USR-UI-03 @DX-ADM-04
  Scenario: Admin keeps a Client Active when cancelling the deactivation confirmation prompt (known bug G28-007)
    Given an active Client fixture exists for user management tests
    And the Admin is signed in to the Admin UI
    When the Admin opens deactivate confirmation for the target Client and clicks Cancel
    Then the confirmation message matches SRS text and the Client stays Active after reload and API check

  @USR-UI-04
  Scenario: Admin deactivates a Client on confirmation and retains Admin Sales history
    Given an active Client fixture with a token and prior purchase exists
    And the Admin is signed in to the Admin UI
    When the Admin confirms deactivation of that Client on Admin Users
    Then the alert confirms deactivation, the row shows Inactive with Activate, and Admin Sales retains the purchase

  @USR-UI-05
  Scenario: Admin activates an inactive Client without confirmation and retains Admin Sales history
    Given an inactive Client fixture with a prior purchase exists
    And the Admin is signed in to the Admin UI
    When the Admin clicks Activate for that Client on Admin Users
    Then no dialog appears, the alert confirms activation, and Admin Sales retains the purchase

  @USR-UI-06
  Scenario: Admin sees no Edit details, Reset Password, or Delete controls on a Client row
    Given an active Client fixture exists for user management tests
    And the Admin is signed in to the Admin UI
    When the Admin searches for the target Client on Admin Users
    Then the Client row omits Edit details, Reset Password, and Delete controls

  @USR-UI-07
  Scenario: Admin sees only inactive Clients when filtering Admin Users by Inactive status
    Given an active and an inactive Client fixture exist for Admin Users badges
    And the Admin is signed in to the Admin UI
    When the Admin filters Admin Users by the Inactive status
    Then the inactive Client is shown with a grey Inactive badge and the active Client is excluded

  @USR-UI-08
  Scenario: Admin sorts Admin Users alphabetically by Username ascending without Admins
    Given two active Clients and one inactive Client exist for sorting tests
    And the Admin is signed in to the Admin UI
    When the Admin searches the sort fixture tag and clicks the Username sort header once
    Then Username shows ascending order with the earlier username first and Admin excluded

  @USR-UI-09
  Scenario: Admin sees empty state message when searching Admin Users with an unmatched query
    Given the Admin is signed in to the Admin UI
    When the Admin searches Admin Users for "missing_user_ui"
    Then Admin Users displays zero rows and empty message "No users found"

  @USR-UI-10
  Scenario: Admin paginates 11 Clients showing 10 newest on page 1 and oldest on page 2
    Given 11 Client fixtures with a shared prefix exist for pagination
    And the Admin is signed in to the Admin UI
    When the Admin searches the pagination prefix on Admin Users and opens page 2
    Then page 1 showed the 10 newest Clients and page 2 shows only the oldest Client

  @NAV-UI-01
  Scenario: Guest opening Client root is redirected to the Plant Catalog
    When a Guest opens the Client root route
    Then the browser redirects to "/client/plants" and displays the Plant Catalog

  @NAV-UI-02
  Scenario: Guest sees Login and Register links without Client links on public Client pages
    Given an in-stock plant fixture exists for Client navigation checks
    When a Guest inspects the header on the Client catalog and plant details pages
    Then both pages show Login and Register links without My Purchases or Logout

  @NAV-UI-03
  Scenario: Signed-in Client sees username, My Purchases, and Logout without Guest links across Client pages
    Given an in-stock plant fixture exists for Client navigation checks
    And a registered Client signs in to the Client UI
    When that Client inspects the header on catalog, plant details, and My Purchases
    Then all three pages show the username, My Purchases, and Logout without Login or Register

  Scenario Outline: Unauthenticated Guest is redirected from protected routes (<tcId>)
    When a Guest directly opens protected route "<protectedRoute>"
    Then the Guest is redirected to "<loginRoute>" without seeing protected "<surface>" data

    @NAV-UI-04
    Examples:
      | tcId      | protectedRoute    | loginRoute   | surface |
      | NAV-UI-04 | /admin/categories | /admin/login | admin   |

    @NAV-UI-05
    Examples:
      | tcId      | protectedRoute    | loginRoute    | surface |
      | NAV-UI-05 | /client/purchases | /client/login | client  |

  @bug @bug-16 @G28-010 @GAP-UI-01
  Scenario: Admin responsive navigation displays exact branding and collapses cleanly across breakpoints (known bug G28-010)
    Given the Admin is signed in to the Admin UI
    When the Admin inspects the dashboard navigation across desktop, tablet, and phone widths
    Then the branding reads "QA Training App · Admin" with 5 menu items and responsive collapse rules
