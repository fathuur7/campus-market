import { DEFAULT_PAGE_SIZE, MARKETPLACE_CATEGORIES } from "@/constants/categories";
import { getShortLocation } from "@/lib/marketplace/formatters";
import { parseMarketplaceListing, UUID_PATTERN } from "@/lib/marketplace/parseListing";
import { requireSupabase } from "@/lib/supabase/client";
import type {
  CatalogFacetCounts, CategoryFilter, ListingFilterOptions,
  ListingSort, MarketplaceListing, PaginatedResult,
} from "@/types/marketplace";

const LISTING_COLUMNS =
  "id, title, description, price, category, condition, listing_type, location, seller_name, seller_email, image_url, status, inquiry_count, owner_id, created_at, updated_at";

const escapeLike = (v: string) => v.replace(/[\\%_]/g, "\\$&");
const sanitizeSearch = (raw: string) =>
  escapeLike(raw.trim().replace(/[(),*"]/g, " ").replace(/\s+/g, " ").trim());

function parseOptionalPrice(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? v : null;
  const trimmed = v.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseRows(rows: unknown, supabaseUrl: string, currentUserId?: string | null): MarketplaceListing[] {
  if (!Array.isArray(rows)) return [];
  const parsed: MarketplaceListing[] = [];
  for (const row of rows) {
    const item = parseMarketplaceListing(row, { supabaseUrl, currentUserId });
    if (item !== null) parsed.push(item);
  }
  return parsed;
}

function buildFilteredQuery(
  supabase: ReturnType<typeof requireSupabase>["supabase"],
  options: ListingFilterOptions,
  validSavedIds: string[] | null,
) {
  let q = supabase.from("listings").select(LISTING_COLUMNS, { count: "exact" });
  if (options.category && options.category !== "All") q = q.eq("category", options.category);
  if (options.condition && options.condition !== "all") q = q.eq("condition", options.condition);
  if (options.hideSold) q = q.eq("status", "available");
  if (options.sellerEmail?.trim()) q = q.ilike("seller_email", escapeLike(options.sellerEmail.trim()));

  const minPrice = parseOptionalPrice(options.minPrice);
  const maxPrice = parseOptionalPrice(options.maxPrice);
  if (minPrice !== null) q = q.gte("price", minPrice);
  if (maxPrice !== null) q = q.lte("price", maxPrice);

  const loc = options.location?.trim();
  if (loc && loc.toLowerCase() !== "all") q = q.ilike("location", `%${escapeLike(loc)}%`);
  if (validSavedIds !== null) q = q.in("id", validSavedIds);

  const term = options.query ? sanitizeSearch(options.query) : "";
  if (term) {
    const pat = `%${term}%`;
    q = q.or(`title.ilike.${pat},description.ilike.${pat},category.ilike.${pat},location.ilike.${pat},seller_name.ilike.${pat}`);
  }

  const sort: ListingSort = options.sort ?? "newest";
  if (sort === "price-asc") q = q.order("price", { ascending: true });
  else if (sort === "price-desc") q = q.order("price", { ascending: false });
  else if (sort === "title-asc") q = q.order("title", { ascending: true });
  return q.order("created_at", { ascending: false }).order("id", { ascending: false });
}

export async function fetchPaginatedListings(
  options: ListingFilterOptions & { page: number; pageSize: number },
): Promise<PaginatedResult<MarketplaceListing>> {
  const safePageSize = Number.isFinite(options.pageSize) && options.pageSize >= 1
    ? Math.min(48, Math.floor(options.pageSize)) : DEFAULT_PAGE_SIZE;
  const requestedPage = Number.isFinite(options.page) && options.page >= 1 ? Math.floor(options.page) : 1;

  let validSavedIds: string[] | null = null;
  if (options.savedOnly) {
    validSavedIds = [...(options.savedIds ?? [])].filter((id) => UUID_PATTERN.test(id));
    if (validSavedIds.length === 0) {
      return { items: [], totalItems: 0, totalPages: 1, currentPage: 1, pageSize: safePageSize, startIndex: 0, endIndex: 0 };
    }
  }

  const { supabase, supabaseUrl } = requireSupabase();
  const from = (requestedPage - 1) * safePageSize;
  const initial = await buildFilteredQuery(supabase, options, validSavedIds).range(from, from + safePageSize - 1);
  if (initial.error) throw new Error(initial.error.message || "Could not load marketplace listings.");

  const totalItems = typeof initial.count === "number" && Number.isFinite(initial.count) ? Math.max(0, initial.count) : 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(totalPages, requestedPage);
  let rawRows: unknown = initial.data;

  if (totalItems > 0 && requestedPage > totalPages) {
    const clampedFrom = (currentPage - 1) * safePageSize;
    const retry = await buildFilteredQuery(supabase, options, validSavedIds).range(clampedFrom, clampedFrom + safePageSize - 1);
    if (retry.error) throw new Error(retry.error.message || "Could not load marketplace listings.");
    rawRows = retry.data;
  }

  const items = parseRows(rawRows, supabaseUrl);
  const offset = (currentPage - 1) * safePageSize;
  return {
    items, totalItems, totalPages, currentPage, pageSize: safePageSize,
    startIndex: totalItems === 0 || items.length === 0 ? 0 : offset + 1,
    endIndex: totalItems === 0 || items.length === 0 ? 0 : offset + items.length,
  };
}

export async function fetchCatalogFacets(): Promise<CatalogFacetCounts> {
  const { supabase, supabaseUrl } = requireSupabase();
  const [metaRes, spotlightRes] = await Promise.all([
    supabase.from("listings").select("category, location, status, seller_email, seller_name").limit(1000),
    supabase.from("listings").select(LISTING_COLUMNS).order("status", { ascending: true }).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1),
  ]);
  if (metaRes.error) throw new Error(metaRes.error.message || "Could not load catalog filters.");
  if (spotlightRes.error) throw new Error(spotlightRes.error.message || "Could not load featured listing.");

  const categoryCounts = { All: 0 } as Record<CategoryFilter, number>;
  for (const cat of MARKETPLACE_CATEGORIES) categoryCounts[cat.id] = 0;
  const locationMap = new Map<string, string>();
  const sellerNames: Record<string, string> = {};

  for (const row of Array.isArray(metaRes.data) ? metaRes.data : []) {
    categoryCounts.All += 1;
    const cat = typeof row.category === "string" ? (row.category as CategoryFilter) : null;
    if (cat && cat in categoryCounts) categoryCounts[cat] += 1;
    const shortLoc = typeof row.location === "string" ? getShortLocation(row.location) : "";
    if (shortLoc && !locationMap.has(shortLoc.toLowerCase())) locationMap.set(shortLoc.toLowerCase(), shortLoc);
    const email = typeof row.seller_email === "string" ? row.seller_email.trim().toLowerCase() : "";
    const name = typeof row.seller_name === "string" ? row.seller_name.trim() : "";
    if (email && name && !(email in sellerNames)) sellerNames[email] = name;
  }

  return {
    categoryCounts,
    locations: [...locationMap.values()].sort((a, b) => a.localeCompare(b)),
    spotlightListing: parseRows(spotlightRes.data, supabaseUrl)[0] ?? null,
    sellerNames,
    totalCount: categoryCounts.All,
  };
}

export async function fetchListingById(id: string): Promise<{
  listing: MarketplaceListing | null; related: MarketplaceListing[]; sellerListingCount: number;
}> {
  const trimmedId = id.trim();
  if (!UUID_PATTERN.test(trimmedId)) return { listing: null, related: [], sellerListingCount: 0 };

  const { supabase, supabaseUrl } = requireSupabase();
  const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS).eq("id", trimmedId).maybeSingle();
  if (error) throw new Error(error.message || "Could not load listing details.");
  const listing = parseMarketplaceListing(data, { supabaseUrl });
  if (listing === null) return { listing: null, related: [], sellerListingCount: 0 };

  const [sameCat, others, sellerCount] = await Promise.all([
    supabase.from("listings").select(LISTING_COLUMNS).neq("id", listing.id).eq("status", "available").eq("category", listing.category).order("created_at", { ascending: false }).limit(3),
    supabase.from("listings").select(LISTING_COLUMNS).neq("id", listing.id).eq("status", "available").neq("category", listing.category).order("created_at", { ascending: false }).limit(3),
    supabase.from("listings").select("id", { count: "exact", head: true }).ilike("seller_email", escapeLike(listing.sellerEmail)),
  ]);
  const related = [...parseRows(sameCat.data, supabaseUrl), ...parseRows(others.data, supabaseUrl)].slice(0, 3);
  return { listing, related, sellerListingCount: typeof sellerCount.count === "number" && sellerCount.count >= 1 ? sellerCount.count : 1 };
}

export async function fetchMyListings(userId: string): Promise<MarketplaceListing[]> {
  const trimmed = userId.trim();
  if (!UUID_PATTERN.test(trimmed)) return [];
  const { supabase, supabaseUrl } = requireSupabase();
  const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS).eq("owner_id", trimmed).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (error) throw new Error(error.message || "Could not load your listings.");
  return parseRows(data, supabaseUrl, trimmed);
}
