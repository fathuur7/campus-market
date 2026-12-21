import Link from "next/link";
import { Mail } from "lucide-react";
import { formatListedAge } from "@/lib/marketplace/formatters";
import type { SellerInboxMessage } from "@/types/marketplace";

interface SellerInboxListProps {
  inquiries: readonly SellerInboxMessage[];
}

export function SellerInboxList({ inquiries }: SellerInboxListProps) {
  return (
    <section className="mkt-related" aria-labelledby="seller-inbox-heading">
      <h2 id="seller-inbox-heading">
        Recent buyer inquiries (<span className="num">{inquiries.length}</span>)
      </h2>

      {inquiries.length === 0 ? (
        <div className="mkt-empty">
          <p className="mkt-detail-desc">
            No buyer inquiries yet. Messages sent on your listings appear here automatically.
          </p>
        </div>
      ) : (
        <ul className="mkt-inbox-list">
          {inquiries.map((inquiry) => (
            <li key={inquiry.id} className="mkt-inbox-item">
              <div className="mkt-inbox-head">
                <Link
                  href={`/listing/${inquiry.listingId}`}
                  className="mkt-breadcrumb-link"
                >
                  {inquiry.listingTitle}
                </Link>
                <time
                  dateTime={inquiry.createdAt}
                  className="mkt-card-age num"
                  suppressHydrationWarning
                >
                  {formatListedAge(inquiry.createdAt)}
                </time>
              </div>

              <p className="mkt-seller-dept">
                From {inquiry.buyerName} ({inquiry.buyerEmail})
              </p>

              <p className="mkt-detail-desc">{inquiry.message}</p>

              <div className="mkt-detail-facts">
                <a
                  href={`mailto:${inquiry.buyerEmail}?subject=${encodeURIComponent(`Re: ${inquiry.listingTitle}`)}`}
                  className="mkt-btn mkt-btn--sm"
                >
                  <Mail size={14} aria-hidden="true" />
                  <span>Reply by email</span>
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
