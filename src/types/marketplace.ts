export type ListingCategory =
  | "Electronics"
  | "Vehicles"
  | "Sporting Goods"
  | "Home Goods"
  | "Apparel"
  | "Musical Instruments"
  | "Office Supplies"
  | "Hobbies"
  | "Books & Study"
  | "Free Stuff";

export type CategoryFilter = "All" | ListingCategory;

export type ListingCondition =
  | "New"
  | "Used - Like New"
  | "Used - Good"
  | "Used - Fair";

export type ListingType = "item" | "vehicle" | "housing" | "rental" | "free";

export type ListingSort =
  | "newest"
  | "price-asc"
  | "price-desc"
  | "title-asc";

export type ListingViewMode = "grid" | "list";

export type ListingStatus = "available" | "sold";

export type ReportReason =
  | "spam"
  | "prohibited"
  | "already_sold"
  | "suspicious_price";

export interface MarketplaceListing {
  id: string;
  title: string;
  price: number;
  category: ListingCategory;
  condition: ListingCondition;
  listingType: ListingType;
  location: string;
  campusArea: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  sellerName: string;
  sellerEmail: string;
  sellerDepartment: string;
  createdAt: string;
  pickupNote?: string;
  status: ListingStatus;
  inquiry_count: number;
  owner_id?: string | null;
  is_mine?: boolean;
}

export interface ListingFilterOptions {
  category?: CategoryFilter;
  query?: string;
  minPrice?: number | string | null;
  maxPrice?: number | string | null;
  condition?: ListingCondition | "all";
  location?: string | "all";
  sellerEmail?: string;
  hideSold?: boolean;
  savedOnly?: boolean;
  savedIds?: ReadonlySet<string>;
  buyNowOnly?: boolean;
  readySellerEmails?: ReadonlySet<string>;
  sort?: ListingSort;
}

export interface PaginatedResult<T> {
  items: T[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
  startIndex: number;
  endIndex: number;
}

export interface SampleInquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  buyerName: string;
  buyerEmail: string;
  message: string;
  createdAt: string;
}

export interface ListingDraft {
  listingType: ListingType;
  title: string;
  price: string;
  category: ListingCategory;
  condition: ListingCondition;
  location: string;
  campusArea: string;
  description: string;
  sellerName: string;
  sellerEmail: string;
  imageUrl: string;
}

export interface SellerMessageDraft {
  listingId: string;
  buyerName: string;
  buyerEmail: string;
  message: string;
}

export interface CreateListingInput {
  title: string;
  description: string;
  price: number;
  category: ListingCategory;
  condition: ListingCondition;
  listingType: ListingType;
  location: string;
  sellerName: string;
  sellerEmail: string;
  imageUrl: string;
}

export type EmailDeliveryStatus =
  | "sent"
  | "sandbox_restricted"
  | "failed"
  | "skipped";

export interface EmailDeliveryResult {
  status: EmailDeliveryStatus;
  id?: string;
  note: string;
}

export interface SellerInboxMessage {
  id: string;
  listingId: string;
  listingTitle: string;
  listingOwnerId: string | null;
  buyerUserId: string;
  buyerName: string;
  buyerEmail: string;
  sellerEmail: string;
  message: string;
  createdAt: string;
}

export interface SendMessageResult {
  ok: true;
  saved: true;
  message: SellerInboxMessage;
  email: EmailDeliveryResult;
}

export interface CatalogFacetCounts {
  categoryCounts: Record<CategoryFilter, number>;
  locations: string[];
  spotlightListing: MarketplaceListing | null;
  sellerNames: Record<string, string>;
  totalCount: number;
}
