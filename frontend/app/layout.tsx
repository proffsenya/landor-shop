import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { shopSiteOrigin } from "@/api/server";
import "@/global.css";
import Providers from "./providers";

export const metadata: Metadata = {
  metadataBase: new URL(shopSiteOrigin()),
  title: { default: "Landor Shop", template: "%s | Landor Shop" },
  description: "Интернет-магазин кормов и товаров для собак и кошек Landor.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = { themeColor: "#6F2A2B" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="ru"><body><Providers>{children}</Providers></body></html>;
}
