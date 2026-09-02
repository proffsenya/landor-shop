import { cpSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const frontend = new URL("../", import.meta.url);
const standalone = new URL(".next/standalone/", frontend);
const entry = new URL("server.js", standalone);
if (!existsSync(entry)) {
  console.error("Сначала выполните pnpm build.");
  process.exit(1);
}

cpSync(new URL("public/", frontend), new URL("public/", standalone), { recursive: true });
cpSync(new URL(".next/static/", frontend), new URL(".next/static/", standalone), { recursive: true });
process.env.PORT ??= "8081";
process.env.HOSTNAME = process.env.SHOP_HOST || "127.0.0.1";
process.chdir(fileURLToPath(standalone));
await import(entry.href);
