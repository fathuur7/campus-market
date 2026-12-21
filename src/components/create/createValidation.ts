import { LISTING_TYPES } from "@/constants/categories";
import type {
  ListingCategory,
  ListingDraft,
  ListingType,
} from "@/types/marketplace";

export type ListingTypeChoice = "item" | "vehicle" | "housing" | "free";

export interface CreateTypeOption {
  key: ListingTypeChoice;
  listingType: ListingType;
  label: string;
  description: string;
  defaultCategory: ListingCategory;
  defaultPrice?: string;
}

export const CREATE_TYPE_OPTIONS: readonly CreateTypeOption[] = [
  ...LISTING_TYPES.map((option) => ({
    key: option.value as ListingTypeChoice,
    listingType: option.value,
    label: option.label,
    description: option.description,
    defaultCategory: option.defaultCategory,
  })),
  {
    key: "free",
    listingType: "free",
    label: "Free stuff",
    description:
      "Pass along textbooks, desk gear, or supplies to another student at no cost.",
    defaultCategory: "Free Stuff",
    defaultPrice: "0",
  },
];

export const INITIAL_LISTING_DRAFT: ListingDraft = {
  listingType: "item",
  title: "",
  price: "",
  category: "Electronics",
  condition: "Used - Like New",
  location: "",
  campusArea: "",
  description: "",
  sellerName: "",
  sellerEmail: "",
  imageUrl: "",
};

export const SAMPLE_FILL_DRAFT: ListingDraft = {
  listingType: "item",
  title: "Sony ZV-E10 Vlogging Camera Kit",
  price: "420",
  category: "Electronics",
  condition: "Used - Like New",
  location: "Sukolilo, Surabaya",
  campusArea: "ITS Central Library",
  description:
    "Compact APS-C mirrorless camera with 16-50mm power zoom lens, windscreen, and two NP-FW50 batteries. Used for one semester of student video projects with clean sensor and flip screen. Happy to test autofocus and recording in person at ITS Central Library.",
  sellerName: "Nur Fathur Rachman",
  sellerEmail: "nurfathurrachman09@gmail.com",
  imageUrl: "",
};

export type CreateFormField =
  | "title"
  | "price"
  | "location"
  | "sellerName"
  | "sellerEmail"
  | "description";

export type CreateFormErrors = Partial<Record<CreateFormField, string>>;

export const CREATE_ERROR_ORDER: readonly CreateFormField[] = [
  "title",
  "price",
  "location",
  "sellerName",
  "sellerEmail",
  "description",
];

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function validateListingDraft(draft: ListingDraft): CreateFormErrors {
  const errors: CreateFormErrors = {};

  const title = draft.title.trim();
  if (title.length < 3 || title.length > 120) {
    errors.title = "Enter a title between 3 and 120 characters.";
  }

  const rawPrice = draft.price.trim();
  const parsedPrice = Number(rawPrice);
  if (!rawPrice) {
    errors.price = "Enter a price in USD, or 0 for free items.";
  } else if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    errors.price = "Price must be zero or a positive number.";
  } else if (parsedPrice > 999999.99) {
    errors.price = "Enter a price up to $999,999.99.";
  }

  const location = draft.location.trim();
  if (location.length < 2 || location.length > 100) {
    errors.location = "Enter a neighborhood or campus area (2 to 100 characters).";
  }

  const sellerName = draft.sellerName.trim();
  if (sellerName.length < 1 || sellerName.length > 80) {
    errors.sellerName = "Enter your name (up to 80 characters).";
  }

  const email = draft.sellerEmail.trim();
  if (!email) {
    errors.sellerEmail = "Enter a contact email for buyer inquiries.";
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.sellerEmail = "Enter a valid email address.";
  }

  const description = draft.description.trim();
  if (!description) {
    errors.description = "Add details on condition, included items, and pickup.";
  } else if (description.length > 2000) {
    errors.description = "Description must be 2000 characters or fewer.";
  }

  return errors;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
