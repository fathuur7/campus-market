"use client";

import Link from "next/link";
import { Bookmark, MessageSquare } from "lucide-react";
import { motion } from "motion/react";
import { useSavedListings } from "@/hooks/useSavedListings";
import {
  formatListedAge,
  formatPrice,
  getFirstName,
  getInitials,
} from "@/lib/marketplace/formatters";
import { listingCardVariants } from "@/motion/variants";
import type { ListingViewMode, MarketplaceListing } from "@/types/marketplace";

export interface ListingCardProps {
  listing: MarketplaceListing;
  viewMode?: ListingViewMode;
  priority?: boolean;
  buyNowReady?: boolean;
}

export function ListingCard({
  listing,
  viewMode = "grid",
  priority = false,
  buyNowReady = false,
}: ListingCardProps) {
  const { isSaved, toggleSaved } = useSavedListings();
  const isList = viewMode === "list";
  const isSold = listing.status === "sold";
  const isFree = listing.price === 0 && !isSold;
  const canBuyNow = buyNowReady && !isSold && listing.price >= 0.5;
  const saved = isSaved(listing.id);

  return (
    <motion.article variants={listingCardVariants} className="mkt-card-wrap">
      <Link
        href={`/listing/${listing.id}`}
        className={isList ? "mkt-card mkt-card--list" : "mkt-card"}
        data-sold={isSold ? "true" : undefined}
      >
        <div className="mkt-card-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={listing.imageUrl}
            alt={listing.imageAlt || listing.title}
            width={1152}
            height={864}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : undefined}
          />
          {isSold ? <span className="mkt-sold-badge">Sold</span> : null}
          {isFree ? (
            <span className="mkt-free-badge absolute top-2 left-2 z-10">
              Free pickup
            </span>
          ) : null}
          {canBuyNow ? (
            <span className="mkt-tag mkt-tag--buy mkt-buy-overlay">
              Buy Now
            </span>
          ) : null}
        </div>

        <div className="mkt-card-body">
          <div className={isList ? "mkt-card-top pr-11" : "mkt-card-top"}>
            <span className="mkt-card-price num">
              {formatPrice(listing.price)}
            </span>
            <span className="mkt-tag">{listing.condition}</span>
          </div>

          <p className="mkt-card-title">{listing.title}</p>

          <div className="mkt-card-meta">
            <span className="mkt-card-location">{listing.location}</span>
            <time
              dateTime={listing.createdAt}
              className="mkt-card-age num"
              suppressHydrationWarning
            >
              {formatListedAge(listing.createdAt)}
            </time>
          </div>

          <div className="mkt-card-footer">
            <span className="mkt-seller-mini">
              <span className="mkt-seller-mini-avatar" aria-hidden="true">
                {getInitials(listing.sellerName)}
              </span>
              <span>{getFirstName(listing.sellerName)}</span>
            </span>

            {listing.inquiry_count > 0 ? (
              <span className="mkt-inquiry-count">
                <MessageSquare size={12} strokeWidth={1.75} aria-hidden="true" />
                <span className="num">{listing.inquiry_count}</span>
                <span>
                  {listing.inquiry_count === 1 ? "inquiry" : "inquiries"}
                </span>
              </span>
            ) : null}
          </div>
        </div>
      </Link>

      <button
        type="button"
        className="mkt-save-btn"
        aria-pressed={saved}
        data-saved={saved ? "true" : undefined}
        aria-label={
          saved
            ? `Remove ${listing.title} from saved`
            : `Save ${listing.title}`
        }
        onClick={() => toggleSaved(listing.id)}
      >
        <Bookmark
          size={16}
          strokeWidth={1.75}
          fill={saved ? "currentColor" : "none"}
          aria-hidden="true"
        />
      </button>
    </motion.article>
  );
}

export default ListingCard;
