import { MARKETPLACE_CATEGORIES } from "@/constants/categories";
import type {
  CategoryFilter,
  ListingFilterOptions,
  ListingSort,
  MarketplaceListing,
} from "@/types/marketplace";

const WHOLE_DOLLAR_FMT = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const CENTS_DOLLAR_FMT = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SHORT_DATE_FMT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function formatPrice(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "Free";
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded)
    ? WHOLE_DOLLAR_FMT.format(rounded)
    : CENTS_DOLLAR_FMT.format(rounded);
}

export function formatPriceInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "$0";
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return "$0";
  return formatPrice(parsed);
}

export function formatListedAge(iso: string, now: Date = new Date()): string {
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return "Recently";
  const diffMs = now.getTime() - timestamp;
  if (diffMs < 60_000) return "Just now";
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return SHORT_DATE_FMT.format(new Date(timestamp));
}

function parseOptionalPrice(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function getShortLocation(location: string): string {
  const trimmed = location.trim();
  if (!trimmed) return "";
  const parts = trimmed.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length > 1) return parts[parts.length - 1];
  return trimmed.replace(/^(?:downtown|north|south|east|west|central)\s+/i, "").trim();
}

export function extractLocations(listings: readonly MarketplaceListing[]): string[] {
  const seen = new Map<string, string>();
  for (const item of listings) {
    const label = getShortLocation(item.location);
    if (!label) continue;
    const key = label.toLowerCase();
    if (!seen.has(key)) seen.set(key, label);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

function compareListings(a: MarketplaceListing, b: MarketplaceListing, sort: ListingSort): number {
  const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
  if (sort === "price-asc") return a.price - b.price || timeDiff;
  if (sort === "price-desc") return b.price - a.price || timeDiff;
  if (sort === "title-asc") return a.title.localeCompare(b.title) || timeDiff;
  return timeDiff;
}

export function filterAndSortListings(
  listings: readonly MarketplaceListing[],
  options: ListingFilterOptions = {},
): MarketplaceListing[] {
  const category = options.category ?? "All";
  const query = (options.query ?? "").trim().toLowerCase();
  const minPrice = parseOptionalPrice(options.minPrice);
  const maxPrice = parseOptionalPrice(options.maxPrice);
  const condition = options.condition ?? "all";
  const location = (options.location ?? "all").trim();
  const locationLower = location.toLowerCase();
  const sellerEmail = (options.sellerEmail ?? "").trim().toLowerCase();
  const hideSold = options.hideSold === true;
  const savedOnly = options.savedOnly === true;
  const savedIds = options.savedIds;
  const sort: ListingSort = options.sort ?? "newest";

  const filtered = listings.filter((item) => {
    if (category !== "All" && item.category !== category) return false;
    if (condition !== "all" && item.condition !== condition) return false;
    if (sellerEmail && item.sellerEmail.trim().toLowerCase() !== sellerEmail) return false;
    if (hideSold && item.status === "sold") return false;
    if (savedOnly && (!savedIds || !savedIds.has(item.id))) return false;
    if (minPrice !== null && item.price < minPrice) return false;
    if (maxPrice !== null && item.price > maxPrice) return false;
    if (locationLower !== "all" && locationLower.length > 0) {
      const shortLoc = getShortLocation(item.location).toLowerCase();
      const fullLoc = item.location.trim().toLowerCase();
      const areaLoc = item.campusArea.trim().toLowerCase();
      if (shortLoc !== locationLower && fullLoc !== locationLower && areaLoc !== locationLower) {
        return false;
      }
    }
    if (!query) return true;
    const haystack = [
      item.title, item.description, item.category, item.condition,
      item.location, item.campusArea, item.sellerName,
    ].join(" ").toLowerCase();
    return haystack.includes(query);
  });

  return [...filtered].sort((a, b) => compareListings(a, b, sort));
}

export function countByCategory(
  listings: readonly MarketplaceListing[],
): Record<CategoryFilter, number> {
  const counts = { All: listings.length } as Record<CategoryFilter, number>;
  for (const cat of MARKETPLACE_CATEGORIES) {
    counts[cat.id] = 0;
  }
  for (const item of listings) {
    counts[item.category] = (counts[item.category] ?? 0) + 1;
  }
  return counts;
}

export function countBySeller(
  listings: readonly MarketplaceListing[],
  sellerEmail: string,
): number {
  const target = sellerEmail.trim().toLowerCase();
  if (!target) return 0;
  let count = 0;
  for (const item of listings) {
    if (item.sellerEmail.trim().toLowerCase() === target) count += 1;
  }
  return count;
}

export function getFirstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/).filter(Boolean)[0];
  return first ?? "Seller";
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
