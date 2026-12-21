"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, ChevronRight, MapPin } from "lucide-react";
import { ListingCard } from "@/components/browse/ListingCard";
import { useListingDetail } from "@/hooks/useListingDetail";
import { formatPrice } from "@/lib/marketplace/formatters";
import type { MarketplaceListing } from "@/types/marketplace";
import { BuyNowCard } from "./BuyNowCard";
import { DetailActionBar } from "./DetailActionBar";
import { ListingMediaStage } from "./ListingMediaStage";
import { MeetupSafetyBox } from "./MeetupSafetyBox";
import { MessageSellerForm } from "./MessageSellerForm";
import { SellerCard } from "./SellerCard";

const PhotoLightbox = dynamic(() => import("./PhotoLightbox").then((m) => m.PhotoLightbox), { ssr: false });
const ReportListingDialog = dynamic(() => import("./ReportListingDialog").then((m) => m.ReportListingDialog), { ssr: false });

interface ListingDetailViewProps {
  listingId: string;
  initialListing: MarketplaceListing;
  initialRelated: MarketplaceListing[];
  initialSellerCount: number;
  initialSellerStripeReady: boolean;
  initialReadySellerEmails?: string[];
  checkoutCancelled?: boolean;
}

export function ListingDetailView({
  listingId, initialListing, initialRelated, initialSellerCount,
  initialSellerStripeReady, initialReadySellerEmails, checkoutCancelled = false,
}: ListingDetailViewProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const detail = useListingDetail(listingId, {
    listing: initialListing, related: initialRelated, sellerListingCount: initialSellerCount,
    sellerStripeReady: initialSellerStripeReady, readySellerEmails: initialReadySellerEmails,
  });

  if (detail.status === "not-found") {
    return (
      <section className="mkt-empty" aria-labelledby="listing-removed-heading">
        <h1 id="listing-removed-heading">Listing removed</h1>
        <p className="mkt-detail-desc">This listing is no longer available on Campus Market.</p>
        <Link href="/" className="mkt-btn mkt-btn--primary">
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Marketplace</span>
        </Link>
      </section>
    );
  }

  const listing = detail.listing ?? initialListing;
  const relatedListings = detail.related;
  const sellerCount = Math.max(1, detail.sellerListingCount);
  const formattedPrice = formatPrice(listing.price);
  const isSold = listing.status === "sold";
  const canBuyNow = !isSold && listing.price >= 0.5 && detail.sellerStripeReady;
  const locationText = listing.campusArea ? `${listing.location}, ${listing.campusArea}` : listing.location;
  const paragraphs = listing.description.split(/\n+/).map((part) => part.trim()).filter(Boolean);

  return (
    <>
      <nav className="mkt-breadcrumb" aria-label="Breadcrumb">
        <Link href="/" className="mkt-breadcrumb-link">
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Marketplace</span>
        </Link>
        <ChevronRight size={14} aria-hidden="true" />
        <Link href={`/?category=${encodeURIComponent(listing.category)}`} className="mkt-breadcrumb-link">
          {listing.category}
        </Link>
      </nav>

      <div className="mkt-detail-grid">
        <ListingMediaStage listing={listing} onOpenLightbox={() => setLightboxOpen(true)} />

        <div className="mkt-detail-info">
          <div className="mkt-detail-header">
            <h1>{listing.title}</h1>
            <div className="mkt-detail-facts">
              <p className="mkt-detail-price num">{formattedPrice}</p>
              {isSold && <span className="mkt-sold-badge mkt-sold-badge--inline">Sold</span>}
            </div>
            <p className="mkt-detail-location">
              <MapPin size={15} aria-hidden="true" />
              <span>{locationText}</span>
            </p>
            <DetailActionBar
              listingId={listing.id} listingTitle={listing.title}
              onOpenReport={() => setReportOpen(true)}
            />
          </div>

          {paragraphs.map((paragraph, index) => (
            <p key={index} className="mkt-detail-desc">{paragraph}</p>
          ))}
          {listing.pickupNote && <p className="mkt-detail-desc">Pickup: {listing.pickupNote}</p>}

          <SellerCard
            listing={listing}
            sellerCount={sellerCount}
            showNoBuyNowNote={!isSold && listing.price >= 0.5 && !detail.sellerStripeReady}
          />

          {isSold ? (
            <section className="mkt-inquiry-panel" aria-labelledby="sold-notice-heading">
              <h2 id="sold-notice-heading">Listing sold</h2>
              <p className="mkt-detail-desc">This listing has been marked as sold by the seller.</p>
              <Link href={`/?category=${encodeURIComponent(listing.category)}&hideSold=1`} className="mkt-btn mkt-btn--primary">
                Browse available {listing.category}
              </Link>
            </section>
          ) : (
            <>
              {canBuyNow && (
                <BuyNowCard
                  listingId={listing.id}
                  priceUsd={listing.price}
                  checkoutCancelled={checkoutCancelled}
                />
              )}
              <MessageSellerForm
                listingId={listing.id}
                sellerName={listing.sellerName}
                secondarySubmit={canBuyNow}
                onMessageSent={detail.refresh}
              />
            </>
          )}

          <MeetupSafetyBox />
        </div>
      </div>

      {relatedListings.length > 0 && (
        <section className="mkt-related" aria-labelledby="related-listings-heading">
          <h2 id="related-listings-heading">More on the campus board</h2>
          <div className="mkt-listings-grid">
            {relatedListings.slice(0, 3).map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                viewMode="grid"
                buyNowReady={detail.readySellerEmails.has(item.sellerEmail.trim().toLowerCase())}
              />
            ))}
          </div>
        </section>
      )}

      {lightboxOpen && (
        <PhotoLightbox
          open={lightboxOpen} onClose={() => setLightboxOpen(false)}
          imageUrl={listing.imageUrl} imageAlt={listing.imageAlt}
          title={listing.title} priceLabel={formattedPrice}
        />
      )}

      {reportOpen && (
        <ReportListingDialog
          onClose={() => setReportOpen(false)} listingId={listing.id} listingTitle={listing.title}
        />
      )}
    </>
  );
}
