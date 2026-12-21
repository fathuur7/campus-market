"use client";

import Link from "next/link";
import { CheckCircle2, Clock, CreditCard, ShieldCheck } from "lucide-react";
import type { SellerConnectStatus } from "@/types/stripe";

interface SellerStatusCardProps {
  status: SellerConnectStatus | null;
  checking: boolean;
  verifying?: boolean;
}

function StatusFlag({ ready, readyLabel }: { ready: boolean; readyLabel: string }) {
  return (
    <span className={ready ? "mkt-status-val mkt-status-val--ok" : "mkt-status-val mkt-status-val--pending"}>
      {ready ? (
        <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{ready ? readyLabel : "Pending"}</span>
    </span>
  );
}

export function SellerStatusCard({ status, checking, verifying = false }: SellerStatusCardProps) {
  const statusTag =
    status === null ? null : status.onboardingComplete ? (
      <span className="mkt-tag mkt-tag--buy">Ready for Buy Now</span>
    ) : status.connected ? (
      <span className="mkt-tag mkt-tag--warn">Onboarding incomplete</span>
    ) : (
      <span className="mkt-tag">Not connected</span>
    );

  return (
    <div className="mkt-connect-stack">
      <section className="mkt-connect-card" aria-labelledby="seller-status-heading">
        <div className="mkt-status-head">
          <h2 id="seller-status-heading">Live Stripe status</h2>
          {statusTag}
        </div>

        {checking && status === null ? (
          <div className="mkt-connect-stack" role="status" aria-label="Checking Stripe account status">
            <div className="mkt-skeleton-line mkt-skeleton-line--med" aria-hidden="true" />
            <div className="mkt-skeleton-line" aria-hidden="true" />
            <div className="mkt-skeleton-line mkt-skeleton-line--short" aria-hidden="true" />
          </div>
        ) : status === null ? (
          <p className="mkt-detail-desc">
            Enter your listing email and choose Check status to inspect Stripe charges, payouts, and active listings.
          </p>
        ) : (
          <>
            <p className="mkt-seller-dept">Checked for {status.email}</p>

            {verifying ? (
              <p className="mkt-notice" role="status" aria-live="polite">
                Stripe received your details and is verifying your account. Checking status automatically{"\u2026"}
              </p>
            ) : null}

            <dl className="mkt-status-list">
              <div className="mkt-status-row">
                <dt>Charges enabled</dt>
                <dd><StatusFlag ready={status.chargesEnabled} readyLabel="Enabled" /></dd>
              </div>
              <div className="mkt-status-row">
                <dt>Payouts enabled</dt>
                <dd><StatusFlag ready={status.payoutsEnabled} readyLabel="Enabled" /></dd>
              </div>
              <div className="mkt-status-row">
                <dt>Details submitted</dt>
                <dd><StatusFlag ready={status.detailsSubmitted} readyLabel="Submitted" /></dd>
              </div>
              <div className="mkt-status-row">
                <dt>Connected account</dt>
                <dd className="num">{status.accountHint ?? "Not created yet"}</dd>
              </div>
              <div className="mkt-status-row">
                <dt>Active listings</dt>
                <dd className="num">{status.activeListingCount}</dd>
              </div>
            </dl>

            <div className="mkt-detail-facts">
              <Link
                href={`/?seller=${encodeURIComponent(status.email)}`}
                className="mkt-seller-more"
              >
                View all listings for {status.email}
              </Link>
            </div>
          </>
        )}
      </section>

      <aside className="mkt-testmode-box" aria-labelledby="stripe-testmode-heading">
        <h2 id="stripe-testmode-heading" className="mkt-safety-title">
          <ShieldCheck size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>Stripe test mode details</span>
        </h2>
        <ul className="mkt-safety-list">
          <li className="mkt-safety-item">
            <CreditCard size={14} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Test card: <span className="mkt-testmode-card">4242 4242 4242 4242</span> (any future expiry and 3-digit CVC).
            </span>
          </li>
          <li className="mkt-safety-item">
            <span>Architecture: Stripe Connect Standard Direct Charge settled directly on the seller account.</span>
          </li>
          <li className="mkt-safety-item">
            <span>Fee split: 90% goes to the seller and Campus Market collects a 10% application fee.</span>
          </li>
        </ul>
      </aside>
    </div>
  );
}
