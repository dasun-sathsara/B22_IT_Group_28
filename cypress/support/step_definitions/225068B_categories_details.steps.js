import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";
import { categoryApi, plantDetailsApi } from "../../api/CategoryApi";
import { adminCategoriesPage, adminCategoryFormPage } from "../../pages/AdminCategoriesPage";
import { clientPlantDetailsPage } from "../../pages/ClientPlantDetailsPage";
import {
  pickUnusedMainCategoryName,
  seedMainCategory,
  seedMainWithSub,
  seedPagedSubCategories,
  seedParentSortCategories,
  seedPlantInSub,
  tokenForCaller,
} from "../categoriesDetailsFixtures";
import { context } from "../context";
import { ensureAdminToken } from "../plantFixtures";

function rgbOf(cssColor) {
  const [r, g, b] = (String(cssColor).match(/\d+(\.\d+)?/g) || []).map(Number);
  return { r, g, b };
}

function colorNameOf(cssColor) {
  const { r, g, b } = rgbOf(cssColor);
  if (r >= 180 && g < 100 && b < 100) return "red";
  if (r >= 200 && g >= 100 && g < 190 && b < 100) return "orange";
  return `other (${cssColor})`;
}

function expectRedFieldError(details, expectedText) {
  expect(details.text).to.eq(expectedText);
  expect(details.visible, "Error is visible below the field").to.eq(true);
  expect(details.isInvalid, "Field is marked invalid").to.eq(true);
  expect(colorNameOf(details.color), "Error color").to.eq("red");
}

function expectPlainError(res, status, message) {
  expect(res.status).to.eq(status);
  expect(res.body, "Only success and message are returned").to.deep.eq({ success: false, message });
}

function rememberResponse(request) {
  request.then((res) => {
    context.lastResponse = res;
  });
}

// Fixtures

Given("a main category exists without sub-categories", () => {
  seedMainCategory("Mai").then((main) => context.set("mainCategory", main));
});

Given("a main category exists with sub-category {string}", (subName) => {
  seedMainWithSub("Ind", subName).then(({ main, sub }) => {
    context.set("mainCategory", main);
    context.set("subCategory", sub);
  });
});

Given("another main category exists", () => {
  seedMainCategory("Out").then((main) => context.set("otherMainCategory", main));
});

Given("main categories Zulu and Alpha exist in that order, each with one sub-category", () => {
  seedParentSortCategories().then((fixture) => context.set("parentSortFixture", fixture));
});

Given("{int} sub-categories with a shared name prefix exist under one main category", (count) => {
  seedPagedSubCategories(count).then((fixture) => context.set("pagedCategories", fixture));
});

function rememberPlantFixture({ main, sub, plant }) {
  context.set("mainCategory", main);
  context.set("subCategory", sub);
  context.set("detailsPlant", plant);
}

Given("a plant {string} exists in sub-category {string}", (plantPrefix, subName) => {
  seedPlantInSub({ mainPrefix: "Ind", subName, plantPrefix }).then(rememberPlantFixture);
});

Given("a plant {string} priced at {float} exists in sub-category {string}", (plantPrefix, price, subName) => {
  seedPlantInSub({ mainPrefix: "Out", subName, plantPrefix, price }).then(rememberPlantFixture);
});

Given("a plant priced at {float} with {int} in stock exists for plant details", (price, quantity) => {
  seedPlantInSub({
    mainPrefix: "Ind",
    subName: "Succulents",
    plantPrefix: "Detail",
    price,
    quantity,
  }).then(rememberPlantFixture);
});

// Category API

When("the Admin creates a main category through the API with an unused {int}-character name", (length) => {
  pickUnusedMainCategoryName(length).then((name) => {
    context.set("requestedName", name);
    rememberResponse(categoryApi.createCategory(context.adminToken, { name }));
  });
});

When("the Admin creates a main category through the API named {string}", (name) => {
  rememberResponse(categoryApi.createCategory(context.adminToken, { name }));
});

When("the Admin creates a category through the API named {string} under the same main category", (name) => {
  const parentId = context.get("mainCategory").id;
  rememberResponse(categoryApi.createCategory(context.adminToken, { name, parentId }));
});

