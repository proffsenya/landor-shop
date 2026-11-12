import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function openCart(page: Page, token: string) {
  await page.addInitScript((value) => localStorage.setItem("authToken", value), token);
  await page.goto("/cart");
  await expect(page.getByText("Landor с индейкой").first()).toBeVisible();
}

async function fillOrder(page: Page) {
  await page.getByPlaceholder("Иванов Иван Иванович").fill("Петров Иван Петрович");
  const phone = page.getByPlaceholder("+7 (999) 123-45-67");
  await phone.pressSequentially("79991234567");
  await expect(phone).toHaveValue("+7 (999) 123-45-67");
  await page.getByPlaceholder("г. Москва, ул. Ленина, д. 10, кв. 25").fill("г. Москва, ул. Ленина, д. 10, кв. 25");
  const consent = page.locator("#consent");
  await consent.press("Space");
  await expect(consent).toBeChecked();
}

test("быстрый двойной клик меняет количество один раз и сохраняет его после обновления", async ({ page }) => {
  await openCart(page, "fixture-ready-quantity");
  const button = page.getByRole("button", { name: "Увеличить количество" });
  let sent = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/cart/101/inc")) sent++;
  });
  const response = page.waitForResponse((res) => res.url().endsWith("/api/cart/101/inc"));
  await button.evaluate((element) => { if (element instanceof HTMLButtonElement) { element.click(); element.click(); } });
  expect((await response).ok()).toBe(true);
  await expect(page.getByRole("button", { name: "Уменьшить количество" })).toBeEnabled();
  expect(sent).toBe(1);
  await page.reload();
  await expect(page.getByRole("button", { name: "Уменьшить количество" })).toBeEnabled();
});

test("показывает номер заказа и исключает повторную отправку", async ({ page }) => {
  await openCart(page, "fixture-ready-checkout");
  const submit = page.getByRole("button", { name: "Заказать", exact: true });
  let sent = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/orders")) sent++;
  });
  await submit.click();
  expect(sent).toBe(0);
  await fillOrder(page);
  await submit.evaluate((element) => { if (element instanceof HTMLButtonElement) { element.click(); element.click(); } });
  await expect(page.getByText("Заказ №405 оформлен")).toBeVisible();
  expect(sent).toBe(1);
});

test("ошибка при оформлении сохраняет корзину и позволяет повторить запрос", async ({ page }) => {
  await openCart(page, "fixture-ready-reject-order");
  await fillOrder(page);
  const submitted = page.waitForResponse((res) => res.url().endsWith("/api/orders"));
  const submit = page.getByRole("button", { name: "Заказать", exact: true });
  await submit.click();
  expect((await submitted).status()).toBe(503);
  await expect(submit).toBeEnabled();
  await expect(page.getByText("Landor с индейкой").first()).toBeVisible();
});
