@225004D @ui
Feature: Admin Dashboard and Client Plant Catalog UI (225004D)

  @DASH-UI-01
  Scenario: Admin Dashboard shows all four summary cards matching the API and highlights Dashboard
    Given the Admin reads the current dashboard summary via the API
    And the Admin is signed in to the Admin UI
    When the Admin opens the Admin Dashboard page
    Then the Admin Dashboard displays all four summary cards matching the API with only Dashboard active

  @DASH-UI-02
  Scenario: Admin Dashboard category totals match the added categories and Admin Categories list
    Given three new main categories and five new sub-categories are added for dashboard testing
    And the Admin is signed in to the Admin UI
    When the Admin opens the Admin Dashboard page
    Then the Admin Dashboard category counts match the newly added categories and Admin Categories totals

  @DASH-UI-03
  Scenario: Admin Dashboard counts zero-stock plants as low stock for quantities 0, 3, 4, and 5
    Given four plants with quantities 0, 3, 4, and 5 are added for dashboard testing
    And the Admin is signed in to the Admin UI
    When the Admin opens the Admin Dashboard page
    Then the Admin Dashboard shows plant total increased by 4 and low stock increased by 3

  @DASH-UI-04
  Scenario: Admin Dashboard shows combined Admin and Client revenue to two decimal places
    Given an Admin sale of 31.25 and a Client purchase of 12.50 are recorded for dashboard testing
    And the Admin is signed in to the Admin UI
    When the Admin opens the Admin Dashboard page
    Then the Admin Dashboard shows sales count increased by 2 and revenue increased by 43.75 with two decimals

  @DASH-UI-05
  Scenario: Admin Dashboard counts only Client accounts under Client Users
    Given four Active Clients and two Inactive Clients are added for dashboard testing
    And the Admin is signed in to the Admin UI
    When the Admin opens the Admin Dashboard page
    Then the Admin Dashboard shows Client Users increased by 6 total, 4 Active, and 2 Inactive excluding Admin

  @DASH-UI-06
  Scenario: Active navigation highlight moves from Dashboard to Plants
    Given the Admin is signed in to the Admin UI
    And the Admin opens the Admin Dashboard page
    When the Admin selects Plants from the Admin navigation menu
    Then the Plants page opens with Plants active in the menu and Dashboard inactive

  @bug @bug-16 @G28-011 @GAP-UI-27
  Scenario: Admin Dashboard shows loading placeholders while loading and all four card links open their pages (known bug G28-011)
    Given the Admin is signed in to the Admin UI
    When the Admin opens the Admin Dashboard while the summary request is delayed
    And the Admin follows all four dashboard card links
    Then the Admin Dashboard showed 9 loading placeholders before data loaded
    And each dashboard card link opened its target page:
      | section    | expectedPage     |
      | categories | Admin Categories |
      | plants     | Admin Plants     |
      | sales      | Admin Sales      |
      | users      | Admin Users      |

  @PCAT-UI-01
  Scenario: Guest sees 12 plants on page 1 and the 13th plant on page 2
    Given 13 test plants exist for UI catalog pagination
    When a Guest filters the catalog to the 13 test plants and checks pages 1 and 2
    Then page 1 of the Client Plant Catalog displays 12 plants and page 2 displays only the 13th plant

  @PCAT-UI-02
  Scenario: Client search on Plant Catalog is case-insensitive
    Given Blue Orchid and Desert Rose exist in a UI catalog category
    And the Client is signed in to the Client UI
    When the Client searches that UI catalog category with uppercase text "ORCH"
    Then only Blue Orchid appears in the Client Plant Catalog and Desert Rose is excluded

  @PCAT-UI-03
  Scenario: Guest sees sub-categories grouped under their main categories in the category filter
    Given a main category with two sub-categories and an empty main category exist
    When a Guest opens the Client Plant Catalog page
    Then the catalog category filter lists both main categories and groups the two sub-categories under the first

  @PCAT-UI-04
  Scenario: Client sees only plants from the selected sub-category
    Given Basil UI in one sub-category and Boston UI in another sub-category exist
    And the Client is signed in to the Client UI
    When the Client filters the Client Plant Catalog by the Basil sub-category
    Then only Basil UI appears in the Client Plant Catalog and Boston UI is excluded

  @PCAT-UI-05
  Scenario: Guest sees No plants found when no plant matches the search text
    When a Guest searches the Client Plant Catalog for "NoSuchUiPlant88"
    Then the Client Plant Catalog displays zero cards and empty message "No plants found"

  @bug @bug-16 @G28-006 @PCAT-UI-06
  Scenario: Guest sees a red Out of Stock badge and disabled Buy button for a zero-stock plant (known bug G28-006)
    Given a zero-stock plant priced at 12.5 exists in the Client Plant Catalog
    When the user searches for the test plant in the Client Plant Catalog
    Then the catalog card shows price "12.50", a red "Out of Stock" badge, and a disabled Buy button

  @PCAT-UI-07
  Scenario: Client sees an orange Only 4 left badge and enabled Buy button for quantity 4
    Given a low-stock plant with quantity 4 exists in the Client Plant Catalog
    And the Client is signed in to the Client UI
    When the user searches for the test plant in the Client Plant Catalog
    Then the catalog card shows an orange "Only 4 left" badge and an enabled Buy button

  @PCAT-UI-08
  Scenario: Guest sees a green In Stock badge without exact quantity for quantity 5
    Given an in-stock plant with quantity 5 exists in the Client Plant Catalog
    When the user searches for the test plant in the Client Plant Catalog
    Then the catalog card shows a green "In Stock" badge, does not show quantity 5, and has an enabled Buy button

  @PCAT-UI-09
  Scenario: Client opens Plant Details by clicking a plant name in the catalog
    Given a Link Orchid plant exists in the Client Plant Catalog
    And the Client is signed in to the Client UI
    When the Client opens Link Orchid from the Client Plant Catalog
    Then the browser navigates to the Link Orchid details page
