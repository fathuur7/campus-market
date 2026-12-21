"use client";

import { useState } from "react";
import { Bookmark, RotateCcw, SlidersHorizontal } from "lucide-react";
import { MARKETPLACE_CATEGORIES } from "@/constants/categories";
import type { CategoryFilter } from "@/types/marketplace";
import { CategoryIcon, type CategoryIconName } from "./CategoryIcon";
import {
  FilterControls,
  type SharedFilterControlProps,
} from "./FilterControls";

const MOBILE_CATEGORIES: readonly {
  id: CategoryFilter;
  label: string;
  icon: CategoryIconName;
}[] = [
  { id: "All", label: "All", icon: "all" },
  ...MARKETPLACE_CATEGORIES.map((cat) => ({
    id: cat.id as CategoryFilter,
    label: cat.label,
    icon: cat.icon as CategoryIconName,
  })),
];

export interface MobileCategoryStripProps {
  activeCategory: CategoryFilter;
  categoryCounts: Readonly<Record<CategoryFilter, number>>;
  onCategoryChange: (category: CategoryFilter) => void;
}

export function MobileCategoryStrip({
  activeCategory,
  categoryCounts,
  onCategoryChange,
}: MobileCategoryStripProps) {
  return (
    <nav className="mkt-mobile-cats" aria-label="Categories">
      {MOBILE_CATEGORIES.map((item) => {
        const active = activeCategory === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={
              active
                ? "mkt-btn mkt-btn--sm shrink-0 bg-paper-2 border-ink"
                : "mkt-btn mkt-btn--sm shrink-0"
            }
            data-active={active ? "true" : undefined}
            aria-current={active ? "true" : undefined}
            onClick={() => onCategoryChange(item.id)}
          >
            <CategoryIcon icon={item.icon} size={14} />
            <span>{item.label}</span>
            {item.id === "All" ? (
              <span className="mkt-cat-count num">{categoryCounts.All}</span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}

export interface MobileFilterDrawerProps extends SharedFilterControlProps {
  savedOnly: boolean;
  savedCount: number;
  activeDrawerCount: number;
  hasActiveFilters: boolean;
  onSavedOnlyChange: (savedOnly: boolean) => void;
  onReset: () => void;
}

export function MobileFilterDrawer({
  savedOnly,
  savedCount,
  activeDrawerCount,
  hasActiveFilters,
  onSavedOnlyChange,
  onReset,
  ...filterControls
}: MobileFilterDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <div className="mkt-mobile-filter-bar">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={
              isOpen || activeDrawerCount > 0
                ? "mkt-btn mkt-btn--sm bg-paper-2 border-ink"
                : "mkt-btn mkt-btn--sm"
            }
            aria-expanded={isOpen}
            aria-controls="mobile-filter-drawer"
            onClick={() => setIsOpen((prev) => !prev)}
          >
            <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Filters</span>
            {activeDrawerCount > 0 ? (
              <span className="mkt-cat-count num">{activeDrawerCount}</span>
            ) : null}
          </button>

          <button
            type="button"
            className={
              savedOnly
                ? "mkt-btn mkt-btn--sm bg-paper-2 border-ink"
                : "mkt-btn mkt-btn--sm"
            }
            aria-pressed={savedOnly}
            data-active={savedOnly ? "true" : undefined}
            onClick={() => onSavedOnlyChange(!savedOnly)}
          >
            <Bookmark
              size={14}
              strokeWidth={1.75}
              fill={savedOnly ? "currentColor" : "none"}
              aria-hidden="true"
            />
            <span>Saved</span>
            <span className="mkt-cat-count num">{savedCount}</span>
          </button>
        </div>

        {hasActiveFilters ? (
          <button
            type="button"
            className="mkt-btn mkt-btn--ghost mkt-btn--sm"
            onClick={onReset}
          >
            <RotateCcw size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Reset</span>
          </button>
        ) : null}
      </div>

      <div
        id="mobile-filter-drawer"
        className="mkt-filter-drawer"
        data-open={isOpen ? "true" : "false"}
      >
        <FilterControls idPrefix="mobile" layout="drawer" {...filterControls} />
      </div>
    </>
  );
}
