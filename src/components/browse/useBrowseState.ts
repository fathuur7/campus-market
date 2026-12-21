"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMarketplaceCatalog } from "@/hooks/useMarketplaceCatalog";
import { useSavedListings } from "@/hooks/useSavedListings";
import {
  buildPatchedBrowseUrl,
  countActiveDrawerFilters,
  parseCategoryParam,
  parseConditionParam,
  parseFlagParam,
  parseLocationParam,
  parsePageParam,
  parsePageSizeParam,
  parseSellerParam,
  parseSortParam,
  parseViewParam,
  resolveSellerLabel,
} from "./browseParams";

export function useBrowseState() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { savedIds, savedCount } = useSavedListings();

  const category = parseCategoryParam(searchParams.get("category"));
  const query = searchParams.get("q") ?? "";
  const urlMin = searchParams.get("min") ?? "";
  const urlMax = searchParams.get("max") ?? "";
  const condition = parseConditionParam(searchParams.get("condition"));
  const rawLocation = searchParams.get("location");
  const queryLocation = parseLocationParam(rawLocation);
  const seller = parseSellerParam(searchParams.get("seller"));
  const hideSold = parseFlagParam(searchParams.get("hideSold"));
  const savedOnly = parseFlagParam(searchParams.get("saved"));
  const buyNowOnly = parseFlagParam(searchParams.get("buyNow"));
  const sort = parseSortParam(searchParams.get("sort"));
  const viewMode = parseViewParam(searchParams.get("view"));
  const page = parsePageParam(searchParams.get("page"));
  const pageSize = parsePageSizeParam(searchParams.get("size"));

  const [minDraft, setMinDraft] = useState(urlMin);
  const [maxDraft, setMaxDraft] = useState(urlMax);
  const [prevUrlMin, setPrevUrlMin] = useState(urlMin);
  const [prevUrlMax, setPrevUrlMax] = useState(urlMax);
  const [editingPrice, setEditingPrice] = useState(false);
  const priceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (urlMin !== prevUrlMin) {
    setPrevUrlMin(urlMin);
    if (!editingPrice) setMinDraft(urlMin);
  }
  if (urlMax !== prevUrlMax) {
    setPrevUrlMax(urlMax);
    if (!editingPrice) setMaxDraft(urlMax);
  }

  useEffect(() => () => {
    if (priceTimerRef.current) clearTimeout(priceTimerRef.current);
  }, []);

  const catalog = useMarketplaceCatalog({
    category,
    query,
    minPrice: urlMin || null,
    maxPrice: urlMax || null,
    condition,
    location: queryLocation,
    sellerEmail: seller || undefined,
    hideSold,
    savedOnly,
    savedIds,
    buyNowOnly,
    sort,
    page,
    pageSize,
  });

  const location = parseLocationParam(rawLocation, catalog.locations);

  const updateParams = (patch: Record<string, string | null>) => {
    router.replace(buildPatchedBrowseUrl(searchParams.toString(), patch), {
      scroll: false,
    });
  };

  const applyPreset = (patch: Record<string, string | null>) => {
    if (priceTimerRef.current) {
      clearTimeout(priceTimerRef.current);
      priceTimerRef.current = null;
    }
    if ("min" in patch) setMinDraft(patch.min ?? "");
    if ("max" in patch) setMaxDraft(patch.max ?? "");
    updateParams(patch);
  };

  const syncPriceRange = (nextMin: string, nextMax: string) => {
    if (priceTimerRef.current) clearTimeout(priceTimerRef.current);
    priceTimerRef.current = setTimeout(() => {
      priceTimerRef.current = null;
      updateParams({ min: nextMin || null, max: nextMax || null });
    }, 200);
  };

  const resetFilters = () => {
    if (priceTimerRef.current) {
      clearTimeout(priceTimerRef.current);
      priceTimerRef.current = null;
    }
    setMinDraft("");
    setMaxDraft("");
    updateParams({
      category: null, q: null, min: null, max: null, condition: null,
      location: null, seller: null, hideSold: null, saved: null, buyNow: null, page: null,
    });
  };

  const activeDrawerCount = countActiveDrawerFilters({
    minPrice: minDraft,
    maxPrice: maxDraft,
    condition,
    location,
    hideSold,
  });

  const hasActiveFilters = Boolean(
    category !== "All" ||
      query.trim() ||
      seller ||
      savedOnly ||
      buyNowOnly ||
      activeDrawerCount > 0,
  );

  return {
    category,
    categoryCounts: catalog.categoryCounts,
    locations: catalog.locations,
    spotlightListing: catalog.spotlightListing,
    status: catalog.status,
    error: catalog.error,
    isLive: catalog.isLive,
    retry: catalog.retry,
    query,
    minDraft,
    maxDraft,
    condition,
    location,
    seller,
    sellerLabel: seller ? resolveSellerLabel(seller, catalog.sellerNames) : "",
    hideSold,
    savedOnly,
    buyNowOnly,
    readySellerEmails: catalog.readySellerEmails,
    savedCount,
    sort,
    viewMode,
    pageData: catalog.pageData,
    activeDrawerCount,
    hasActiveFilters,
    updateParams,
    applyPreset,
    setMinPrice: (v: string) => { setMinDraft(v); syncPriceRange(v, maxDraft); },
    setMaxPrice: (v: string) => { setMaxDraft(v); syncPriceRange(minDraft, v); },
    setEditingPrice,
    resetFilters,
  };
}
