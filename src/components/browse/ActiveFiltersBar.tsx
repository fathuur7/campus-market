"use client";

import { RotateCcw, X } from "lucide-react";
import type { CategoryFilter, ListingCondition } from "@/types/marketplace";

export interface ActiveFiltersBarProps {
  category: CategoryFilter;
  query: string;
  minPrice: string;
  maxPrice: string;
  condition: ListingCondition | "all";
  location: string | "all";
  sellerEmail: string;
  sellerLabel: string;
  hideSold: boolean;
  savedOnly: boolean;
  buyNowOnly: boolean;
  onClearSeller: () => void;
  onReset: () => void;
}

export function ActiveFiltersBar({
  category,
  query,
  minPrice,
  maxPrice,
  condition,
  location,
  sellerEmail,
  sellerLabel,
  hideSold,
  savedOnly,
  buyNowOnly,
  onClearSeller,
  onReset,
}: ActiveFiltersBarProps) {
  const trimmedQuery = query.trim();
  const trimmedMin = minPrice.trim();
  const trimmedMax = maxPrice.trim();

  const hasAny =
    category !== "All" ||
    Boolean(trimmedQuery) ||
    Boolean(trimmedMin) ||
    Boolean(trimmedMax) ||
    condition !== "all" ||
    location !== "all" ||
    Boolean(sellerEmail) ||
    hideSold ||
    savedOnly ||
    buyNowOnly;

  if (!hasAny) return null;

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      aria-label="Active filters"
    >
      {savedOnly ? <span className="mkt-tag">Saved watchlist</span> : null}
      {buyNowOnly ? (
        <span className="mkt-tag mkt-tag--buy">Buy Now ready</span>
      ) : null}
      {sellerEmail ? (
        <button
          type="button"
          className="mkt-btn mkt-btn--sm"
          aria-label={`Remove seller filter ${sellerLabel}`}
          onClick={onClearSeller}
        >
          <span>Seller: {sellerLabel}</span>
          <X size={13} strokeWidth={1.75} aria-hidden="true" />
        </button>
      ) : null}
      {category !== "All" ? (
        <span className="mkt-tag">Category: {category}</span>
      ) : null}
      {trimmedQuery ? (
        <span className="mkt-tag">Search: {trimmedQuery}</span>
      ) : null}
      {trimmedMin ? (
        <span className="mkt-tag num">Min: ${trimmedMin}</span>
      ) : null}
      {trimmedMax ? (
        <span className="mkt-tag num">Max: ${trimmedMax}</span>
      ) : null}
      {condition !== "all" ? (
        <span className="mkt-tag">Condition: {condition}</span>
      ) : null}
      {location !== "all" ? (
        <span className="mkt-tag">Location: {location}</span>
      ) : null}
      {hideSold ? <span className="mkt-tag">Hide sold</span> : null}
      <button
        type="button"
        className="mkt-btn mkt-btn--ghost mkt-btn--sm"
        onClick={onReset}
      >
        <RotateCcw size={13} strokeWidth={1.75} aria-hidden="true" />
        <span>Clear filters</span>
      </button>
    </div>
  );
}
