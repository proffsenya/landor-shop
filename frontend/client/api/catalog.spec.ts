import { describe, expect, it } from "vitest";
import { catalogCard, catalogCardsPath } from "./catalog";
import { catalogProductId, positiveId } from "./contracts";
import { ApiError, jsonResponse } from "./http";

describe("контракт каталога", () => {
  it("оставляет номер страницы отдельно от фильтров Spring", () => {
    const url = new URL(catalogCardsPath("?brand_landy=true&page=2&category_cat=true", 2), "https://test.invalid");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("filtersUrl")).toBe("catalog?brand_landy=true&category_cat=true");
    expect(catalogCardsPath("?category_cat=true&brand_landy=true", 2)).toBe(url.pathname + url.search);
  });

  it("отличает идентификатор товара от его варианта", () => {
    const card = { id: 102, displayName: "Корм", imageUrl: "/api/products/42/images/9",
      price: 800, stock: 6, weight: 1.5 };
    expect(catalogProductId(card)).toBe(42);
    expect(catalogCard(card)).toMatchObject({ productId: 42, variantId: 102 });
    expect(positiveId("1e3")).toBeNull();
    expect(positiveId("0")).toBeNull();
  });
});

describe("ответы Spring", () => {
  it("сохраняет статус и сообщение об ошибке", async () => {
    const response = Response.json({ message: "Товара недостаточно" }, { status: 422 });
    await expect(jsonResponse(response)).rejects.toBeInstanceOf(ApiError);
  });

  it("обрабатывает ответ без тела", async () => {
    await expect(jsonResponse(new Response(null, { status: 204 }))).resolves.toBeNull();
  });
});
