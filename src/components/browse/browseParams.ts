import {
  DEFAULT_PAGE_SIZE,
  LISTING_CONDITIONS,
  LISTING_SORT_OPTIONS,
  MARKETPLACE_CATEGORIES,
  PAGE_SIZE_OPTIONS,
} from "@/constants/categories";
import type {
  CategoryFilter,
  ListingCondition,
  ListingSort,
  ListingViewMode,
} from "@/types/marketplace";

const VALID_SORTS = new Set<ListingSort>(
  LISTING_SORT_OPTIONS.map((option) => option.value),
);
const VALID_CONDITIONS = new Set<ListingCondition>(
  LISTING_CONDITIONS.map((option) => option.value),
);
const VALID_PAGE_SIZES = new Set<number>(PAGE_SIZE_OPTIONS);

const PAGE_RESET_KEYS = new Set([
  "category",
  "q",
  "min",
  "max",
  "condition",
  "location",
  "seller",
  "hideSold",
  "saved",
  "buyNow",
  "sort",
  "size",
]);

export function parseCategoryParam(raw: string | null): CategoryFilter {
  if (!raw) return "All";
  const normalized = raw.trim().toLowerCase();
  const match = MARKETPLACE_CATEGORIES.find(
    (item) =>
      item.id.toLowerCase() === normalized ||
      item.slug.toLowerCase() === normalized,
  );
  return match ? match.id : "All";
}

export function parseConditionParam(
  raw: string | null,
): ListingCondition | "all" {
  if (!raw) return "all";
  const trimmed = raw.trim();
  if (VALID_CONDITIONS.has(trimmed as ListingCondition)) {
    return trimmed as ListingCondition;
  }
  return "all";
}

export function parseLocationParam(
  raw: string | null,
  validLocations?: readonly string[],
): string | "all" {
  if (!raw) return "all";
  const trimmed = raw.trim();
  const normalized = trimmed.toLowerCase();
  if (!trimmed || normalized === "all" || trimmed.length > 80) return "all";
  if (validLocations && validLocations.length > 0) {
    const match = validLocations.find((loc) => loc.toLowerCase() === normalized);
    return match ?? "all";
  }
  return trimmed;
}

export function parseSellerParam(raw: string | null): string {
  return raw ? raw.trim() : "";
}

export function resolveSellerLabel(
  sellerEmail: string,
  sellerNames: Readonly<Record<string, string>>,
): string {
  const trimmed = sellerEmail.trim();
  if (!trimmed) return "";
  return sellerNames[trimmed.toLowerCase()] ?? trimmed;
}

export function parseFlagParam(raw: string | null): boolean {
  return raw === "1" || raw === "true";
}

export function parseSortParam(raw: string | null): ListingSort {
  if (raw && VALID_SORTS.has(raw as ListingSort)) return raw as ListingSort;
  return "newest";
}

export function parseViewParam(raw: string | null): ListingViewMode {
  return raw === "list" ? "list" : "grid";
}

export function parsePageParam(raw: string | null): number {
  if (!raw) return 1;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

export function parsePageSizeParam(raw: string | null): number {
  if (!raw) return DEFAULT_PAGE_SIZE;
  const parsed = Number.parseInt(raw, 10);
  return VALID_PAGE_SIZES.has(parsed) ? parsed : DEFAULT_PAGE_SIZE;
}

export function countActiveDrawerFilters(filters: {
  minPrice: string;
  maxPrice: string;
  condition: ListingCondition | "all";
  location: string | "all";
  hideSold: boolean;
}): number {
  let count = 0;
  if (filters.minPrice.trim() || filters.maxPrice.trim()) count += 1;
  if (filters.condition !== "all") count += 1;
  if (filters.location !== "all") count += 1;
  if (filters.hideSold) count += 1;
  return count;
}

export function buildPatchedBrowseUrl(
  currentSearch: string,
  patch: Record<string, string | null>,
): string {
  const params = new URLSearchParams(currentSearch);
  let shouldResetPage = false;

  for (const [key, value] of Object.entries(patch)) {
    if (PAGE_RESET_KEYS.has(key)) shouldResetPage = true;
    const cleaned = value?.trim() ?? "";
    const isDefault =
      !cleaned ||
      (key === "category" && cleaned === "All") ||
      (key === "condition" && cleaned === "all") ||
      (key === "location" && cleaned === "all") ||
      (key === "hideSold" && cleaned !== "1") ||
      (key === "saved" && cleaned !== "1") ||
      (key === "buyNow" && cleaned !== "1") ||
      (key === "sort" && cleaned === "newest") ||
      (key === "view" && cleaned === "grid") ||
      (key === "page" && cleaned === "1") ||
      (key === "size" && cleaned === String(DEFAULT_PAGE_SIZE));
    if (isDefault) {
      params.delete(key);
    } else {
      params.set(key, cleaned);
    }
  }

  if (shouldResetPage && !Object.prototype.hasOwnProperty.call(patch, "page")) {
    params.delete("page");
  }

  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}
