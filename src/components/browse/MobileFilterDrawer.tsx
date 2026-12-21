"use client";

import {
  FilterControls,
  type SharedFilterControlProps,
} from "./FilterControls";

export type MobileFilterDrawerProps = SharedFilterControlProps;

export function MobileFilterDrawer(filterControls: MobileFilterDrawerProps) {
  return (
    <div
      id="mobile-filter-drawer"
      className="mkt-filter-drawer"
      data-open="true"
    >
      <FilterControls idPrefix="mobile" layout="drawer" {...filterControls} />
    </div>
  );
}
