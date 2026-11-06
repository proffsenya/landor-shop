import { createServer } from "node:http";

const products = [
  { id: 41, variantId: 101, name: "Landor с индейкой", price: 650 },
  { id: 42, variantId: 102, name: "Landor с уткой", price: 840 },
];

const carts = new Map();
const orders = new Map();

function productFor(id) {
  return products.find((product) => product.id === Number(id));
}

function variantFor(id) {
  return products.find((product) => product.variantId === Number(id));
}

function cartFor(token) {
  if (!carts.has(token)) {
    const rows = token.startsWith("fixture-ready") ? [{ id: 701, variantId: 101, quantity: 1 }] : [];
    carts.set(token, rows);
  }
  return carts.get(token);
}

function cartDto(rows) {
  return { cartItems: rows.map((row) => {
    const product = variantFor(row.variantId);
    return { ...row, productId: product.id, displayName: product.name,
      currentPrice: product.price, priceAtAdded: product.price, stock: 10,
      imageUrl: `/api/products/${product.id}/images/1` };
  }) };
}

function respond(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

async function body(req) {
  const parts = [];
  for await (const chunk of req) parts.push(chunk);
  return JSON.parse(Buffer.concat(parts).toString() || "{}");
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const path = url.pathname;
  if (path === "/health") return respond(res, 200, { ready: true });
  if (path === "/api/products/cards/search-by-url" || path === "/api/products/cards/search") {
    const page = Number(url.searchParams.get("page") || 0);
    const size = Number(url.searchParams.get("size") || 12);
    const pageProducts = size >= 100 ? products : products.slice(page, page + 1);
    return respond(res, 200, {
      content: pageProducts.map((product) => ({
        id: product.variantId, productId: product.id, displayName: product.name,
        price: product.price, weight: 1.5, stock: 10, isActive: true,
        imageUrl: `/api/products/${product.id}/images/1`,
      })),
      number: page, size, totalPages: size >= 100 ? 1 : 2, totalElements: products.length,
    });
  }
  const productRequest = path.match(/^\/api\/products\/(\d+)\/details$/);
  if (productRequest) {
    const product = productFor(productRequest[1]);
    if (!product) return respond(res, 404, { message: "Товар не найден" });
    return respond(res, 200, {
      id: product.id, name: product.name, description: "Корм для собак", isActive: true,
      variants: [{ id: product.variantId, price: product.price, oldPrice: null, weight: 1.5, stock: 10 }],
      imageUrl: `/api/products/${product.id}/images/1`,
    });
  }
  if (/\/api\/products\/\d+\/images\/\d+/.test(path)) {
    res.writeHead(200, { "Content-Type": "image/svg+xml" });
    return res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#6f2a2b"/></svg>');
  }
  if (/\/api\/products\/\d+\/images$/.test(path)) {
    return respond(res, 200, [{ id: 1, isMain: true }]);
  }
  if (path === "/api/catalog/typeOfFoods") {
    return respond(res, 200, [{ id: 1, name: "Сухие корма", slug: "dry" }]);
  }
  if (path.startsWith("/api/catalog/") || path === "/api/banners" || path === "/api/favorites" || path === "/api/products/cards") {
    return respond(res, 200, []);
  }

  const token = req.headers.authorization?.replace(/^Bearer /, "") || "";
  if (!token.startsWith("fixture-")) return respond(res, 401, { message: "Необходим вход" });
  const rows = cartFor(token);
  if (path === "/api/cart") {
    if (req.method === "POST") {
      const payload = await body(req);
      const variant = variantFor(payload.variantId);
      if (!variant) return respond(res, 404, { message: "Неизвестный вариант" });
      const row = rows.find((item) => item.variantId === variant.variantId);
      if (row) row.quantity += Number(payload.quantity || 1);
      else rows.push({ id: rows.length + 701, variantId: variant.variantId, quantity: Number(payload.quantity || 1) });
    }
    return respond(res, 200, cartDto(rows));
  }

  const change = path.match(/^\/api\/cart\/(\d+)\/(inc|dec)$/);
  if (change && req.method === "POST") {
    if (token.includes("reject-quantity")) return respond(res, 422, { message: "Товара недостаточно в наличии" });
    const row = rows.find((item) => item.variantId === Number(change[1]));
    if (!row) return respond(res, 404, { message: "Позиция не найдена" });
    await new Promise((resolve) => setTimeout(resolve, 300));
    row.quantity += change[2] === "inc" ? 1 : -1;
    return respond(res, 200, cartDto(rows));
  }

  if (path === "/api/orders" && req.method === "POST") {
    const request = await body(req);
    if (!request.cartItemIds?.length || !request.shippingAddress?.street || !request.customerSnapshot?.phone) {
      return respond(res, 400, { message: "Заполните данные заказа" });
    }
    if (token.includes("reject-order")) return respond(res, 503, { message: "Попробуйте позже" });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const id = 405 + (orders.get(token) || 0);
    orders.set(token, id - 404);
    const remaining = rows.filter((row) => !request.cartItemIds.includes(row.id));
    carts.set(token, remaining);
    return respond(res, 201, { id });
  }
  return respond(res, 404, { message: "Маршрут не найден" });
});
server.listen(4181, "127.0.0.1");
