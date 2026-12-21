import Link from "next/link";
import { CreditCard } from "lucide-react";
import { MarketplaceImage } from "@/components/ui/MarketplaceImage";
import { formatListedAge } from "@/lib/marketplace/formatters";
import { formatCentsUsd } from "@/lib/stripe/fees";
import type { SellerOrderSummary } from "@/types/stripe";

interface SellerOrdersListProps {
  orders: readonly SellerOrderSummary[];
}

export function SellerOrdersList({ orders }: SellerOrdersListProps) {
  return (
    <section className="mkt-related" aria-labelledby="seller-orders-heading">
      <h2 id="seller-orders-heading">
        Paid Stripe orders (<span className="num">{orders.length}</span>)
      </h2>

      {orders.length === 0 ? (
        <div className="mkt-empty">
          <p className="mkt-detail-desc">
            No paid Stripe orders yet. Connect your listing email with Stripe so buyers can purchase items directly with Buy Now.
          </p>
          <Link href="/connect" className="mkt-btn mkt-btn--sm">
            <CreditCard size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Set up seller payouts</span>
          </Link>
        </div>
      ) : (
        <div className="mkt-orders-wrap">
          <table className="mkt-orders-table">
            <thead>
              <tr>
                <th scope="col">Listing</th>
                <th scope="col">Buyer</th>
                <th scope="col">Date</th>
                <th scope="col" className="mkt-orders-num">Paid</th>
                <th scope="col" className="mkt-orders-num">Fee (10%)</th>
                <th scope="col" className="mkt-orders-num">Payout (90%)</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <div className="mkt-orders-item">
                      {order.listingImageUrl ? (
                        <div className="mkt-orders-thumb">
                          <MarketplaceImage
                            src={order.listingImageUrl}
                            alt={order.listingTitle}
                            sizes="72px"
                            priority={false}
                            compact
                          />
                        </div>
                      ) : null}
                      {order.listingId ? (
                        <Link href={`/listing/${order.listingId}`} className="mkt-seller-name">
                          {order.listingTitle}
                        </Link>
                      ) : (
                        <span className="mkt-seller-name">{order.listingTitle}</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="mkt-seller-meta">
                      <span className="mkt-seller-name">
                        {order.buyerName || "Campus buyer"}
                      </span>
                      <span className="mkt-seller-dept">
                        {order.buyerEmail || "Recorded at checkout"}
                      </span>
                    </div>
                  </td>
                  <td>
                    <time
                      dateTime={order.createdAt}
                      className="mkt-card-age num"
                      suppressHydrationWarning
                    >
                      {formatListedAge(order.createdAt)}
                    </time>
                  </td>
                  <td className="mkt-orders-num">
                    {formatCentsUsd(order.amountCents, order.currency)}
                  </td>
                  <td className="mkt-orders-num">
                    {formatCentsUsd(order.platformFeeCents, order.currency)}
                  </td>
                  <td className="mkt-orders-num">
                    {formatCentsUsd(order.sellerPayoutCents, order.currency)}
                  </td>
                  <td>
                    <span
                      className={
                        order.status === "paid"
                          ? "mkt-tag mkt-tag--buy"
                          : "mkt-tag"
                      }
                    >
                      {order.status === "paid" ? "Paid" : "Refunded"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
