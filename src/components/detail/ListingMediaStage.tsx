"use client";

import { MarketplaceImage } from "@/components/ui/MarketplaceImage";
import { formatListedAge } from "@/lib/marketplace/formatters";
import type { MarketplaceListing } from "@/types/marketplace";

interface ListingMediaStageProps {
  listing: MarketplaceListing;
  onOpenLightbox: () => void;
}

export function ListingMediaStage({
  listing,
  onOpenLightbox,
}: ListingMediaStageProps) {
  const inquiryWord = listing.inquiry_count === 1 ? "inquiry" : "inquiries";

  return (
    <div className="mkt-detail-media-col">
      <div className="mkt-detail-stage">
        <button
          type="button"
          className="mkt-detail-photo-btn"
          onClick={onOpenLightbox}
          aria-label={`Open full size photo of ${listing.title}`}
        >
          <MarketplaceImage
            src={listing.imageUrl}
            alt={listing.imageAlt || listing.title}
            sizes="(max-width: 960px) 100vw, 720px"
            priority
          />
        </button>
      </div>

      <dl className="mkt-detail-facts">
        <div className="mkt-tag">
          <dt>Category:</dt>
          <dd>{listing.category}</dd>
        </div>
        <div className="mkt-tag">
          <dt>Condition:</dt>
          <dd>{listing.condition}</dd>
        </div>
        <div className="mkt-tag">
          <dt>Listed:</dt>
          <dd suppressHydrationWarning>{formatListedAge(listing.createdAt)}</dd>
        </div>
        <div className="mkt-tag">
          <dt className="sr-only">Inquiries</dt>
          <dd>
            <span className="num">{listing.inquiry_count}</span> {inquiryWord}
          </dd>
        </div>
      </dl>
    </div>
  );
}
