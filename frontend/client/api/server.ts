function configuredOrigin(value: string | undefined, fallback: string) {
  const origin = new URL(value || fallback);
  if (!["http:", "https:"].includes(origin.protocol)) throw new Error("Требуется HTTP или HTTPS URL.");
  return origin.origin;
}

export function shopApiOrigin() {
  return configuredOrigin(process.env.SHOP_API_URL, "http://127.0.0.1:8080");
}

export function shopSiteOrigin() {
  return configuredOrigin(process.env.SHOP_SITE_URL, "https://landor-shop.ru");
}