When("the Admin updates that main category through the API to be its own parent", () => {
  const { id } = context.get("mainCategory");
  rememberResponse(categoryApi.updateCategory(context.adminToken, id, { name: "SelfAPI", parentId: id }));
});

When("the Admin deletes that main category through the API", () => {
  rememberResponse(categoryApi.deleteCategory(context.adminToken, context.get("mainCategory").id));
});

When("the Admin lists those four categories sorted by parent ascending", () => {
  const { tag } = context.get("parentSortFixture");
  rememberResponse(
    categoryApi.listCategories(context.adminToken, { search: tag, sortBy: "parent", sortDir: "asc", size: 100 })
  );
});

When("the Admin lists main categories excluding the first main category", () => {
  const excludeId = context.get("mainCategory").id;
  rememberResponse(categoryApi.listMainCategories(context.adminToken, { excludeId }));
});

When("the Client requests the Admin category list", () => {
  rememberResponse(categoryApi.listCategories(context.clientToken, { page: 1 }));
});

Then("the category API confirms creation of a main category with that name", () => {
  const { status, headers, body } = context.lastResponse;
  expect(status).to.eq(201);
  expect(headers["content-type"]).to.include("application/json");
  expect(body.success).to.eq(true);
  expect(body.message).to.eq("Category created successfully");
  expect(body.data.id).to.be.a("number");
  expect(body.data).to.deep.eq({
    id: body.data.id,
    name: context.get("requestedName"),
    parentId: null,
    parentName: null,
  });
});

Then("reading the new category by its ID returns the same saved record", () => {
  const created = context.lastResponse.body.data;
  categoryApi.getCategory(context.adminToken, created.id).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data).to.deep.eq(created);
  });
});

Then("the category API rejects {string} with status {int} and {string}", (field, status, message) => {
  expect(context.lastResponse.status).to.eq(status);
  expect(context.lastResponse.body).to.deep.eq({
    success: false,
    message: "Validation failed",
    errors: { [field]: message },
  });
});

Then("the category API refuses with status {int} and {string}", (status, message) => {
  expectPlainError(context.lastResponse, status, message);
});

Then("no main category named {string} exists", (name) => {
  categoryApi.listMainCategories(context.adminToken).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.map((category) => category.name)).to.not.include(name);
  });
});

Then("the main category still has only the sub-category {string}", (subName) => {
  const main = context.get("mainCategory");
  categoryApi.listCategories(context.adminToken, { parentId: main.id }).then((res) => {
    expect(res.status).to.eq(200);
    expect(res.body.data.content).to.deep.eq([
      { id: context.get("subCategory").id, name: subName, parentId: main.id, parentName: main.name },
    ]);
  });
});

Then("that main category keeps its original name and has no parent", () => {
  const main = context.get("mainCategory");
  ensureAdminToken().then((token) => {
    categoryApi.getCategory(token, main.id).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.data).to.deep.eq({ id: main.id, name: main.name, parentId: null, parentName: null });
    });
  });
});

Then(
  "the categories are returned in the order Zulu, Alpha, Alpha's sub-category, Zulu's sub-category",
  () => {
    const { zulu, alpha, zuluSub, alphaSub } = context.get("parentSortFixture");
    const { status, body } = context.lastResponse;
    expect(zulu.id, "Zulu was created before Alpha").to.be.lessThan(alpha.id);
    expect(status).to.eq(200);
    expect(body.message).to.eq("Categories retrieved successfully");
    expect(body.data).to.deep.eq({
      content: [zulu, alpha, alphaSub, zuluSub],
      page: 1,
      size: 100,
      totalElements: 4,
      totalPages: 1,
      first: true,
      last: true,
    });
  }
);

Then(
  "the main category list contains the other main category but not the excluded one or any sub-category",
  () => {
    const { status, body } = context.lastResponse;
    const ids = body.data.map((category) => category.id);
    expect(status).to.eq(200);
    expect(body.success).to.eq(true);
    expect(body.message).to.eq("Main categories retrieved successfully");
    expect(body.data).to.deep.include(context.get("otherMainCategory"));
    expect(ids).to.not.include(context.get("mainCategory").id);
    expect(ids).to.not.include(context.get("subCategory").id);
    expect(body.data.filter((category) => category.parentId !== null)).to.deep.eq([]);
  }
);

