"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusRevalidate } from "@/hooks/useFocusRevalidate";
import { ensureAnonymousSession, getAccessToken } from "@/lib/supabase/authSession";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchMyListings } from "@/lib/supabase/listingsApi";
import {
  deleteMarketplaceListing,
  updateListingStatus,
} from "@/lib/supabase/listingsMutations";
import { fetchSellerInbox } from "@/lib/supabase/messagesApi";
import { subscribeToListings } from "@/lib/supabase/realtimeSub";
import { fetchMySellerOrders } from "@/lib/supabase/stripeApi";
import type {
  ListingStatus,
  MarketplaceListing,
  SellerInboxMessage,
} from "@/types/marketplace";
import type { SellerOrderSummary } from "@/types/stripe";

export type MyListingsStatus = "loading" | "ready" | "error";

export interface UseMyListingsResult {
  userId: string | null;
  listings: MarketplaceListing[];
  inquiries: SellerInboxMessage[];
  orders: SellerOrderSummary[];
  status: MyListingsStatus;
  error: string | null;
  busyIds: ReadonlySet<string>;
  toggleStatus: (listingId: string) => Promise<void>;
  removeListing: (listingId: string) => Promise<void>;
  retry: () => void;
}

export function useMyListings(): UseMyListingsResult {
  const configured = isSupabaseConfigured();
  const [reloadTick, setReloadTick] = useState(0);
  const [realtimeTick, setRealtimeTick] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [inquiries, setInquiries] = useState<SellerInboxMessage[]>([]);
  const [orders, setOrders] = useState<SellerOrderSummary[]>([]);
  const [status, setStatus] = useState<MyListingsStatus>(configured ? "loading" : "error");
  const [error, setError] = useState<string | null>(
    configured ? null : "Marketplace connection is not configured yet.",
  );
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(() => new Set());

  const requestRef = useRef(0);
  const listingsRef = useRef(listings);
  const busyRef = useRef(busyIds);
  const revalidate = useCallback(() => setRealtimeTick((tick) => tick + 1), []);
  useFocusRevalidate(revalidate, configured);

  useEffect(() => { listingsRef.current = listings; }, [listings]);
  useEffect(() => { busyRef.current = busyIds; }, [busyIds]);

  useEffect(() => {
    if (!configured) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToListings(() => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        setRealtimeTick((tick) => tick + 1);
      }, 250);
    });
    return () => {
      if (timer !== null) clearTimeout(timer);
      unsubscribe();
    };
  }, [configured]);

  useEffect(() => {
    if (!configured) return;
    const requestId = ++requestRef.current;

    void ensureAnonymousSession()
      .then(async (uid) => {
        const [owned, inbox, sellerOrders] = await Promise.all([
          fetchMyListings(uid),
          fetchSellerInbox(uid),
          getAccessToken()
            .then((token) => fetchMySellerOrders(token))
            .catch(() => [] as SellerOrderSummary[]),
        ]);
        if (requestRef.current !== requestId) return;
        setUserId(uid);
        setListings(owned);
        setInquiries(inbox);
        setOrders(sellerOrders);
        setError(null);
        setStatus("ready");
      })
      .catch((err: unknown) => {
        if (requestRef.current !== requestId) return;
        setError(err instanceof Error ? err.message : "Could not load your listings.");
        setStatus((prev) => (prev === "ready" ? "ready" : "error"));
      });
  }, [configured, reloadTick, realtimeTick]);

  const setBusy = useCallback((id: string, busy: boolean) => {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const toggleStatus = useCallback(async (listingId: string): Promise<void> => {
    if (busyRef.current.has(listingId)) return;
    const target = listingsRef.current.find((item) => item.id === listingId);
    if (!target) return;

    const nextStatus: ListingStatus = target.status === "sold" ? "available" : "sold";
    setBusy(listingId, true);
    setError(null);
    try {
      const updated = await updateListingStatus(listingId, nextStatus);
      setListings((prev) => prev.map((item) => (item.id === listingId ? updated : item)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update listing status.");
    } finally {
      setBusy(listingId, false);
    }
  }, [setBusy]);

  const removeListing = useCallback(async (listingId: string): Promise<void> => {
    if (busyRef.current.has(listingId)) return;
    setBusy(listingId, true);
    setError(null);
    try {
      await deleteMarketplaceListing(listingId);
      setListings((prev) => prev.filter((item) => item.id !== listingId));
      setInquiries((prev) => prev.filter((item) => item.listingId !== listingId));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not delete this listing.");
    } finally {
      setBusy(listingId, false);
    }
  }, [setBusy]);

  const retry = useCallback(() => {
    setError(null);
    setStatus("loading");
    setReloadTick((tick) => tick + 1);
  }, []);

  return { userId, listings, inquiries, orders, status, error, busyIds, toggleStatus, removeListing, retry };
}
