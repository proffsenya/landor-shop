import { existsSync, symlinkSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

const frontend = new URL("../", import.meta.url);
const standalone = new URL(".next/standalone/", frontend);
const entry = new URL("server.js", standalone);
if (!existsSync(entry)) {
  console.error("Сначала выполните pnpm build.");
  process.exit(1);
}

for (const name of [".env.local", ".env"]) {
  const env = new URL(name, frontend);
  if (existsSync(env)) loadEnvFile(fileURLToPath(env));
}
for (const name of ["public", ".next/static"]) {
  const source = resolve(fileURLToPath(new URL(name, frontend)));
  const destination = resolve(fileURLToPath(new URL(name, standalone)));
  if (!existsSync(destination)) symlinkSync(source, destination, process.platform === "win32" ? "junction" : "dir");
}
process.env.PORT ??= "8081";
process.env.HOSTNAME = process.env.SHOP_HOST || "127.0.0.1";
process.chdir(fileURLToPath(standalone));
await import(entry.href);
