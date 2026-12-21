"use client";

import { Bookmark, RotateCcw } from "lucide-react";
import { MARKETPLACE_CATEGORIES } from "@/constants/categories";
import type { CategoryFilter } from "@/types/marketplace";
import { CategoryIcon, type CategoryIconName } from "./CategoryIcon";
import {
  FilterControls,
  type SharedFilterControlProps,
} from "./FilterControls";

export interface MarketplaceSidebarProps extends SharedFilterControlProps {
  activeCategory: CategoryFilter;
  categoryCounts: Readonly<Record<CategoryFilter, number>>;
  savedOnly: boolean;
  savedCount: number;
  hasActiveFilters: boolean;
  onCategoryChange: (category: CategoryFilter) => void;
  onSavedOnlyChange: (savedOnly: boolean) => void;
  onReset: () => void;
}

const ALL_CATEGORIES: readonly {
  id: CategoryFilter;
  label: string;
  icon: CategoryIconName;
}[] = [
  { id: "All", label: "All categories", icon: "all" },
  ...MARKETPLACE_CATEGORIES.map((cat) => ({
    id: cat.id as CategoryFilter,
    label: cat.label,
    icon: cat.icon as CategoryIconName,
  })),
];

export function MarketplaceSidebar({
  activeCategory,
  categoryCounts,
  savedOnly,
  savedCount,
  hasActiveFilters,
  onCategoryChange,
  onSavedOnlyChange,
  onReset,
  ...filterControls
}: MarketplaceSidebarProps) {
  return (
    <aside className="mkt-sidebar" aria-label="Marketplace filters">
      <div className="mkt-sidebar-section">
        <button
          type="button"
          className="mkt-cat-btn"
          data-active={savedOnly ? "true" : undefined}
          aria-pressed={savedOnly}
          onClick={() => onSavedOnlyChange(!savedOnly)}
        >
          <span className="mkt-cat-btn-label">
            <Bookmark
              size={15}
              strokeWidth={1.75}
              fill={savedOnly ? "currentColor" : "none"}
              aria-hidden="true"
            />
            <span>Saved watchlist</span>
          </span>
          <span className="mkt-cat-count num">{savedCount}</span>
        </button>
      </div>

      <div className="mkt-sidebar-section">
        <h2 className="mkt-sidebar-title">Categories</h2>
        <ul className="mkt-cat-list">
          {ALL_CATEGORIES.map((item) => {
            const active = activeCategory === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className="mkt-cat-btn"
                  data-active={active ? "true" : undefined}
                  aria-current={active ? "true" : undefined}
                  onClick={() => onCategoryChange(item.id)}
                >
                  <span className="mkt-cat-btn-label">
                    <CategoryIcon icon={item.icon} size={15} />
                    <span>{item.label}</span>
                  </span>
                  <span className="mkt-cat-count num">
                    {categoryCounts[item.id]}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <FilterControls idPrefix="filter" layout="sidebar" {...filterControls} />

      {hasActiveFilters ? (
        <div className="mkt-sidebar-section">
          <button
            type="button"
            className="mkt-btn mkt-btn--ghost mkt-btn--sm mkt-btn--full"
            onClick={onReset}
          >
            <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        </div>
      ) : null}
    </aside>
  );
}
