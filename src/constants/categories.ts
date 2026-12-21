import type {
  ListingCategory,
  ListingCondition,
  ListingSort,
  ListingType,
  ReportReason,
} from "@/types/marketplace";

export type CategoryIconKey =
  | "laptop"
  | "car"
  | "bike"
  | "lamp"
  | "shirt"
  | "music"
  | "briefcase"
  | "camera"
  | "book"
  | "gift";

export interface MarketplaceCategoryMeta {
  id: ListingCategory;
  label: ListingCategory;
  slug: string;
  icon: CategoryIconKey;
}

export const MARKETPLACE_CATEGORIES: readonly MarketplaceCategoryMeta[] = [
  { id: "Electronics", label: "Electronics", slug: "electronics", icon: "laptop" },
  { id: "Vehicles", label: "Vehicles", slug: "vehicles", icon: "car" },
  { id: "Sporting Goods", label: "Sporting Goods", slug: "sporting-goods", icon: "bike" },
  { id: "Home Goods", label: "Home Goods", slug: "home-goods", icon: "lamp" },
  { id: "Apparel", label: "Apparel", slug: "apparel", icon: "shirt" },
  { id: "Musical Instruments", label: "Musical Instruments", slug: "musical-instruments", icon: "music" },
  { id: "Office Supplies", label: "Office Supplies", slug: "office-supplies", icon: "briefcase" },
  { id: "Hobbies", label: "Hobbies", slug: "hobbies", icon: "camera" },
  { id: "Books & Study", label: "Books & Study", slug: "books-study", icon: "book" },
  { id: "Free Stuff", label: "Free Stuff", slug: "free-stuff", icon: "gift" },
];

export interface ListingConditionOption {
  value: ListingCondition;
  label: string;
  hint: string;
}

export const LISTING_CONDITIONS: readonly ListingConditionOption[] = [
  { value: "New", label: "New", hint: "Unopened or unused with original parts" },
  { value: "Used - Like New", label: "Used - Like New", hint: "Lightly handled with no visible wear" },
  { value: "Used - Good", label: "Used - Good", hint: "Minor signs of normal use, works as expected" },
  { value: "Used - Fair", label: "Used - Fair", hint: "Visible cosmetic wear, functional for daily use" },
];

export interface ListingTypeOption {
  value: ListingType;
  label: string;
  description: string;
  defaultCategory: ListingCategory;
}

export const LISTING_TYPES: readonly ListingTypeOption[] = [
  {
    value: "item",
    label: "Item for sale",
    description: "Textbooks, electronics, furniture, instruments, and everyday campus gear.",
    defaultCategory: "Electronics",
  },
  {
    value: "vehicle",
    label: "Vehicle for sale",
    description: "Commuter bicycles, scooters, mopeds, and student parking passes.",
    defaultCategory: "Vehicles",
  },
  {
    value: "housing",
    label: "Room or sublet",
    description: "Short-term subleases, shared rooms near campus, and studio openings.",
    defaultCategory: "Home Goods",
  },
];

export interface ListingSortOption {
  value: ListingSort;
  label: string;
}

export const LISTING_SORT_OPTIONS: readonly ListingSortOption[] = [
  { value: "newest", label: "Newest listed" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "title-asc", label: "Title: A to Z" },
];

export const QUICK_INQUIRY_TEMPLATES: readonly string[] = [
  "Hi, is this still available?",
  "Can we meet on campus today to take a look?",
  "Is the price firm or open to a small offer?",
];

export const DEFAULT_PAGE_SIZE = 8;

export const PAGE_SIZE_OPTIONS = [8, 12, 16] as const;

export interface ReportReasonOption {
  value: ReportReason;
  label: string;
}

export const REPORT_REASONS: readonly ReportReasonOption[] = [
  { value: "spam", label: "Spam or duplicate" },
  { value: "prohibited", label: "Prohibited item" },
  { value: "already_sold", label: "Already sold or unresponsive" },
  { value: "suspicious_price", label: "Suspicious price" },
];
