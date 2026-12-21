import { LISTING_CONDITIONS, MARKETPLACE_CATEGORIES } from "@/constants/categories";
import type {
  ListingCategory,
  ListingCondition,
  ListingStatus,
  ListingType,
  MarketplaceListing,
  SellerInboxMessage,
} from "@/types/marketplace";

const VALID_CATEGORIES = new Set<string>(MARKETPLACE_CATEGORIES.map((c) => c.id));
const VALID_CONDITIONS = new Set<string>(LISTING_CONDITIONS.map((c) => c.value));
const VALID_TYPES = new Set<string>(["item", "vehicle", "housing", "rental", "free"]);
const SEED_IMAGE_RE = /^\/images\/listings\/[A-Za-z0-9._-]+$/;
const STORAGE_PATH_RE = /^[A-Za-z0-9._-][A-Za-z0-9._/-]*$/;
const DEFAULT_ORIGIN = "https://mznackmicywttnghijfc.supabase.co";

export const LISTING_IMAGES_BUCKET = "listing-images";
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readStr(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readNum(raw: unknown): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "string" && raw.trim()) return Number(raw.trim());
  return Number.NaN;
}

function parsePrice(raw: unknown): number | null {
  const num = readNum(raw);
  return Number.isFinite(num) && num >= 0 && num <= 999999.99
    ? Math.round(num * 100) / 100
    : null;
}

function parseCount(raw: unknown): number {
  const num = readNum(raw);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
}

function resolveOrigin(supabaseUrl?: string): string {
  const raw = (supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? DEFAULT_ORIGIN).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.origin;
  } catch {
    return DEFAULT_ORIGIN;
  }
  return DEFAULT_ORIGIN;
}

export function isValidListingImageUrl(
  url: string | null | undefined,
  options?: { allowSeedPath?: boolean; supabaseUrl?: string },
): boolean {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || url !== trimmed || trimmed.includes("..")) return false;
  if (options?.allowSeedPath !== false && SEED_IMAGE_RE.test(trimmed)) return true;
  const prefix = `${resolveOrigin(options?.supabaseUrl)}/storage/v1/object/public/${LISTING_IMAGES_BUCKET}/`;
  if (!trimmed.startsWith(prefix)) return false;
  const objectPath = trimmed.slice(prefix.length);
  return STORAGE_PATH_RE.test(objectPath) && !objectPath.includes("//");
}

export function parseMarketplaceListing(
  row: unknown,
  options?: { supabaseUrl?: string; currentUserId?: string | null },
): MarketplaceListing | null {
  if (!isRecord(row)) return null;

  const id = readStr(row.id);
  const title = readStr(row.title);
  const price = parsePrice(row.price);
  const category = readStr(row.category);
  const condition = readStr(row.condition);
  const location = readStr(row.location);
  const imageUrl = readStr(row.image_url ?? row.imageUrl);
  const sellerName = readStr(row.seller_name ?? row.sellerName);
  const sellerEmail = readStr(row.seller_email ?? row.sellerEmail);
  const createdAt = readStr(row.created_at ?? row.createdAt);

  if (
    !id || !title || price === null || !category || !condition ||
    !location || !imageUrl || !sellerName || !sellerEmail || !createdAt ||
    !VALID_CATEGORIES.has(category) || !VALID_CONDITIONS.has(condition) ||
    !Number.isFinite(Date.parse(createdAt)) ||
    !isValidListingImageUrl(imageUrl, { allowSeedPath: true, supabaseUrl: options?.supabaseUrl })
  ) {
    return null;
  }

  const rawType = readStr(row.listing_type ?? row.listingType)?.toLowerCase() ?? "item";
  const listingType: ListingType = VALID_TYPES.has(rawType) ? (rawType as ListingType) : "item";
  const status: ListingStatus = readStr(row.status)?.toLowerCase() === "sold" ? "sold" : "available";
  const ownerId = readStr(row.owner_id);
  const currentUserId = options?.currentUserId ?? null;

  return {
    id, title, price,
    category: category as ListingCategory,
    condition: condition as ListingCondition,
    listingType, location,
    campusArea: readStr(row.campus_area ?? row.campusArea) ?? "",
    description: typeof row.description === "string" ? row.description : "",
    imageUrl,
    imageAlt: readStr(row.image_alt ?? row.imageAlt) ?? title,
    sellerName, sellerEmail,
    sellerDepartment: readStr(row.seller_department ?? row.sellerDepartment) ?? "Campus Seller",
    createdAt,
    pickupNote: readStr(row.pickup_note ?? row.pickupNote) ?? undefined,
    status,
    inquiry_count: parseCount(row.inquiry_count),
    owner_id: ownerId,
    is_mine: currentUserId ? ownerId === currentUserId : undefined,
  };
}

function extractJoinedTitle(field: unknown): string | null {
  if (Array.isArray(field)) return isRecord(field[0]) ? readStr(field[0].title) : null;
  return isRecord(field) ? readStr(field.title) : null;
}

export function parseSellerMessage(
  row: unknown,
  fallbackListingTitle?: string,
): SellerInboxMessage | null {
  if (!isRecord(row)) return null;

  const id = readStr(row.id);
  const listingId = readStr(row.listing_id ?? row.listingId);
  const buyerUserId = readStr(row.buyer_user_id ?? row.buyerUserId);
  const buyerName = readStr(row.buyer_name ?? row.buyerName);
  const buyerEmail = readStr(row.buyer_email ?? row.buyerEmail);
  const sellerEmail = readStr(row.seller_email ?? row.sellerEmail);
  const message = readStr(row.message);
  const createdAt = readStr(row.created_at ?? row.createdAt);

  if (
    !id || !listingId || !buyerUserId || !buyerName || !buyerEmail ||
    !sellerEmail || !message || !createdAt || !Number.isFinite(Date.parse(createdAt))
  ) {
    return null;
  }

  const listingTitle =
    readStr(row.listing_title ?? row.listingTitle) ??
    extractJoinedTitle(row.listings) ??
    readStr(fallbackListingTitle) ??
    "Marketplace listing";

  return {
    id, listingId, listingTitle,
    listingOwnerId: readStr(row.listing_owner_id ?? row.listingOwnerId),
    buyerUserId, buyerName, buyerEmail, sellerEmail, message, createdAt,
  };
}
