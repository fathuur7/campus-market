"use client";

import { BadgeCheck, Clock, CreditCard, Gift, Tag } from "lucide-react";
import type {
  CategoryFilter,
  ListingCondition,
  ListingSort,
} from "@/types/marketplace";

export interface QuickPresetsBarProps {
  category: CategoryFilter;
  minPrice: string;
  maxPrice: string;
  condition: ListingCondition | "all";
  sort: ListingSort;
  hideSold: boolean;
  buyNowOnly: boolean;
  onApply: (patch: Record<string, string | null>) => void;
}

export function QuickPresetsBar({
  category,
  minPrice,
  maxPrice,
  condition,
  sort,
  hideSold,
  buyNowOnly,
  onApply,
}: QuickPresetsBarProps) {
  const under50Active =
    maxPrice.trim() === "50" && !minPrice.trim() && category === "All";
  const freePickupActive = category === "Free Stuff";
  const likeNewActive = condition === "Used - Like New";
  const justListedActive = sort === "newest" && hideSold;

  return (
    <div className="mkt-presets" role="group" aria-label="Quick filter presets">
      <button
        type="button"
        className="mkt-preset-btn"
        data-active={buyNowOnly ? "true" : undefined}
        aria-pressed={buyNowOnly}
        onClick={() => onApply({ buyNow: buyNowOnly ? null : "1" })}
      >
        <CreditCard size={13} strokeWidth={1.75} aria-hidden="true" />
        <span>Buy Now ready</span>
      </button>

      <button
        type="button"
        className="mkt-preset-btn"
        data-active={under50Active ? "true" : undefined}
        aria-pressed={under50Active}
        onClick={() =>
          onApply(
            under50Active
              ? { max: null }
              : { max: "50", min: null, category: "All" },
          )
        }
      >
        <Tag size={13} strokeWidth={1.75} aria-hidden="true" />
        <span>Under $50</span>
      </button>

      <button
        type="button"
        className="mkt-preset-btn"
        data-active={freePickupActive ? "true" : undefined}
        aria-pressed={freePickupActive}
        onClick={() =>
          onApply({ category: freePickupActive ? null : "Free Stuff" })
        }
      >
        <Gift size={13} strokeWidth={1.75} aria-hidden="true" />
        <span>Free pickup</span>
      </button>

      <button
        type="button"
        className="mkt-preset-btn"
        data-active={likeNewActive ? "true" : undefined}
        aria-pressed={likeNewActive}
        onClick={() =>
          onApply({ condition: likeNewActive ? null : "Used - Like New" })
        }
      >
        <BadgeCheck size={13} strokeWidth={1.75} aria-hidden="true" />
        <span>Like new</span>
      </button>

      <button
        type="button"
        className="mkt-preset-btn"
        data-active={justListedActive ? "true" : undefined}
        aria-pressed={justListedActive}
        onClick={() =>
          onApply(
            justListedActive
              ? { hideSold: null }
              : { sort: "newest", hideSold: "1" },
          )
        }
      >
        <Clock size={13} strokeWidth={1.75} aria-hidden="true" />
        <span>Just listed</span>
      </button>
    </div>
  );
}
