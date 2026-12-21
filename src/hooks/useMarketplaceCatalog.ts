"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_PAGE_SIZE, MARKETPLACE_CATEGORIES } from "@/constants/categories";
import { useFocusRevalidate } from "@/hooks/useFocusRevalidate";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchCatalogFacets, fetchPaginatedListings } from "@/lib/supabase/listingsApi";
import { subscribeToListings } from "@/lib/supabase/realtimeSub";
import { fetchReadySellerEmails } from "@/lib/supabase/stripeApi";
import type {
  CatalogFacetCounts, CategoryFilter, ListingFilterOptions,
  MarketplaceListing, PaginatedResult,
} from "@/types/marketplace";

export type CatalogStatus = "loading" | "ready" | "error";

export interface UseMarketplaceCatalogParams extends ListingFilterOptions {
  page: number;
  pageSize: number;
}

export interface UseMarketplaceCatalogResult {
  pageData: PaginatedResult<MarketplaceListing>;
  categoryCounts: Record<CategoryFilter, number>;
  locations: string[];
  spotlightListing: MarketplaceListing | null;
  sellerNames: Record<string, string>;
  readySellerEmails: Set<string>;
  status: CatalogStatus;
  error: string | null;
  isLive: boolean;
  retry: () => void;
}

function createEmptyCounts(): Record<CategoryFilter, number> {
  const counts = { All: 0 } as Record<CategoryFilter, number>;
  for (const cat of MARKETPLACE_CATEGORIES) counts[cat.id] = 0;
  return counts;
}

function createEmptyPage(pageSize: number): PaginatedResult<MarketplaceListing> {
  return { items: [], totalItems: 0, totalPages: 1, currentPage: 1, pageSize, startIndex: 0, endIndex: 0 };
}

const EMPTY_FACETS: CatalogFacetCounts = {
  categoryCounts: createEmptyCounts(), locations: [], spotlightListing: null, sellerNames: {}, totalCount: 0,
};

export function useMarketplaceCatalog(
  params: UseMarketplaceCatalogParams,
): UseMarketplaceCatalogResult {
  const {
    category = "All", query = "", minPrice = null, maxPrice = null, condition = "all",
    location = "all", sellerEmail = "", hideSold = false, savedOnly = false,
    savedIds, buyNowOnly = false, sort = "newest", page, pageSize = DEFAULT_PAGE_SIZE,
  } = params;

  const configured = isSupabaseConfigured();
  const savedIdsKey = useMemo(() => {
    if (!savedOnly || !savedIds || savedIds.size === 0) return "";
    return [...savedIds].sort().join(",");
  }, [savedOnly, savedIds]);

  const [reloadTick, setReloadTick] = useState(0);
  const [realtimeTick, setRealtimeTick] = useState(0);
  const [isLive, setIsLive] = useState(false);
  const [facets, setFacets] = useState<CatalogFacetCounts>(EMPTY_FACETS);
  const [readyState, setReadyState] = useState<{ loaded: boolean; emails: Set<string> }>(() => ({
    loaded: !configured,
    emails: new Set<string>(),
  }));
  const [catalogState, setCatalogState] = useState<{
    loaded: boolean;
    pageData: PaginatedResult<MarketplaceListing>;
    error: string | null;
  }>(() => ({
    loaded: !configured,
    pageData: createEmptyPage(pageSize),
    error: configured ? null : "Marketplace connection is not configured yet.",
  }));

  const pageRequestRef = useRef(0);
  const facetsRequestRef = useRef(0);
  const revalidate = useCallback(() => setRealtimeTick((tick) => tick + 1), []);
  useFocusRevalidate(revalidate, configured);

  useEffect(() => {
    if (!configured) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToListings(
      () => {
        if (timer !== null) clearTimeout(timer);
        timer = setTimeout(() => {
          timer = null;
          setRealtimeTick((tick) => tick + 1);
        }, 250);
      },
      (live) => setIsLive(live),
    );
    return () => {
      if (timer !== null) clearTimeout(timer);
      unsubscribe();
    };
  }, [configured]);

  useEffect(() => {
    if (!configured) return;
    const requestId = ++facetsRequestRef.current;
    void Promise.all([fetchCatalogFacets(), fetchReadySellerEmails()])
      .then(([nextFacets, nextReadyEmails]) => {
        if (facetsRequestRef.current !== requestId) return;
        setFacets(nextFacets);
        setReadyState({ loaded: true, emails: nextReadyEmails });
      })
      .catch(() => {
        if (facetsRequestRef.current === requestId) {
          setReadyState((prev) => ({ ...prev, loaded: true }));
        }
      });
  }, [configured, reloadTick, realtimeTick]);

  const readyEmailsKey = useMemo(() => [...readyState.emails].sort().join(","), [readyState.emails]);

  useEffect(() => {
    if (!configured || (buyNowOnly && !readyState.loaded)) return;
    const requestId = ++pageRequestRef.current;
    const savedSet = savedIdsKey ? new Set(savedIdsKey.split(",")) : undefined;
    const readySet = readyEmailsKey ? new Set(readyEmailsKey.split(",")) : new Set<string>();

    void fetchPaginatedListings({
      category, query, minPrice, maxPrice, condition, location,
      sellerEmail: sellerEmail || undefined, hideSold, savedOnly,
      savedIds: savedSet, buyNowOnly, readySellerEmails: readySet, sort, page, pageSize,
    })
      .then((nextPage) => {
        if (pageRequestRef.current !== requestId) return;
        setCatalogState({ loaded: true, pageData: nextPage, error: null });
      })
      .catch((err: unknown) => {
        if (pageRequestRef.current !== requestId) return;
        const message = err instanceof Error ? err.message : "Could not load marketplace listings.";
        setCatalogState((prev) => ({ ...prev, loaded: true, error: message }));
      });
  }, [
    configured, category, query, minPrice, maxPrice, condition,
    location, sellerEmail, hideSold, savedOnly, savedIdsKey,
    buyNowOnly, readyState.loaded, readyEmailsKey,
    sort, page, pageSize, reloadTick, realtimeTick,
  ]);

  const retry = useCallback(() => {
    setCatalogState((prev) => ({ ...prev, loaded: false, error: null }));
    setReloadTick((tick) => tick + 1);
  }, []);

  const status: CatalogStatus = catalogState.error
    ? "error"
    : catalogState.loaded ? "ready" : "loading";

  return {
    pageData: catalogState.pageData,
    categoryCounts: facets.categoryCounts,
    locations: facets.locations,
    spotlightListing: facets.spotlightListing,
    sellerNames: facets.sellerNames,
    readySellerEmails: readyState.emails,
    status, error: catalogState.error, isLive, retry,
  };
}
