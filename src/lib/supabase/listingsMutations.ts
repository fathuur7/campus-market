import {
  LISTING_CONDITIONS,
  MARKETPLACE_CATEGORIES,
  REPORT_REASONS,
} from "@/constants/categories";
import {
  isValidListingImageUrl,
  parseMarketplaceListing,
  UUID_PATTERN,
} from "@/lib/marketplace/parseListing";
import { ensureAnonymousSession } from "@/lib/supabase/authSession";
import { requireSupabase } from "@/lib/supabase/client";
import type {
  CreateListingInput,
  ListingStatus,
  MarketplaceListing,
  ReportReason,
} from "@/types/marketplace";

const VALID_CATEGORIES = new Set<string>(MARKETPLACE_CATEGORIES.map((c) => c.id));
const VALID_CONDITIONS = new Set<string>(LISTING_CONDITIONS.map((c) => c.value));
const VALID_REASONS = new Set<string>(REPORT_REASONS.map((r) => r.value));
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function normalizeRpcType(
  listingType: CreateListingInput["listingType"],
): "item" | "vehicle" | "rental" | "free" {
  if (listingType === "housing" || listingType === "rental") return "rental";
  if (listingType === "vehicle" || listingType === "free") return listingType;
  return "item";
}

function parseSingleListing(data: unknown, supabaseUrl: string, userId: string): MarketplaceListing {
  const row: unknown = Array.isArray(data) ? data[0] : data;
  const parsed = parseMarketplaceListing(row, { supabaseUrl, currentUserId: userId });
  if (parsed === null) throw new Error("Server returned an unexpected listing response.");
  return parsed;
}

export async function createMarketplaceListing(
  input: CreateListingInput,
): Promise<MarketplaceListing> {
  const title = input.title.trim();
  const description = input.description.trim();
  const location = input.location.trim();
  const sellerName = input.sellerName.trim();
  const sellerEmail = input.sellerEmail.trim();
  const imageUrl = input.imageUrl.trim();
  const rpcType = normalizeRpcType(input.listingType);
  const price = rpcType === "free" ? 0 : Math.round(input.price * 100) / 100;

  if (title.length < 3 || title.length > 120) throw new Error("Title must be between 3 and 120 characters.");
  if (description.length > 2000) throw new Error("Description must be 2000 characters or fewer.");
  if (!Number.isFinite(price) || price < 0 || price > 999999.99) throw new Error("Price must be between $0 and $999,999.99.");
  if (!VALID_CATEGORIES.has(input.category)) throw new Error("Choose a valid marketplace category.");
  if (!VALID_CONDITIONS.has(input.condition)) throw new Error("Choose a valid item condition.");
  if (location.length < 2 || location.length > 100) throw new Error("Location must be between 2 and 100 characters.");
  if (sellerName.length < 1 || sellerName.length > 80) throw new Error("Seller name must be between 1 and 80 characters.");
  if (sellerEmail.length > 254 || !EMAIL_RE.test(sellerEmail)) throw new Error("Enter a valid contact email address.");

  const { supabase, supabaseUrl } = requireSupabase();
  if (!isValidListingImageUrl(imageUrl, { allowSeedPath: false, supabaseUrl })) {
    throw new Error("Upload a listing photo before publishing.");
  }

  const userId = await ensureAnonymousSession();
  const { data, error } = await supabase.rpc("create_marketplace_listing", {
    p_title: title,
    p_description: description,
    p_price: price,
    p_category: input.category,
    p_condition: input.condition,
    p_listing_type: rpcType,
    p_location: location,
    p_seller_name: sellerName,
    p_seller_email: sellerEmail,
    p_image_url: imageUrl,
  });

  if (error) throw new Error(error.message || "Could not publish your listing.");
  return parseSingleListing(data, supabaseUrl, userId);
}

export async function updateListingStatus(
  listingId: string,
  status: ListingStatus,
): Promise<MarketplaceListing> {
  const trimmedId = listingId.trim();
  if (!UUID_PATTERN.test(trimmedId)) throw new Error("Invalid listing identifier.");
  if (status !== "available" && status !== "sold") throw new Error("Invalid listing status.");

  const { supabase, supabaseUrl } = requireSupabase();
  const userId = await ensureAnonymousSession();
  const { data, error } = await supabase.rpc("update_listing_status", {
    p_listing_id: trimmedId,
    p_status: status,
  });

  if (error) throw new Error(error.message || "Could not update listing status.");
  return parseSingleListing(data, supabaseUrl, userId);
}

export async function deleteMarketplaceListing(listingId: string): Promise<string> {
  const trimmedId = listingId.trim();
  if (!UUID_PATTERN.test(trimmedId)) throw new Error("Invalid listing identifier.");

  const { supabase } = requireSupabase();
  await ensureAnonymousSession();
  const { data, error } = await supabase.rpc("delete_marketplace_listing", {
    p_listing_id: trimmedId,
  });

  if (error) throw new Error(error.message || "Could not delete this listing.");
  const deletedId: unknown = Array.isArray(data) ? data[0] : data;
  if (typeof deletedId !== "string" || !UUID_PATTERN.test(deletedId.trim())) {
    throw new Error("Server returned an unexpected delete response.");
  }
  return deletedId.trim();
}

export async function reportMarketplaceListing(
  listingId: string,
  reason: ReportReason,
  details: string = "",
): Promise<string> {
  const trimmedId = listingId.trim();
  if (!UUID_PATTERN.test(trimmedId)) throw new Error("Invalid listing identifier.");
  if (!VALID_REASONS.has(reason)) throw new Error("Select a valid report reason.");
  const trimmedDetails = details.trim();
  if (trimmedDetails.length > 500) throw new Error("Report details must be 500 characters or fewer.");

  const { supabase } = requireSupabase();
  await ensureAnonymousSession();
  const { data, error } = await supabase.rpc("report_marketplace_listing", {
    p_listing_id: trimmedId,
    p_reason: reason,
    p_details: trimmedDetails,
  });

  if (error) throw new Error(error.message || "Could not submit your report.");
  const reportId: unknown = Array.isArray(data) ? data[0] : data;
  if (typeof reportId !== "string" || !reportId.trim()) {
    throw new Error("Server returned an unexpected report response.");
  }
  return reportId.trim();
}