// Plant Details API

When("a {string} caller requests the public details of that plant", (caller) => {
  tokenForCaller(caller).then((token) => {
    rememberResponse(plantDetailsApi.getPublicPlant(context.get("detailsPlant").id, token));
  });
});

When("a {string} caller requests the public details of plant ID {int}", (caller, plantId) => {
  tokenForCaller(caller).then((token) => {
    rememberResponse(plantDetailsApi.getPublicPlant(plantId, token));
  });
});

Then("the public plant details describe that plant with these stock values:", (table) => {
  const [expected] = table.hashes();
  const main = context.get("mainCategory");
  const sub = context.get("subCategory");
  const plant = context.get("detailsPlant");
  const { status, headers, body } = context.lastResponse;

  expect(status).to.eq(200);
  expect(headers["content-type"]).to.include("application/json");
  expect(body).to.deep.eq({
    success: true,
    message: "Plant retrieved successfully",
    data: {
      id: plant.id,
      name: plant.name,
      categoryId: sub.id,
      categoryName: sub.name,
      parentCategoryName: main.name,
      categoryPath: `${main.name} > ${sub.name}`,
      price: plant.price,
      stockStatus: expected.stockStatus,
      stockLabel: expected.stockLabel,
      availableQuantity: expected.availableQuantity === "null" ? null : Number(expected.availableQuantity),
      canBuy: expected.canBuy === "true",
    },
  });
});

Then("the public plant details API refuses with status {int} and {string}", (status, message) => {
  expectPlainError(context.lastResponse, status, message);
});

// Admin Categories UI

When("the Admin submits the Add Category form with only spaces as the name", () => {
  adminCategoryFormPage.openAdd();
  adminCategoryFormPage.enterName("   ");
  adminCategoryFormPage.save();
});

When("the Admin adds an unused main category name padded with outer spaces", () => {
  pickUnusedMainCategoryName(8).then((name) => {
    context.set("requestedName", name);
    adminCategoryFormPage.openAdd();
    adminCategoryFormPage.enterName(`  ${name}  `);
    adminCategoryFormPage.saveAndReturnToList();
  });
});

When("the Admin adds the sub-category {string} under the other main category", (name) => {
  adminCategoryFormPage.openAdd();
  adminCategoryFormPage.enterName(name);
  adminCategoryFormPage.chooseParent(context.get("otherMainCategory").id);
  adminCategoryFormPage.saveAndReturnToList();
});

When("the Admin opens the Edit Category form of the first main category", () => {
  adminCategoryFormPage.openEdit(context.get("mainCategory").id);
});

When("the Admin moves the first main category under the other main category", () => {
  const main = context.get("mainCategory");
  context.set("editedCategoryId", main.id);
  adminCategoryFormPage.openEdit(main.id);
  adminCategoryFormPage.chooseParent(context.get("otherMainCategory").id);
  adminCategoryFormPage.save();
});

When("the Admin clears the Parent Category of that sub-category", () => {
  const sub = context.get("subCategory");
  context.set("editedCategoryId", sub.id);
  adminCategoryFormPage.openEdit(sub.id);
  adminCategoryFormPage.clearParent();
  adminCategoryFormPage.save();
});

When("the Admin renames that sub-category to {string}", (newName) => {
  adminCategoryFormPage.openEdit(context.get("subCategory").id);
  adminCategoryFormPage.enterName(newName);
  adminCategoryFormPage.saveAndReturnToList();
});

When("the Admin opens the Edit Category form of missing category ID {int}", (categoryId) => {
  adminCategoryFormPage.openEditForMissingCategory(categoryId);
});

When("the Admin asks to delete that category and cancels", () => {
  const category = context.get("mainCategory");
  adminCategoriesPage.open();
  adminCategoriesPage.searchFor(category.name);
  adminCategoriesPage.openDeleteDialogFor(category.id);
  adminCategoriesPage.getDeleteDialogMessage().then((message) => context.set("deletePrompt", message));
  adminCategoriesPage.cancelDelete();
});

