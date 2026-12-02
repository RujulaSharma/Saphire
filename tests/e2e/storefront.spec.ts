import { test, expect } from "@playwright/test";
import { config } from "dotenv";
config({ path: "backend/.env", quiet: true });
test("homepage renders live categories and has no horizontal overflow", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Some things are simply timeless." }),
  ).toBeVisible();
  await expect(page.locator(".category-card")).toHaveCount(6);
  await expect(page.locator(".curated-section .product-card")).toHaveCount(4);
  for (const image of await page.locator("main img").all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBeTruthy();
  }
  await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: `docs/screenshots/home-${testInfo.project.name}.png`,
    fullPage: testInfo.project.name === 'desktop',
  });
});
test("catalog filtering, product variants, bag quantities and checkout progression", async ({
  page,
}) => {
  await page.goto("/shop?category=rings");
  await expect(
    page.locator(".catalog-products .product-card").first(),
  ).toBeVisible();
  await page
    .locator(".catalog-products .product-card")
    .first()
    .locator(".product-photo>a")
    .click();
  await expect(page.locator(".product-purchase h1")).toBeVisible();
  await page.getByRole("button", { name: "US 7", exact: true }).click();
  await page
    .locator(".product-purchase")
    .getByRole("button", { name: "ADD TO BAG", exact: true })
    .click();
  const bag = page.getByRole("dialog", { name: "Your shopping bag" });
  await expect(bag).toBeVisible();
  await expect(bag.getByText("US 7 · Silver", { exact: true })).toBeVisible();
  await bag.getByRole("link", { name: "CONTINUE TO CHECKOUT" }).click();
  await expect(
    page.getByRole("heading", { name: "Let’s start with you." }),
  ).toBeVisible();
  await page
    .getByLabel("Email address for order updates")
    .fill("e2e-development@example.test");
  await page.getByRole("button", { name: "CONTINUE TO ADDRESS" }).click();
  await page
    .getByLabel("Full name", { exact: true })
    .fill("E2E Development Test");
  await page.getByLabel("Mobile number", { exact: true }).fill("9000000000");
  await page
    .getByLabel("Address line 1", { exact: true })
    .fill("10 Development Test Road");
  await page.getByLabel("City", { exact: true }).fill("New Delhi");
  await page.getByLabel("State", { exact: true }).fill("Delhi");
  await page.getByLabel("PIN code", { exact: true }).fill("110001");
  await page.getByRole("button", { name: "CONTINUE TO DELIVERY" }).click();
  await expect(
    page.getByRole("heading", { name: "Worth the little wait." }),
  ).toBeVisible();
  await page.getByText("Make it a gift", { exact: false }).click();
  await page
    .getByLabel("Your gift message · optional")
    .fill("A little joy, just for you.");
  await page.getByRole("button", { name: "CONTINUE TO PAYMENT" }).click();
  await expect(
    page.getByRole("heading", { name: "A thoughtful choice." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "REVIEW YOUR ORDER" }).click();
  await expect(
    page.getByRole("heading", { name: "Something lovely, almost yours." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /PLACE ORDER/ }),
  ).toBeDisabled();
  // Stop before placing an order: transaction and payment behavior is exercised in an isolated PostgreSQL test schema.
});
test("search finds a database product and admin routes require sign-in", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search jewellery" }).click();
  await page.getByLabel("Search products", { exact: true }).fill("Aurelia");
  await expect(
    page
      .locator(".search-results")
      .getByRole("heading", { name: "The Aurelia Hoops" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Welcome to your workspace." }),
  ).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/admin-login.png",
    fullPage: true,
  });
});
test("staff workspace shows live metrics and catalogue editor", async ({
  page,
}, testInfo) => {
  test.skip(
    !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD,
    "Explicit development staff credentials required.",
  );
  const login = await page.request.post("/api/auth/login", {
    headers: { "X-Saphire-Client": "storefront" },
    data: {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
  });
  expect(login.ok()).toBeTruthy();
  await page.goto("/admin");
  await expect(
    page.getByText("Revenue at a glance", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Catalogue pieces", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `docs/screenshots/admin-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await page.goto("/admin/products");
  await expect(page.locator(".admin-table tbody tr")).toHaveCount(16);
  await page.getByRole("button", { name: "Add product", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "A new piece for your collection" }),
  ).toBeVisible();
  await expect(page.getByLabel("Product name", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
});
