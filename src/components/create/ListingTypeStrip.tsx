"use client";

import {
  CREATE_TYPE_OPTIONS,
  type CreateTypeOption,
  type ListingTypeChoice,
} from "./createValidation";

interface ListingTypeStripProps {
  selected: ListingTypeChoice;
  onSelect: (option: CreateTypeOption) => void;
}

export function ListingTypeStrip({
  selected,
  onSelect,
}: ListingTypeStripProps) {
  return (
    <div
      className="mkt-type-grid"
      role="group"
      aria-label="Choose listing type"
    >
      {CREATE_TYPE_OPTIONS.map((option) => {
        const isSelected = selected === option.key;
        return (
          <button
            key={option.key}
            type="button"
            className="mkt-type-option"
            data-selected={isSelected ? "true" : "false"}
            aria-pressed={isSelected}
            onClick={() => onSelect(option)}
          >
            <span className="mkt-type-label">{option.label}</span>
            <span className="mkt-type-desc">{option.description}</span>
          </button>
        );
      })}
    </div>
  );
}
