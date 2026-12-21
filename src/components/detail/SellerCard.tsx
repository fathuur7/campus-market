import Link from "next/link";
import { getFirstName, getInitials } from "@/lib/marketplace/formatters";
import type { MarketplaceListing } from "@/types/marketplace";

interface SellerCardProps {
  listing: MarketplaceListing;
  sellerCount: number;
}

export function SellerCard({ listing, sellerCount }: SellerCardProps) {
  const sellerFirst = getFirstName(listing.sellerName);
  const sellerSub = listing.campusArea
    ? `${listing.sellerDepartment}, ${listing.campusArea}`
    : listing.sellerDepartment;

  return (
    <div className="mkt-seller-block">
      <div className="mkt-seller-id">
        <span className="mkt-seller-avatar" aria-hidden="true">
          {getInitials(listing.sellerName)}
        </span>
        <div className="mkt-seller-meta">
          <span className="mkt-seller-name">{listing.sellerName}</span>
          <span className="mkt-seller-dept">{sellerSub}</span>
        </div>
      </div>

      <div className="mkt-seller-meta">
        <span className="mkt-seller-dept">{listing.sellerEmail}</span>
        <Link
          href={`/?seller=${encodeURIComponent(listing.sellerEmail)}`}
          className="mkt-seller-more"
        >
          View all <span className="num">{sellerCount}</span>{" "}
          {sellerCount === 1 ? "listing" : "listings"} by {sellerFirst}
        </Link>
      </div>
    </div>
  );
}
