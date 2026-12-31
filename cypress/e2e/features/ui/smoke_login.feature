@smoke @ui
Feature: Admin and Client login smoke checks

  Scenario: Admin login rejects empty credentials on the client side
    Given the Admin opens the Admin login page
    When the Admin submits the login form without entering credentials
    Then the Admin login form shows validation errors "Username is required" and "Password is required"

  Scenario: Admin signs in with valid credentials and lands on the dashboard
    Given the Admin opens the Admin login page
    When the Admin signs in with valid credentials
    Then the Admin reaches the Admin dashboard

  Scenario: Client signs in with valid credentials and lands on the Plant Catalog
    Given the Client opens the Client login page
    When the Client signs in with valid credentials
    Then the Client reaches the Plant Catalog