When("the Admin asks to delete that category and confirms", () => {
  const category = context.get("mainCategory");
  adminCategoriesPage.open();
  adminCategoriesPage.searchFor(category.name);
  adminCategoriesPage.openDeleteDialogFor(category.id);
  adminCategoriesPage.confirmDelete();
});

Then("the Add Category form stays open with the red Category Name error {string}", (message) => {
  adminCategoryFormPage.getNameErrorDetails().then((details) => expectRedFieldError(details, message));
  adminCategoryFormPage.getCurrentPath().then((path) => expect(path).to.eq("/admin/categories/add"));
});

Then("the Edit Category form stays open with the red Parent Category error {string}", (message) => {
  adminCategoryFormPage.getParentErrorDetails().then((details) => expectRedFieldError(details, message));
  adminCategoryFormPage.getCurrentPath().then((path) => {
    expect(path).to.eq(`/admin/categories/edit/${context.get("editedCategoryId")}`);
  });
});

Then("that sub-category keeps its original parent", () => {
  const sub = context.get("subCategory");
  ensureAdminToken().then((token) => {
    categoryApi.getCategory(token, sub.id).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body.data).to.deep.eq(sub);
    });
  });
});

Then("the category list confirms {string}", (message) => {
  adminCategoriesPage.getSuccessMessage().then((text) => expect(text).to.eq(message));
});

Then("the category list shows the new main category without outer spaces", () => {
  const name = context.get("requestedName");
  adminCategoriesPage.searchFor(name);
  adminCategoriesPage.getVisibleCategories().then((rows) => {
    expect(rows.map((row) => row.name)).to.deep.eq([name]);
    expect(rows[0].parentName, "Main categories show a dash as parent").to.eq("—");
  });
});

Then("the category list shows one {string} under each of the two main categories", (name) => {
  [context.get("mainCategory"), context.get("otherMainCategory")].forEach((main) => {
    adminCategoriesPage.filterByParentId(main.id);
    adminCategoriesPage.getVisibleCategories().then((rows) => {
      expect(rows.map((row) => [row.name, row.parentName])).to.deep.eq([[name, main.name]]);
    });
  });
});

Then(
  "the Parent Category dropdown offers the other main category but not the edited one or any sub-category",
  () => {
    adminCategoryFormPage.getParentOptions().then((options) => {
      const other = context.get("otherMainCategory");
      const values = options.map((option) => option.value);
      expect(options).to.deep.include({ value: String(other.id), text: other.name });
      expect(values).to.not.include(String(context.get("mainCategory").id));
      expect(values).to.not.include(String(context.get("subCategory").id));
      expect(options.map((option) => option.text)).to.not.include(context.get("subCategory").name);
    });
  }
);

Then("the prompt had named the category, no alert appears, and the category is still listed", () => {
  const { id, name } = context.get("mainCategory");
  expect(context.get("deletePrompt")).to.eq(`Are you sure you want to delete the category "${name}"?`);
  adminCategoriesPage.getAlertBoxText().then((text) => expect(text).to.eq(""));
  adminCategoriesPage.reload();
  adminCategoriesPage.getVisibleCategories().then((rows) => expect(rows.map((row) => row.id)).to.deep.eq([id]));
});

Then("that category is no longer listed after a reload", () => {
  const { id, name } = context.get("mainCategory");
  adminCategoriesPage.reload();
  adminCategoriesPage.getListState().then((state) => expect(state.search).to.eq(name));
  adminCategoriesPage.getVisibleCategories().then((rows) => expect(rows).to.deep.eq([]));
  ensureAdminToken().then((token) => {
    categoryApi.getCategory(token, id).then((res) => expect(res.status).to.eq(404));
  });
});

Then("the category list confirms {string} and shows {string} under its main category", (message, name) => {
  const main = context.get("mainCategory");
  adminCategoriesPage.getSuccessMessage().then((text) => expect(text).to.eq(message));
  adminCategoriesPage.filterByParentId(main.id);
  adminCategoriesPage.getVisibleCategories().then((rows) => {
    expect(rows).to.deep.eq([{ id: context.get("subCategory").id, name, parentName: main.name }]);
  });
});

Then("the Edit Category page shows {string}", (message) => {
  adminCategoryFormPage.getNotFoundMessage().then((text) => expect(text).to.eq(message));
});

