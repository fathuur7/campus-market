"use client";

import Link from "next/link";
import { CheckCircle2, RotateCcw, Trash2 } from "lucide-react";
import { MarketplaceImage } from "@/components/ui/MarketplaceImage";
import { formatPrice } from "@/lib/marketplace/formatters";
import type { MarketplaceListing } from "@/types/marketplace";

interface ManageListingRowProps {
  listing: MarketplaceListing;
  busy: boolean;
  confirmingDelete: boolean;
  onToggleSold: (id: string) => void;
  onRequestDelete: (id: string) => void;
  onConfirmDelete: (id: string) => void;
  onCancelDelete: () => void;
}

export function ManageListingRow({
  listing,
  busy,
  confirmingDelete,
  onToggleSold,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}: ManageListingRowProps) {
  const isSold = listing.status === "sold";
  const inquiryLabel = listing.inquiry_count === 1 ? "inquiry" : "inquiries";

  return (
    <div className="mkt-manage-row">
      <div className="mkt-manage-thumb">
        <MarketplaceImage
          src={listing.imageUrl}
          alt={listing.imageAlt || listing.title}
          sizes="96px"
          priority={false}
          compact
        />
      </div>

      <div className="mkt-manage-info">
        <Link href={`/listing/${listing.id}`} className="mkt-seller-name">
          {listing.title}
        </Link>

        <div className="mkt-detail-facts">
          <span className="mkt-card-price num">{formatPrice(listing.price)}</span>
          <span className="mkt-tag">{listing.category}</span>
          {isSold ? (
            <span className="mkt-sold-badge mkt-sold-badge--inline">Sold</span>
          ) : (
            <span className="mkt-tag">Available</span>
          )}
          <span className="mkt-seller-dept">
            <span className="num">{listing.inquiry_count}</span> {inquiryLabel}
          </span>
        </div>
      </div>

      <div className="mkt-manage-actions">
        <button
          type="button"
          className="mkt-btn mkt-btn--sm"
          disabled={busy}
          onClick={() => onToggleSold(listing.id)}
        >
          {isSold ? (
            <RotateCcw size={14} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={14} aria-hidden="true" />
          )}
          <span>{busy ? "Updating\u2026" : isSold ? "Relist" : "Mark as sold"}</span>
        </button>

        {confirmingDelete ? (
          <>
            <button
              type="button"
              className="mkt-btn mkt-btn--sm"
              disabled={busy}
              onClick={() => onConfirmDelete(listing.id)}
            >
              {busy ? "Deleting\u2026" : "Confirm delete"}
            </button>
            <button
              type="button"
              className="mkt-btn mkt-btn--ghost mkt-btn--sm"
              disabled={busy}
              onClick={onCancelDelete}
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            className="mkt-btn mkt-btn--ghost mkt-btn--sm"
            disabled={busy}
            onClick={() => onRequestDelete(listing.id)}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Delete</span>
          </button>
        )}
      </div>
    </div>
  );
}
