"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchListingById } from "@/lib/supabase/listingsApi";
import { subscribeToListings } from "@/lib/supabase/realtimeSub";
import { fetchSellerStripeReady } from "@/lib/supabase/stripeApi";
import type { MarketplaceListing } from "@/types/marketplace";

export type ListingDetailStatus = "loading" | "ready" | "not-found" | "error";

export interface InitialListingDetail {
  listing?: MarketplaceListing | null;
  related?: MarketplaceListing[];
  sellerListingCount?: number;
  sellerStripeReady?: boolean;
}

export interface UseListingDetailResult {
  listing: MarketplaceListing | null;
  related: MarketplaceListing[];
  sellerListingCount: number;
  sellerStripeReady: boolean;
  status: ListingDetailStatus;
  error: string | null;
  isLive: boolean;
  retry: () => void;
  refresh: () => void;
}

interface DetailState {
  listing: MarketplaceListing | null;
  related: MarketplaceListing[];
  sellerListingCount: number;
  sellerStripeReady: boolean;
  status: ListingDetailStatus;
  error: string | null;
}

export function useListingDetail(
  listingId: string,
  initial?: InitialListingDetail,
): UseListingDetailResult {
  const configured = isSupabaseConfigured();
  const hasInitialListing = Boolean(initial?.listing);

  const [reloadTick, setReloadTick] = useState(0);
  const [realtimeTick, setRealtimeTick] = useState(0);
  const [isLive, setIsLive] = useState(false);
  const [state, setState] = useState<DetailState>(() => {
    if (initial?.listing) {
      return {
        listing: initial.listing,
        related: initial.related ?? [],
        sellerListingCount: initial.sellerListingCount ?? 1,
        sellerStripeReady: initial.sellerStripeReady ?? false,
        status: "ready",
        error: null,
      };
    }
    return {
      listing: null,
      related: [],
      sellerListingCount: 0,
      sellerStripeReady: false,
      status: configured ? "loading" : "error",
      error: configured ? null : "Marketplace connection is not configured yet.",
    };
  });

  const requestRef = useRef(0);
  const skippedInitialFetchRef = useRef(false);

  useEffect(() => {
    if (!configured) return;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToListings(
      () => {
        if (debounceTimer !== null) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          debounceTimer = null;
          setRealtimeTick((tick) => tick + 1);
        }, 250);
      },
      (live) => setIsLive(live),
    );
    return () => {
      if (debounceTimer !== null) clearTimeout(debounceTimer);
      unsubscribe();
    };
  }, [configured]);

  useEffect(() => {
    if (!configured) return;
    if (
      hasInitialListing &&
      !skippedInitialFetchRef.current &&
      reloadTick === 0 &&
      realtimeTick === 0
    ) {
      skippedInitialFetchRef.current = true;
      const initialEmail = initial?.listing?.sellerEmail;
      if (initial?.sellerStripeReady === undefined && initialEmail) {
        const requestId = ++requestRef.current;
        void fetchSellerStripeReady(initialEmail).then((ready) => {
          if (requestRef.current === requestId) {
            setState((prev) => ({ ...prev, sellerStripeReady: ready }));
          }
        });
      }
      return;
    }

    const requestId = ++requestRef.current;
    void fetchListingById(listingId)
      .then((result) => {
        if (requestRef.current !== requestId) return;
        if (result.listing === null) {
          setState({
            listing: null,
            related: [],
            sellerListingCount: 0,
            sellerStripeReady: false,
            status: "not-found",
            error: null,
          });
          return;
        }
        setState({
          listing: result.listing,
          related: result.related,
          sellerListingCount: result.sellerListingCount,
          sellerStripeReady: result.sellerStripeReady,
          status: "ready",
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (requestRef.current !== requestId) return;
        const message =
          err instanceof Error ? err.message : "Could not load listing details.";
        setState((prev) => ({
          ...prev,
          status: prev.listing ? "ready" : "error",
          error: message,
        }));
      });
  }, [
    configured, hasInitialListing, initial?.listing?.sellerEmail,
    initial?.sellerStripeReady, listingId, reloadTick, realtimeTick,
  ]);

  const retry = useCallback(() => {
    setState((prev) => ({
      ...prev,
      status: prev.listing ? "ready" : "loading",
      error: null,
    }));
    setReloadTick((tick) => tick + 1);
  }, []);

  return {
    listing: state.listing,
    related: state.related,
    sellerListingCount: state.sellerListingCount,
    sellerStripeReady: state.sellerStripeReady,
    status: state.status,
    error: state.error,
    isLive,
    retry,
    refresh: retry,
  };
}
