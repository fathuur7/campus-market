import { Suspense } from "react";
import type { Metadata } from "next";
import { OrderSuccessView } from "@/components/checkout/OrderSuccessView";

export const metadata: Metadata = {
  title: "Order confirmed, Campus Market",
  description:
    "View your verified Stripe checkout receipt, fee breakdown, and seller details.",
};

function OrderSuccessFallback() {
  return (
    <div className="mkt-receipt-shell" role="status" aria-label="Loading order confirmation">
      <div className="mkt-receipt-card" aria-hidden="true">
        <div className="mkt-skeleton-line mkt-skeleton-line--med" />
        <div className="mkt-skeleton-line mkt-skeleton-line--short" />
        <div className="mkt-skeleton-line" />
        <div className="mkt-skeleton-line" />
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<OrderSuccessFallback />}>
      <OrderSuccessView />
    </Suspense>
  );
}
