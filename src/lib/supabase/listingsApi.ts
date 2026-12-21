import { DEFAULT_PAGE_SIZE, MARKETPLACE_CATEGORIES } from "@/constants/categories";
import { getShortLocation } from "@/lib/marketplace/formatters";
import { parseMarketplaceListing, UUID_PATTERN } from "@/lib/marketplace/parseListing";
import { requireSupabase } from "@/lib/supabase/client";
import { fetchReadySellerEmails } from "@/lib/supabase/stripeApi";
import type {
  CatalogFacetCounts, CategoryFilter, ListingFilterOptions, ListingSort, MarketplaceListing, PaginatedResult,
} from "@/types/marketplace";

const LISTING_COLUMNS =
  "id, title, description, price, category, condition, listing_type, location, seller_name, seller_email, image_url, status, inquiry_count, owner_id, created_at, updated_at";
const EMPTY_DETAIL = { listing: null, related: [] as MarketplaceListing[], sellerListingCount: 0, sellerStripeReady: false, readySellerEmails: [] as string[] };
const escapeLike = (v: string) => v.replace(/[\\%_]/g, "\\$&");
const sanitizeSearch = (raw: string) => escapeLike(raw.trim().replace(/[(),*"]/g, " ").replace(/\s+/g, " ").trim());

function parseOptionalPrice(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : v.trim() ? Number(v.trim()) : Number.NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseRows(rows: unknown, supabaseUrl: string, currentUserId?: string | null): MarketplaceListing[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const item = parseMarketplaceListing(row, { supabaseUrl, currentUserId });
    return item ? [item] : [];
  });
}

function buildPage(
  items: MarketplaceListing[], totalItems: number, currentPage: number, pageSize: number,
): PaginatedResult<MarketplaceListing> {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const offset = (currentPage - 1) * pageSize;
  const hasItems = totalItems > 0 && items.length > 0;
  return { items, totalItems, totalPages, currentPage, pageSize, startIndex: hasItems ? offset + 1 : 0, endIndex: hasItems ? offset + items.length : 0 };
}

function buildFilteredQuery(
  supabase: ReturnType<typeof requireSupabase>["supabase"],
  options: ListingFilterOptions,
  validSavedIds: string[] | null,
) {
  let q = supabase.from("listings").select(LISTING_COLUMNS, { count: "exact" });
  if (options.category && options.category !== "All") q = q.eq("category", options.category);
  if (options.condition && options.condition !== "all") q = q.eq("condition", options.condition);
  if (options.hideSold || options.buyNowOnly) q = q.eq("status", "available");
  if (options.sellerEmail?.trim()) q = q.ilike("seller_email", escapeLike(options.sellerEmail.trim()));

  const rawMin = parseOptionalPrice(options.minPrice);
  const minPrice = options.buyNowOnly ? Math.max(0.5, rawMin ?? 0) : rawMin;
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
    if (validSavedIds.length === 0) return buildPage([], 0, 1, safePageSize);
  }

  const { supabase, supabaseUrl } = requireSupabase();
  if (options.buyNowOnly) {
    const readyEmails = options.readySellerEmails ?? (await fetchReadySellerEmails());
    if (readyEmails.size === 0) return buildPage([], 0, 1, safePageSize);
    const res = await buildFilteredQuery(supabase, options, validSavedIds).limit(500);
    if (res.error) throw new Error(res.error.message || "Could not load marketplace listings.");
    const matched = parseRows(res.data, supabaseUrl).filter(
      (item) => item.status === "available" && item.price >= 0.5 && readyEmails.has(item.sellerEmail.trim().toLowerCase()),
    );
    const currentPage = Math.min(Math.max(1, Math.ceil(matched.length / safePageSize)), requestedPage);
    const offset = (currentPage - 1) * safePageSize;
    return buildPage(matched.slice(offset, offset + safePageSize), matched.length, currentPage, safePageSize);
  }

  const from = (requestedPage - 1) * safePageSize;
  const initial = await buildFilteredQuery(supabase, options, validSavedIds).range(from, from + safePageSize - 1);
  if (initial.error) throw new Error(initial.error.message || "Could not load marketplace listings.");

  const totalItems = typeof initial.count === "number" && Number.isFinite(initial.count) ? Math.max(0, initial.count) : 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(totalPages, requestedPage);
  let rawRows: unknown = initial.data;
  if (totalItems > 0 && requestedPage > totalPages) {
    const retry = await buildFilteredQuery(supabase, options, validSavedIds).range((currentPage - 1) * safePageSize, currentPage * safePageSize - 1);
    if (retry.error) throw new Error(retry.error.message || "Could not load marketplace listings.");
    rawRows = retry.data;
  }
  return buildPage(parseRows(rawRows, supabaseUrl), totalItems, currentPage, safePageSize);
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
    categoryCounts, locations: [...locationMap.values()].sort((a, b) => a.localeCompare(b)),
    spotlightListing: parseRows(spotlightRes.data, supabaseUrl)[0] ?? null, sellerNames, totalCount: categoryCounts.All,
  };
}

export async function fetchListingById(id: string): Promise<{
  listing: MarketplaceListing | null; related: MarketplaceListing[]; sellerListingCount: number; sellerStripeReady: boolean; readySellerEmails: string[];
}> {
  const trimmedId = id.trim();
  if (!UUID_PATTERN.test(trimmedId)) return EMPTY_DETAIL;
  const { supabase, supabaseUrl } = requireSupabase();
  const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS).eq("id", trimmedId).maybeSingle();
  if (error) throw new Error(error.message || "Could not load listing details.");
  const listing = parseMarketplaceListing(data, { supabaseUrl });
  if (listing === null) return EMPTY_DETAIL;

  const [sameCat, others, sellerCount, readySet] = await Promise.all([
    supabase.from("listings").select(LISTING_COLUMNS).neq("id", listing.id).eq("status", "available").eq("category", listing.category).order("created_at", { ascending: false }).limit(3),
    supabase.from("listings").select(LISTING_COLUMNS).neq("id", listing.id).eq("status", "available").neq("category", listing.category).order("created_at", { ascending: false }).limit(3),
    supabase.from("listings").select("id", { count: "exact", head: true }).ilike("seller_email", escapeLike(listing.sellerEmail)),
    fetchReadySellerEmails(),
  ]);
  const related = [...parseRows(sameCat.data, supabaseUrl), ...parseRows(others.data, supabaseUrl)].slice(0, 3);
  const sellerStripeReady = readySet.has(listing.sellerEmail.trim().toLowerCase());
  return { listing, related, sellerListingCount: typeof sellerCount.count === "number" && sellerCount.count >= 1 ? sellerCount.count : 1, sellerStripeReady, readySellerEmails: [...readySet] };
}

export async function fetchMyListings(userId: string): Promise<MarketplaceListing[]> {
  const trimmed = userId.trim();
  if (!UUID_PATTERN.test(trimmed)) return [];
  const { supabase, supabaseUrl } = requireSupabase();
  const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS).eq("owner_id", trimmed).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (error) throw new Error(error.message || "Could not load your listings.");
  return parseRows(data, supabaseUrl, trimmed);
}
