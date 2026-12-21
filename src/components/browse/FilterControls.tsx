"use client";

import { LISTING_CONDITIONS } from "@/constants/categories";
import type { ListingCondition } from "@/types/marketplace";

export interface SharedFilterControlProps {
  minPrice: string;
  maxPrice: string;
  condition: ListingCondition | "all";
  location: string | "all";
  locations: readonly string[];
  hideSold: boolean;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  onPriceEditingChange?: (editing: boolean) => void;
  onConditionChange: (condition: ListingCondition | "all") => void;
  onLocationChange: (location: string | "all") => void;
  onHideSoldChange: (hideSold: boolean) => void;
}

export interface FilterControlsProps extends SharedFilterControlProps {
  idPrefix: string;
  layout: "sidebar" | "drawer";
}

export function FilterControls({
  idPrefix,
  layout,
  minPrice,
  maxPrice,
  condition,
  location,
  locations,
  hideSold,
  onMinPriceChange,
  onMaxPriceChange,
  onPriceEditingChange,
  onConditionChange,
  onLocationChange,
  onHideSoldChange,
}: FilterControlsProps) {
  const minId = `${idPrefix}-min-price`;
  const maxId = `${idPrefix}-max-price`;
  const condId = `${idPrefix}-condition`;
  const locId = `${idPrefix}-location`;
  const soldId = `${idPrefix}-hide-sold`;

  const handlePriceBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      onPriceEditingChange?.(false);
    }
  };

  const minField = (
    <div className="mkt-field">
      <label htmlFor={minId} className="mkt-label">Min $</label>
      <input
        id={minId} type="number" inputMode="decimal" min={0} step="1"
        placeholder="0" className="mkt-input num" value={minPrice}
        onChange={(e) => onMinPriceChange(e.target.value)}
      />
    </div>
  );

  const maxField = (
    <div className="mkt-field">
      <label htmlFor={maxId} className="mkt-label">Max $</label>
      <input
        id={maxId} type="number" inputMode="decimal" min={0} step="1"
        placeholder="Any" className="mkt-input num" value={maxPrice}
        onChange={(e) => onMaxPriceChange(e.target.value)}
      />
    </div>
  );

  const conditionField = (
    <div className="mkt-field">
      <label htmlFor={condId} className="mkt-label">Condition</label>
      <select
        id={condId} className="mkt-select" value={condition}
        onChange={(e) => onConditionChange(e.target.value as ListingCondition | "all")}
      >
        <option value="all">All conditions</option>
        {LISTING_CONDITIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );

  const locationField = (
    <div className="mkt-field">
      <label htmlFor={locId} className="mkt-label">Location</label>
      <select
        id={locId} className="mkt-select" value={location}
        onChange={(e) => onLocationChange(e.target.value)}
      >
        <option value="all">All locations</option>
        {locations.map((loc) => (
          <option key={loc} value={loc}>{loc}</option>
        ))}
      </select>
    </div>
  );

  const hideSoldField = (
    <label className="mkt-checkbox-row" htmlFor={soldId}>
      <input
        id={soldId} type="checkbox" checked={hideSold}
        onChange={(e) => onHideSoldChange(e.target.checked)}
      />
      <span>Hide sold items</span>
    </label>
  );

  if (layout === "drawer") {
    return (
      <>
        <div
          className="mkt-filter-drawer-grid"
          onFocus={() => onPriceEditingChange?.(true)}
          onBlur={handlePriceBlur}
        >
          {minField}
          {maxField}
          {conditionField}
          {locationField}
        </div>
        {hideSoldField}
      </>
    );
  }

  return (
    <>
      <div className="mkt-sidebar-section">
        <h2 className="mkt-sidebar-title">Price range</h2>
        <div
          className="mkt-price-range"
          onFocus={() => onPriceEditingChange?.(true)}
          onBlur={handlePriceBlur}
        >
          {minField}
          {maxField}
        </div>
      </div>

      <div className="mkt-sidebar-section">
        <h2 className="mkt-sidebar-title">Refine</h2>
        {conditionField}
        {locationField}
        {hideSoldField}
      </div>
    </>
  );
}
