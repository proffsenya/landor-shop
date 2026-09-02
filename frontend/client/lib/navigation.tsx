"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import type { ComponentProps } from "react";

type LinkProps = ComponentProps<typeof NextLink>;
type ActiveLinkProps = Omit<LinkProps, "className" | "href"> & {
  href: string;
  end?: boolean;
  className?: string | ((state: { isActive: boolean }) => string);
};

export function NavLink({ href, end, className, ...props }: ActiveLinkProps) {
  const pathname = usePathname();
  const isActive = pathname === href || (!end && pathname.startsWith(href + "/"));
  return <NextLink {...props} href={href} aria-current={isActive ? "page" : undefined}
    className={typeof className === "function" ? className({ isActive }) : className} />;
}

export function useNavigate() {
  const router = useRouter();
  return useCallback((href: string, options?: { replace?: boolean; scroll?: boolean }) => {
    if (!href.startsWith("/") || href.startsWith("//")) return;
    const follow = options?.replace ? router.replace : router.push;
    follow(href, { scroll: options?.scroll ?? !options?.replace });
  }, [router]);
}

export function useLocation() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  return { pathname, search: query ? `?${query}` : "" };
}