// Admin Categories list state and Reset (G28-008)

Given("the Admin has page 2 of those sub-categories open, sorted by Name descending", () => {
  const { prefix, main } = context.get("pagedCategories");
  adminCategoriesPage.open();
  adminCategoriesPage.searchFor(prefix);
  adminCategoriesPage.filterByParentId(main.id);
  adminCategoriesPage.sortByNameDescending();
  adminCategoriesPage.goToPage(2);
});

Given("the list keeps its page, search, filter, and sort after a refresh and browser Back", () => {
  const { prefix, main, created } = context.get("pagedCategories");
  adminCategoriesPage.reload();
  adminCategoriesPage.leaveAndReturnWithBrowserBack();
  adminCategoriesPage.getVisibleCategories().then((rows) => {
    expect(rows.map((row) => row.name)).to.deep.eq([created[0].name]);
  });
  adminCategoriesPage.getListState().then(({ query, ...state }) => {
    expect(state).to.deep.eq({
      search: prefix,
      parentId: String(main.id),
      sortedBy: "name",
      sortDirection: "descending",
      currentPage: "2",
      summary: "Showing 11 of 11 categories",
    });
    expect(query).to.include(`search=${prefix}`).and.to.include("page=2");
  });
});

When("the Admin resets the category list", () => {
  adminCategoriesPage.resetFilters();
});

Then("the search box, filter, and sort are cleared and page 1 of all categories is shown", () => {
  adminCategoriesPage.getListState().then((state) => {
    expect(state.query, "Address holds no search, filter, sort, or page").to.eq("");
    expect(state.parentId, "Parent category filter").to.eq("");
    expect([state.sortedBy, state.sortDirection]).to.deep.eq(["id", "ascending"]);
    expect(state.currentPage).to.eq("1");
    expect(state.search, "Search by name must be empty after Reset (G28-008)").to.eq("");
  });
});

// Client Plant Details UI

When("a Guest opens the Plant Details page of that plant", () => {
  clientPlantDetailsPage.open(context.get("detailsPlant").id);
});

When("the signed-in Client opens the Plant Details page of that plant", () => {
  clientPlantDetailsPage.open(context.get("detailsPlant").id);
});

When("a Guest opens the Plant Details page of missing plant ID {int}", (plantId) => {
  clientPlantDetailsPage.openMissingPlant(plantId);
});

When("the Guest selects Back to Catalog", () => {
  clientPlantDetailsPage.returnToCatalog();
});

Then("Plant Details shows the plant name and price {string}", (price) => {
  clientPlantDetailsPage.getPlantDetails().then((details) => {
    expect(details.name).to.eq(context.get("detailsPlant").name);
    expect(details.price).to.eq(price);
  });
});

Then("Plant Details shows the category path from the main category to {string}", (subName) => {
  clientPlantDetailsPage.getPlantDetails().then((details) => {
    expect(details.categoryPath).to.eq(`${context.get("mainCategory").name} > ${subName}`);
  });
});

Then(
  "Plant Details shows the {string} stock badge in {word} with Buy {word}",
  (label, color, buyState) => {
    clientPlantDetailsPage.getPlantDetails().then((details) => {
      expect(details.stockLabel).to.eq(label);
      expect(colorNameOf(details.badgeColor), "Badge color").to.eq(color);
      expect(details.buyEnabled, "Buy button enabled").to.eq(buyState === "enabled");
    });
  }
);

Then("Plant Details reveals no other stock quantity", () => {
  clientPlantDetailsPage.getPlantDetails().then((details) => {
    const { name, categoryPath, price, stockLabel, visibleText } = details;
    const otherText = [name, categoryPath, price, stockLabel].reduce(
      (text, known) => text.replace(known, ""),
      visibleText
    );
    expect(otherText, "Text outside the name, category, price, and badge").to.not.match(/\d/);
  });
});

Then("the Plant Catalog opens at {string}", (path) => {
  clientPlantDetailsPage.getCurrentPath().then((currentPath) => expect(currentPath).to.eq(path));
});

Then("the Plant Details page shows {string}", (message) => {
  clientPlantDetailsPage.getNotFoundMessage().then((text) => expect(text).to.eq(message));
});
