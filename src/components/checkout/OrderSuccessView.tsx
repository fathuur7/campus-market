"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { fetchOrderReceipt } from "@/lib/supabase/stripeApi";
import type { OrderReceipt } from "@/types/stripe";
import { OrderReceiptCard } from "./OrderReceiptCard";

const MAX_AUTO_RETRIES = 4;
const RETRY_DELAY_MS = 2000;

interface ReceiptState {
  phase: "loading" | "ready" | "error";
  receipt: OrderReceipt | null;
  error: string | null;
}

function OrderSuccessContent({
  sessionId,
  listingId,
}: {
  sessionId: string;
  listingId: string;
}) {
  const [retryTick, setRetryTick] = useState(0);
  const [state, setState] = useState<ReceiptState>(() =>
    sessionId
      ? { phase: "loading", receipt: null, error: null }
      : {
          phase: "error",
          receipt: null,
          error: "Missing Stripe checkout session identifier in the return URL.",
        },
  );
  const requestRef = useRef(0);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const reqId = ++requestRef.current;

    const attemptFetch = (retryCount: number) => {
      void fetchOrderReceipt(sessionId, listingId || undefined)
        .then((receipt) => {
          if (cancelled || requestRef.current !== reqId) return;
          if (receipt !== null) {
            setState({ phase: "ready", receipt, error: null });
            return;
          }
          if (retryCount < MAX_AUTO_RETRIES) {
            retryTimer = setTimeout(() => {
              retryTimer = null;
              if (!cancelled && requestRef.current === reqId) {
                attemptFetch(retryCount + 1);
              }
            }, RETRY_DELAY_MS);
            return;
          }
          setState({
            phase: "error",
            receipt: null,
            error: "Order confirmation is still finalizing. Wait a moment and try again.",
          });
        })
        .catch((err: unknown) => {
          if (cancelled || requestRef.current !== reqId) return;
          setState({
            phase: "error",
            receipt: null,
            error:
              err instanceof Error
                ? err.message
                : "Could not load your order receipt right now.",
          });
        });
    };

    attemptFetch(0);

    return () => {
      cancelled = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
    };
  }, [sessionId, listingId, retryTick]);

  function handleRetry() {
    setState({ phase: "loading", receipt: null, error: null });
    setRetryTick((tick) => tick + 1);
  }

  if (state.phase === "loading") {
    return (
      <div className="mkt-receipt-shell" role="status" aria-live="polite" aria-label="Verifying Stripe checkout order">
        <div className="mkt-receipt-card">
          <p className="mkt-detail-desc">
            Confirming payment with Stripe and Supabase{"\u2026"}
          </p>
          <div className="mkt-skeleton-line mkt-skeleton-line--med" aria-hidden="true" />
          <div className="mkt-skeleton-line mkt-skeleton-line--short" aria-hidden="true" />
          <div className="mkt-skeleton-line" aria-hidden="true" />
          <div className="mkt-skeleton-line" aria-hidden="true" />
          <div className="mkt-skeleton-line mkt-skeleton-line--med" aria-hidden="true" />
        </div>
      </div>
    );
  }

  if (state.phase === "error" || state.receipt === null) {
    return (
      <div className="mkt-receipt-shell">
        <section className="mkt-receipt-card" role="alert" aria-labelledby="receipt-error-heading">
          <h1 id="receipt-error-heading">Order receipt unavailable</h1>
          <p className="mkt-notice mkt-notice--error">
            {state.error ?? "We could not find a confirmed order for this checkout session."}
          </p>
          <div className="mkt-receipt-actions">
            {sessionId ? (
              <button type="button" className="mkt-btn mkt-btn--primary" onClick={handleRetry}>
                <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Retry verification</span>
              </button>
            ) : null}
            <Link href="/" className={sessionId ? "mkt-btn" : "mkt-btn mkt-btn--primary"}>
              <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Back to Marketplace</span>
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return <OrderReceiptCard receipt={state.receipt} />;
}

export function OrderSuccessView() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id")?.trim() ?? "";
  const listingId = searchParams.get("listing")?.trim() ?? "";
  return (
    <OrderSuccessContent
      key={`${sessionId}:${listingId}`}
      sessionId={sessionId}
      listingId={listingId}
    />
  );
}
