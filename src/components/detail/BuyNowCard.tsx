"use client";

import { useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { formatPrice } from "@/lib/marketplace/formatters";
import {
  computeOrderBreakdown,
  formatCentsUsd,
  usdToCents,
} from "@/lib/stripe/fees";
import { startBuyNowCheckout } from "@/lib/supabase/stripeApi";
import { noticeVariants } from "@/motion/variants";
import type { OrderBreakdown } from "@/types/stripe";

export interface BuyNowCardProps {
  listingId: string;
  priceUsd: number;
  checkoutCancelled?: boolean;
}

function getSafeBreakdown(priceUsd: number): OrderBreakdown | null {
  try {
    return computeOrderBreakdown(usdToCents(priceUsd));
  } catch {
    return null;
  }
}

export function BuyNowCard({
  listingId,
  priceUsd,
  checkoutCancelled = false,
}: BuyNowCardProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset submitting state when returning from Stripe Checkout via browser Back (bfcache).
  useEffect(() => {
    const handlePageShow = () => setSubmitting(false);
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const breakdown = getSafeBreakdown(priceUsd);
  if (breakdown === null) return null;

  async function handleBuyNow() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await startBuyNowCheckout(listingId);
      window.location.assign(res.url);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not start Stripe Checkout right now.",
      );
      setSubmitting(false);
    }
  }

  return (
    <section className="mkt-buy-panel" aria-labelledby="buy-now-heading">
      <div className="mkt-buy-head">
        <h2 id="buy-now-heading">Instant checkout</h2>
        <span className="mkt-tag mkt-tag--buy">Buy Now ready</span>
      </div>

      {checkoutCancelled ? (
        <div className="mkt-notice" role="status">
          Stripe Checkout was cancelled. No charge was made and this item is still available.
        </div>
      ) : null}

      <dl className="mkt-fee-list">
        <div className="mkt-fee-row mkt-fee-row--emphasis">
          <dt>Item price</dt>
          <dd className="num">{formatCentsUsd(breakdown.amountCents)}</dd>
        </div>
        <div className="mkt-fee-row">
          <dt>Seller payout (90%)</dt>
          <dd className="num">{formatCentsUsd(breakdown.sellerPayoutCents)}</dd>
        </div>
        <div className="mkt-fee-row">
          <dt>Platform fee (10%)</dt>
          <dd className="num">{formatCentsUsd(breakdown.platformFeeCents)}</dd>
        </div>
      </dl>

      <button
        type="button"
        className="mkt-btn mkt-btn--primary mkt-btn--full"
        disabled={submitting}
        onClick={() => void handleBuyNow()}
      >
        <CreditCard size={15} strokeWidth={1.75} aria-hidden="true" />
        <span>
          {submitting
            ? "Opening Stripe Checkout\u2026"
            : `Buy Now \u00b7 ${formatPrice(priceUsd)}`}
        </span>
      </button>

      <AnimatePresence>
        {error ? (
          <motion.div
            key="checkout-error"
            className="mkt-notice mkt-notice--error"
            role="alert"
            aria-live="polite"
            variants={noticeVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            {error}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
