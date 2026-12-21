import Link from "next/link";
import {
  formatPrice,
  getFirstName,
  getInitials,
} from "@/lib/marketplace/formatters";
import type { MarketplaceListing } from "@/types/marketplace";

export interface SpotlightBannerProps {
  listing: MarketplaceListing;
  buyNowReady?: boolean;
}

export function SpotlightBanner({
  listing,
  buyNowReady = false,
}: SpotlightBannerProps) {
  const canBuyNow =
    buyNowReady && listing.status === "available" && listing.price >= 0.5;
  return (
    <section className="mkt-proof-band" aria-label="Featured campus pick">
      <article className="mkt-spotlight">
        <div className="mkt-spotlight-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={listing.imageUrl}
            alt={listing.imageAlt || listing.title}
            width={1152}
            height={864}
            loading="eager"
            decoding="async"
            fetchPriority="high"
          />
        </div>

        <div className="mkt-spotlight-body">
          <h2 className="mkt-spotlight-title">{listing.title}</h2>
          <p className="mkt-spotlight-price num">{formatPrice(listing.price)}</p>

          <div className="mkt-spotlight-meta">
            <span>Featured campus pick</span>
            <span className="mkt-tag">{listing.category}</span>
            <span className="mkt-tag">{listing.condition}</span>
            {canBuyNow ? (
              <span className="mkt-tag mkt-tag--buy">Buy Now</span>
            ) : null}
          </div>

          <p className="mkt-spotlight-desc">{listing.description}</p>

          <div className="mkt-spotlight-foot">
            <div className="flex items-center gap-3 min-w-0">
              <span className="mkt-seller-mini">
                <span className="mkt-seller-mini-avatar" aria-hidden="true">
                  {getInitials(listing.sellerName)}
                </span>
                <span>{getFirstName(listing.sellerName)}</span>
              </span>
              <span className="mkt-card-location text-xs text-muted">
                {listing.location}
              </span>
            </div>

            <Link
              href={`/listing/${listing.id}`}
              className="mkt-btn mkt-btn--sm"
            >
              Inspect listing
            </Link>
          </div>
        </div>
      </article>
    </section>
  );
}
