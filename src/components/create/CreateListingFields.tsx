"use client";

import { useId } from "react";
import Link from "next/link";
import {
  LISTING_CONDITIONS,
  MARKETPLACE_CATEGORIES,
} from "@/constants/categories";
import type {
  ListingCategory,
  ListingCondition,
  ListingDraft,
} from "@/types/marketplace";
import type { CreateFormErrors, CreateFormField } from "./createValidation";
import { FormField } from "./FormField";

interface CreateListingFieldsProps {
  draft: ListingDraft;
  errors: CreateFormErrors;
  onTextChange: (field: CreateFormField, value: string) => void;
  onCategoryChange: (category: ListingCategory) => void;
  onConditionChange: (condition: ListingCondition) => void;
}

export function CreateListingFields({
  draft,
  errors,
  onTextChange,
  onCategoryChange,
  onConditionChange,
}: CreateListingFieldsProps) {
  const baseId = useId();
  const id = (name: string) => `${baseId}-${name}`;
  const trimmedEmail = draft.sellerEmail.trim();
  const connectHref = trimmedEmail.includes("@")
    ? `/connect?email=${encodeURIComponent(trimmedEmail)}`
    : "/connect";

  return (
    <>
      <FormField id={id("title")} label="Title" helpId={id("title-h")} hint="Include brand, model, or size so buyers find it quickly." error={errors.title}>
        <input
          id={id("title")} name="title" type="text" required maxLength={120}
          className="mkt-input" placeholder="Keychron K2 keyboard or Polygon commuter bike"
          value={draft.title} aria-invalid={Boolean(errors.title)} aria-describedby={id("title-h")}
          onChange={(e) => onTextChange("title", e.target.value)}
        />
      </FormField>

      <div className="mkt-form-grid">
        <FormField id={id("price")} label="Price (USD)" helpId={id("price-h")} hint="Enter 0 to list an item as Free." error={errors.price}>
          <input
            id={id("price")} name="price" type="number" inputMode="decimal"
            min="0" step="0.01" required className="mkt-input num" placeholder="45"
            value={draft.price} aria-invalid={Boolean(errors.price)} aria-describedby={id("price-h")}
            onChange={(e) => onTextChange("price", e.target.value)}
          />
        </FormField>

        <FormField id={id("category")} label="Category" helpId={id("category-h")} hint="Matches the left browse filter.">
          <select
            id={id("category")} name="category" className="mkt-select"
            value={draft.category} aria-describedby={id("category-h")}
            onChange={(e) => onCategoryChange(e.target.value as ListingCategory)}
          >
            {MARKETPLACE_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.label}</option>
            ))}
          </select>
        </FormField>
      </div>

      <div className="mkt-form-grid">
        <FormField id={id("condition")} label="Condition" helpId={id("condition-h")} hint="Be honest about cosmetic wear.">
          <select
            id={id("condition")} name="condition" className="mkt-select"
            value={draft.condition} aria-describedby={id("condition-h")}
            onChange={(e) => onConditionChange(e.target.value as ListingCondition)}
          >
            {LISTING_CONDITIONS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </FormField>

        <FormField id={id("location")} label="Location" helpId={id("location-h")} hint="Neighborhood or nearest campus gate." error={errors.location}>
          <input
            id={id("location")} name="location" type="text" required
            className="mkt-input" placeholder="Sukolilo, Surabaya or Palo Alto"
            value={draft.location} aria-invalid={Boolean(errors.location)} aria-describedby={id("location-h")}
            onChange={(e) => onTextChange("location", e.target.value)}
          />
        </FormField>
      </div>

      <div className="mkt-form-grid">
        <FormField id={id("name")} label="Your name" helpId={id("name-h")} hint="Displayed on the listing sheet." error={errors.sellerName}>
          <input
            id={id("name")} name="sellerName" type="text" autoComplete="name"
            required className="mkt-input" placeholder="First and last name"
            value={draft.sellerName} aria-invalid={Boolean(errors.sellerName)} aria-describedby={id("name-h")}
            onChange={(e) => onTextChange("sellerName", e.target.value)}
          />
        </FormField>

        <FormField
          id={id("email")}
          label="Contact email"
          helpId={id("email-h")}
          hint={
            <>
              Used for buyer replies.{" "}
              <Link href={connectHref} className="mkt-inline-link">
                Connect with Stripe
              </Link>{" "}
              to enable instant Buy Now.
            </>
          }
          error={errors.sellerEmail}
        >
          <input
            id={id("email")} name="sellerEmail" type="email" autoComplete="email"
            required className="mkt-input" placeholder="you@campus.edu"
            value={draft.sellerEmail} aria-invalid={Boolean(errors.sellerEmail)} aria-describedby={id("email-h")}
            onChange={(e) => onTextChange("sellerEmail", e.target.value)}
          />
        </FormField>
      </div>

      <FormField id={id("desc")} label="Description" helpId={id("desc-h")} hint="Clear pickup details save back-and-forth emails." error={errors.description}>
        <textarea
          id={id("desc")} name="description" required rows={4}
          className="mkt-textarea"
          placeholder="Mention age, defects, accessories included, and preferred campus pickup spot."
          value={draft.description} aria-invalid={Boolean(errors.description)} aria-describedby={id("desc-h")}
          onChange={(e) => onTextChange("description", e.target.value)}
        />
      </FormField>
    </>
  );
}
