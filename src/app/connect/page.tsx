import { Suspense } from "react";
import type { Metadata } from "next";
import { ConnectStripeStudio } from "@/components/connect/ConnectStripeStudio";

export const metadata: Metadata = {
  title: "Seller payouts, Campus Market",
  description:
    "Connect your seller email with Stripe to enable instant Buy Now checkout and receive 90% payouts directly.",
};

function ConnectStudioFallback() {
  return (
    <div className="mkt-connect-grid" role="status" aria-label="Loading seller payouts">
      <div className="mkt-connect-card" aria-hidden="true">
        <div className="mkt-skeleton-line mkt-skeleton-line--med" />
        <div className="mkt-skeleton-line" />
        <div className="mkt-skeleton-line mkt-skeleton-line--short" />
      </div>
      <div className="mkt-connect-card" aria-hidden="true">
        <div className="mkt-skeleton-line mkt-skeleton-line--short" />
        <div className="mkt-skeleton-line" />
        <div className="mkt-skeleton-line mkt-skeleton-line--med" />
      </div>
    </div>
  );
}

export default function ConnectStripePage() {
  return (
    <Suspense fallback={<ConnectStudioFallback />}>
      <ConnectStripeStudio />
    </Suspense>
  );
}
