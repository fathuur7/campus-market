"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CreditCard, Plus, RotateCcw } from "lucide-react";
import {
  getStoredConnectEmail,
  subscribeStoredConnectEmail,
} from "@/components/connect/connectEmailStore";
import { useMyListings } from "@/hooks/useMyListings";
import { ManageListingRow } from "./ManageListingRow";
import { SellerInboxList } from "./SellerInboxList";
import { SellerOrdersList } from "./SellerOrdersList";

export function MyListingsManager() {
  const {
    listings,
    inquiries,
    orders,
    status,
    error,
    busyIds,
    toggleStatus,
    removeListing,
    retry,
  } = useMyListings();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const storedConnectEmail = useSyncExternalStore(
    subscribeStoredConnectEmail,
    getStoredConnectEmail,
    () => "",
  );
  const sellerConnectEmail = listings[0]?.sellerEmail.trim() || storedConnectEmail.trim();
  const connectHref = sellerConnectEmail
    ? `/connect?email=${encodeURIComponent(sellerConnectEmail)}`
    : "/connect";

  const availableCount = listings.filter(
    (item) => item.status === "available",
  ).length;
  const soldCount = listings.filter((item) => item.status === "sold").length;
  const totalInquiries = listings.reduce(
    (sum, item) => sum + item.inquiry_count,
    0,
  );

  async function handleToggleSold(id: string) {
    if (confirmDeleteId === id) setConfirmDeleteId(null);
    await toggleStatus(id);
  }

  async function handleConfirmDelete(id: string) {
    await removeListing(id);
    setConfirmDeleteId(null);
  }

  return (
    <div className="mkt-catalog">
      <header className="mkt-catalog-head">
        <div className="mkt-catalog-heading">
          <h1>Your listings</h1>
          <div className="mkt-detail-facts">
            <span className="mkt-tag">
              <span className="num">{availableCount}</span> Available
            </span>
            <span className="mkt-tag">
              <span className="num">{soldCount}</span> Sold
            </span>
            <span className="mkt-tag">
              <span className="num">{totalInquiries}</span> Inquiries
            </span>
            <span className="mkt-tag">
              <span className="num">{orders.length}</span> Paid orders
            </span>
          </div>
        </div>

        <Link href="/create" className="mkt-btn mkt-btn--primary">
          <Plus size={15} aria-hidden="true" />
          <span>Create new listing</span>
        </Link>
      </header>

      <aside className="mkt-payout-banner" aria-label="Stripe seller payouts">
        <div className="mkt-payout-banner-copy">
          <CreditCard size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
          <p>
            Enable instant Buy Now checkout on your listings with Stripe Connect (90% direct payout, 10% platform fee).
          </p>
        </div>
        <Link href={connectHref} className="mkt-btn mkt-btn--sm">
          Seller payouts
        </Link>
      </aside>

      {status === "loading" && (
        <div className="mkt-manage-list" role="status" aria-label="Loading your listings">
          {[0, 1, 2].map((index) => (
            <div key={index} className="mkt-manage-row" aria-hidden="true">
              <div className="mkt-manage-thumb mkt-skeleton-media" />
              <div className="mkt-manage-info">
                <div className="mkt-skeleton-line mkt-skeleton-line--med" />
                <div className="mkt-skeleton-line mkt-skeleton-line--short" />
              </div>
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <section className="mkt-empty" role="alert">
          <p className="mkt-notice mkt-notice--error">
            {error ?? "Could not load your listings right now."}
          </p>
          <button type="button" className="mkt-btn" onClick={retry}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </section>
      )}

      {status === "ready" && error && (
        <div className="mkt-notice mkt-notice--error" role="alert">
          {error}
        </div>
      )}

      {status === "ready" && listings.length === 0 && (
        <section className="mkt-empty" aria-label="No seller listings">
          <p className="mkt-detail-desc">
            You have not posted any listings from this browser session yet.
          </p>
          <Link href="/create" className="mkt-btn">
            <Plus size={14} aria-hidden="true" />
            <span>Post your first listing</span>
          </Link>
        </section>
      )}

      {status === "ready" && listings.length > 0 && (
        <div
          className="mkt-manage-list"
          role="region"
          aria-label="Your posted listings"
        >
          {listings.map((item) => (
            <ManageListingRow
              key={item.id}
              listing={item}
              busy={busyIds.has(item.id)}
              confirmingDelete={confirmDeleteId === item.id}
              onToggleSold={(id) => void handleToggleSold(id)}
              onRequestDelete={setConfirmDeleteId}
              onConfirmDelete={(id) => void handleConfirmDelete(id)}
              onCancelDelete={() => setConfirmDeleteId(null)}
            />
          ))}
        </div>
      )}

      {status === "ready" && <SellerOrdersList orders={orders} />}
      {status === "ready" && <SellerInboxList inquiries={inquiries} />}
    </div>
  );
}
