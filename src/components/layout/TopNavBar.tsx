"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";
import { TopNavSearch } from "./TopNavSearch";

export function TopNavBar() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isMyListings = pathname === "/my-listings";
  const isConnect = pathname === "/connect";
  const isCreate = pathname === "/create";

  return (
    <header className="mkt-topbar">
      <div className="container mkt-topbar-inner">
        <Link href="/" className="mkt-brand" aria-label="Campus Market home">
          <span className="mkt-brand-mark" aria-hidden="true">
            C
          </span>
          <span className="mkt-brand-name">Campus Market</span>
        </Link>

        <div className="mkt-topbar-main">
          <Suspense
            fallback={<div className="mkt-topbar-search" aria-hidden="true" />}
          >
            <TopNavSearch />
          </Suspense>

          <div className="mkt-topbar-actions">
            <nav className="mkt-topbar-nav" aria-label="Primary">
              <Link
                href="/"
                className="mkt-topbar-link"
                data-active={isHome ? "true" : undefined}
                aria-current={isHome ? "page" : undefined}
              >
                Browse
              </Link>
              <Link
                href="/my-listings"
                className="mkt-topbar-link"
                data-active={isMyListings ? "true" : undefined}
                aria-current={isMyListings ? "page" : undefined}
              >
                My listings
              </Link>
              <Link
                href="/connect"
                className="mkt-topbar-link"
                data-active={isConnect ? "true" : undefined}
                aria-current={isConnect ? "page" : undefined}
              >
                Seller payouts
              </Link>
            </nav>

            <div className="mkt-topbar-cta">
              <ThemeToggle />

              <Link
                href="/create"
                aria-current={isCreate ? "page" : undefined}
                className={
                  isHome
                    ? "mkt-btn mkt-btn--primary mkt-btn--sm"
                    : "mkt-btn mkt-btn--sm"
                }
              >
                Sell an item
              </Link>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
