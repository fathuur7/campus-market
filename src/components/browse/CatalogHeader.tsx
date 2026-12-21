"use client";

import { LayoutGrid, List } from "lucide-react";
import { LISTING_SORT_OPTIONS } from "@/constants/categories";
import type {
  CategoryFilter,
  ListingSort,
  ListingViewMode,
} from "@/types/marketplace";

export interface CatalogHeaderProps {
  category: CategoryFilter;
  savedOnly?: boolean;
  isLive?: boolean;
  resultCount: number;
  sort: ListingSort;
  viewMode: ListingViewMode;
  onSortChange: (sort: ListingSort) => void;
  onViewChange: (view: ListingViewMode) => void;
}

export function CatalogHeader({
  category,
  savedOnly = false,
  isLive = false,
  resultCount,
  sort,
  viewMode,
  onSortChange,
  onViewChange,
}: CatalogHeaderProps) {
  const heading =
    savedOnly && category === "All"
      ? "Saved watchlist"
      : category === "All"
        ? "Today's picks"
        : category;

  return (
    <div className="mkt-catalog-head">
      <div className="mkt-catalog-heading">
        <h1>{heading}</h1>
        <div className="flex items-center gap-2">
          <p className="mkt-catalog-sub">
            <span className="num">{resultCount}</span>{" "}
            {resultCount === 1 ? "listing" : "listings"}
          </p>
          {isLive ? <span className="mkt-tag">Live</span> : null}
        </div>
      </div>

      <div className="mkt-catalog-tools">
        <label htmlFor="catalog-sort" className="sr-only">
          Sort listings
        </label>
        <select
          id="catalog-sort"
          className="mkt-select w-auto"
          value={sort}
          onChange={(event) => onSortChange(event.target.value as ListingSort)}
        >
          {LISTING_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <div className="mkt-segmented" role="group" aria-label="Listing layout">
          <button
            type="button"
            className="mkt-segmented-btn"
            data-active={viewMode === "grid" ? "true" : undefined}
            aria-pressed={viewMode === "grid"}
            onClick={() => onViewChange("grid")}
          >
            <LayoutGrid size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Grid</span>
          </button>
          <button
            type="button"
            className="mkt-segmented-btn"
            data-active={viewMode === "list" ? "true" : undefined}
            aria-pressed={viewMode === "list"}
            onClick={() => onViewChange("list")}
          >
            <List size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>List</span>
          </button>
        </div>
      </div>
    </div>
  );
}
