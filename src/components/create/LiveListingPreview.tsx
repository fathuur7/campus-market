"use client";

import { ImagePlus, MapPin } from "lucide-react";
import { MarketplaceImage } from "@/components/ui/MarketplaceImage";
import { formatPriceInput, getInitials } from "@/lib/marketplace/formatters";
import type { ListingDraft } from "@/types/marketplace";

interface LiveListingPreviewProps {
  draft: ListingDraft;
  previewUrl: string;
}

export function LiveListingPreview({
  draft,
  previewUrl,
}: LiveListingPreviewProps) {
  const displayTitle = draft.title.trim() || "Your listing title";
  const displayPrice = formatPriceInput(draft.price);
  const displayLocation = draft.location.trim() || "Surabaya, East Java";
  const displayDescription =
    draft.description.trim() ||
    "Describe condition, included parts, and where on campus you can meet for pickup.";
  const displaySellerName = draft.sellerName.trim() || "Campus Seller";
  const displaySellerEmail =
    draft.sellerEmail.trim() || "Contact email shown to buyers";

  return (
    <aside className="mkt-preview-panel" aria-label="Live listing preview">
      <div className="mkt-preview-header">
        <h2>Live preview</h2>
        <span className="mkt-create-sub">Updates as you type</span>
      </div>

      <div className="mkt-preview-sheet">
        <div className="mkt-preview-photo">
          {previewUrl ? (
            <MarketplaceImage
              src={previewUrl}
              alt={displayTitle}
              sizes="(max-width: 960px) 100vw, 480px"
              priority
            />
          ) : (
            <span className="mkt-detail-location">
              <ImagePlus size={18} aria-hidden="true" />
              <span>Photo preview appears here</span>
            </span>
          )}
        </div>

        <div className="mkt-preview-body">
          <p className="mkt-detail-price num">{displayPrice}</p>
          <h3>{displayTitle}</h3>

          <div className="mkt-detail-facts">
            <span className="mkt-tag">{draft.category}</span>
            <span className="mkt-tag">{draft.condition}</span>
          </div>

          <p className="mkt-detail-location">
            <MapPin size={14} aria-hidden="true" />
            <span>{displayLocation}</span>
          </p>

          <p className="mkt-detail-desc">{displayDescription}</p>
        </div>

        <div className="mkt-seller-block">
          <div className="mkt-seller-id">
            <span className="mkt-seller-avatar" aria-hidden="true">
              {getInitials(displaySellerName)}
            </span>
            <div className="mkt-seller-meta">
              <span className="mkt-seller-name">{displaySellerName}</span>
              <span className="mkt-seller-dept">{displaySellerEmail}</span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
