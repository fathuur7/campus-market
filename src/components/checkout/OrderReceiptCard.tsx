import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { MarketplaceImage } from "@/components/ui/MarketplaceImage";
import { formatCentsUsd } from "@/lib/stripe/fees";
import type { OrderReceipt } from "@/types/stripe";

const RECEIPT_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

function formatReceiptDate(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "Just now";
  return `${RECEIPT_DATE_FMT.format(new Date(ts))} UTC`;
}

export function OrderReceiptCard({ receipt }: { receipt: OrderReceipt }) {
  return (
    <div className="mkt-receipt-shell">
      <article className="mkt-receipt-card" aria-labelledby="order-confirmed-heading">
        <header className="mkt-receipt-head">
          <div className="mkt-catalog-heading">
            <h1 id="order-confirmed-heading">Order confirmed</h1>
            <p className="mkt-catalog-sub">
              Payment verified by Stripe and recorded on Campus Market.
            </p>
          </div>
          <span className="mkt-tag mkt-tag--buy">
            <CheckCircle2 size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Saved in Supabase · Marked Sold</span>
          </span>
        </header>

        <div className="mkt-receipt-item">
          {receipt.listingImageUrl ? (
            <div className="mkt-receipt-thumb">
              <MarketplaceImage
                src={receipt.listingImageUrl}
                alt={receipt.listingTitle}
                sizes="88px"
                priority={false}
                compact
              />
            </div>
          ) : (
            <div className="mkt-receipt-thumb" aria-hidden="true" />
          )}
          <div className="mkt-receipt-meta">
            <h2>{receipt.listingTitle}</h2>
            <p className="mkt-seller-dept num">Order ID: {receipt.id}</p>
            <time dateTime={receipt.createdAt} className="mkt-seller-dept num" suppressHydrationWarning>
              {formatReceiptDate(receipt.createdAt)}
            </time>
          </div>
        </div>

        <dl className="mkt-fee-list">
          <div className="mkt-fee-row mkt-fee-row--emphasis">
            <dt>Amount paid</dt>
            <dd className="num">{formatCentsUsd(receipt.amountCents, receipt.currency)}</dd>
          </div>
          <div className="mkt-fee-row">
            <dt>Platform fee (10%)</dt>
            <dd className="num">{formatCentsUsd(receipt.platformFeeCents, receipt.currency)}</dd>
          </div>
          <div className="mkt-fee-row">
            <dt>Seller payout (90%)</dt>
            <dd className="num">{formatCentsUsd(receipt.sellerPayoutCents, receipt.currency)}</dd>
          </div>
          <div className="mkt-fee-row">
            <dt>Buyer email</dt>
            <dd>{receipt.buyerEmail || "Recorded at checkout"}</dd>
          </div>
          <div className="mkt-fee-row">
            <dt>Seller email</dt>
            <dd>{receipt.sellerEmail}</dd>
          </div>
        </dl>

        <div className="mkt-receipt-actions">
          {receipt.listingId ? (
            <>
              <Link href={`/listing/${receipt.listingId}`} className="mkt-btn mkt-btn--primary">
                View sold listing
              </Link>
              <Link href="/" className="mkt-btn">
                <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Back to Marketplace</span>
              </Link>
            </>
          ) : (
            <Link href="/" className="mkt-btn mkt-btn--primary">
              <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Back to Marketplace</span>
            </Link>
          )}
        </div>
      </article>
    </div>
  );
}
