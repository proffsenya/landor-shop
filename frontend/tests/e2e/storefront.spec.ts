import { expect, test } from "@playwright/test";

test("каталог отрисовывает страницу из URL и сохраняет её после обновления", async ({ page, request }) => {
  const html = await request.get("/catalog?page=2&brand_landy=true");
  expect(html.ok()).toBe(true);
  expect(await html.text()).toContain("Landor с уткой");

  await page.goto("/catalog?page=2&brand_landy=true");
  await expect(page.getByText("Landor с уткой").first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("Landor с уткой").first()).toBeVisible();
  await expect(page).toHaveURL(/page=2/);
});

test("карточка товара имеет свои метаданные и canonical", async ({ page, request }) => {
  await page.goto("/product/41?variant=101");
  await expect(page).toHaveTitle("Landor с индейкой | Landor Shop");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/product\/41$/);
  await expect(page.getByRole("heading", { name: /Landor с индейкой/ }).first()).toBeVisible();
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain("https://landor-shop.ru/product/41");
});

test("выбранный вариант товара попадает в корзину", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("authToken", "fixture-product-add"));
  await page.goto("/product/41?variant=101");
  const add = page.getByRole("button", { name: "Добавить в корзину", exact: true });
  const request = page.waitForResponse((response) =>
    response.request().method() === "POST" && response.url().endsWith("/api/cart"));
  await add.click();
  const response = await request;
  expect(response.ok()).toBe(true);
  expect(response.request().postDataJSON()).toMatchObject({ variantId: 101, quantity: 1 });
  await page.goto("/cart");
  await expect(page.getByText("Landor с индейкой").first()).toBeVisible();
});
