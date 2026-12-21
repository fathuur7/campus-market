"use client";

import { useId } from "react";
import { useSearchParams } from "next/navigation";
import { ExternalLink, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { noticeVariants } from "@/motion/variants";
import { SellerStatusCard } from "./SellerStatusCard";
import { useConnectStatus } from "./useConnectStatus";

export function ConnectStripeStudio() {
  const inputId = useId();
  const helpId = `${inputId}-help`;
  const searchParams = useSearchParams();
  const paramEmail = searchParams.get("email")?.trim() ?? "";
  const isReturn = searchParams.get("return") === "1";
  const isRefresh = searchParams.get("refresh") === "1";

  const {
    email, activeStatus, checking, onboarding, isAutoPolling,
    fieldError, error, returnedBanner,
    handleEmailChange, handleCheckStatus, handleConnectSubmit,
  } = useConnectStatus(paramEmail, isReturn);

  const primaryLabel = onboarding
    ? "Opening Stripe\u2026"
    : activeStatus?.onboardingComplete
      ? "Manage Stripe onboarding"
      : activeStatus?.connected
        ? "Continue Stripe setup"
        : "Connect with Stripe";

  return (
    <div className="mkt-catalog">
      <header className="mkt-create-head">
        <h1>Connect with Stripe</h1>
        <p className="mkt-create-sub">
          No Campus Market login required. Enter the email you use on your listings so buyers get a Buy Now button; you receive 90% via Stripe Direct Charge and Campus Market keeps a 10% platform fee.
        </p>
      </header>

      {isRefresh && (
        <div className="mkt-notice" role="status">
          Your previous Stripe onboarding link expired or was interrupted. Submit your email below to generate a fresh link.
        </div>
      )}

      <div className="mkt-connect-grid">
        <form className="mkt-connect-card" onSubmit={(e) => void handleConnectSubmit(e)} noValidate>
          <h2>Seller email</h2>
          <p className="mkt-detail-desc">
            Use the exact contact email shown on your listings. Available items priced at $0.50 or more automatically enable Buy Now once Stripe activates charges.
          </p>
          <div className="mkt-field">
            <label className="mkt-label" htmlFor={inputId}>Listing contact email</label>
            <input
              id={inputId} name="sellerEmail" type="email" autoComplete="email" required
              className="mkt-input" placeholder="you@campus.edu"
              value={email} aria-invalid={Boolean(fieldError)} aria-describedby={helpId}
              onChange={(e) => handleEmailChange(e.target.value)}
            />
            <p id={helpId} className={fieldError ? "mkt-helper mkt-helper--error" : "mkt-helper"} role={fieldError ? "alert" : undefined}>
              {fieldError ?? "Matches the Contact email field on your published listings."}
            </p>
          </div>
          <div className="mkt-connect-actions">
            <button type="submit" className="mkt-btn mkt-btn--primary" disabled={onboarding || checking}>
              <ExternalLink size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{primaryLabel}</span>
            </button>
            <button type="button" className="mkt-btn" disabled={checking || onboarding} onClick={() => void handleCheckStatus()}>
              <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{checking ? "Checking\u2026" : "Check status"}</span>
            </button>
          </div>
          <AnimatePresence>
            {returnedBanner && (
              <motion.div
                key="returned"
                className={activeStatus?.onboardingComplete ? "mkt-notice mkt-notice--ok" : "mkt-notice"}
                role="status" aria-live="polite"
                variants={noticeVariants} initial="initial" animate="animate" exit="exit"
              >
                {returnedBanner}
              </motion.div>
            )}
            {error && (
              <motion.div
                key="error" className="mkt-notice mkt-notice--error" role="alert" aria-live="polite"
                variants={noticeVariants} initial="initial" animate="animate" exit="exit"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>
        </form>
        <SellerStatusCard
          status={activeStatus}
          checking={checking}
          verifying={isAutoPolling}
        />
      </div>
    </div>
  );
}
