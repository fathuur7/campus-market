"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { ExternalLink, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { fetchSellerConnectStatus, startSellerOnboarding } from "@/lib/supabase/stripeApi";
import { noticeVariants } from "@/motion/variants";
import type { SellerConnectStatus } from "@/types/stripe";
import {
  getStoredConnectEmail, saveStoredConnectEmail,
  subscribeStoredConnectEmail, validateConnectEmail,
} from "./connectEmailStore";
import { SellerStatusCard } from "./SellerStatusCard";

function toErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export function ConnectStripeStudio() {
  const inputId = useId();
  const helpId = `${inputId}-help`;
  const searchParams = useSearchParams();
  const paramEmail = searchParams.get("email")?.trim() ?? "";
  const isReturn = searchParams.get("return") === "1";
  const isRefresh = searchParams.get("refresh") === "1";

  const storedEmail = useSyncExternalStore(subscribeStoredConnectEmail, getStoredConnectEmail, () => "");
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const email = emailDraft ?? (paramEmail || storedEmail);

  const [statusData, setStatusData] = useState<SellerConnectStatus | null>(null);
  const [checking, setChecking] = useState(() => Boolean(isReturn && paramEmail));
  const [onboarding, setOnboarding] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [returnedBanner, setReturnedBanner] = useState<string | null>(null);
  const requestRef = useRef(0);

  useEffect(() => {
    if (!isReturn || !paramEmail) return;
    const reqId = ++requestRef.current;
    void fetchSellerConnectStatus(paramEmail)
      .then((result) => {
        if (requestRef.current !== reqId) return;
        saveStoredConnectEmail(result.email);
        setStatusData(result);
        setError(null);
        setReturnedBanner(
          result.onboardingComplete
            ? "Returned from Stripe. Your account is active and eligible listings now show Buy Now."
            : "Returned from Stripe. Complete the remaining Stripe onboarding steps to enable Buy Now.",
        );
        setChecking(false);
      })
      .catch((err: unknown) => {
        if (requestRef.current !== reqId) return;
        setError(toErrorMessage(err, "Could not load Stripe account status."));
        setChecking(false);
      });
  }, [isReturn, paramEmail]);

  async function handleCheckStatus() {
    if (checking || onboarding) return;
    const check = validateConnectEmail(email);
    if (check.email === null) { setFieldError(check.error); return; }
    setFieldError(null);
    const reqId = ++requestRef.current;
    setChecking(true); setError(null); setReturnedBanner(null);
    try {
      const result = await fetchSellerConnectStatus(check.email);
      if (requestRef.current !== reqId) return;
      saveStoredConnectEmail(result.email);
      setStatusData(result);
    } catch (err: unknown) {
      if (requestRef.current === reqId) setError(toErrorMessage(err, "Could not load Stripe account status."));
    } finally {
      if (requestRef.current === reqId) setChecking(false);
    }
  }

  async function handleConnectSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (onboarding || checking) return;
    const check = validateConnectEmail(email);
    if (check.email === null) { setFieldError(check.error); return; }
    setFieldError(null); setOnboarding(true); setError(null); setReturnedBanner(null);
    try {
      saveStoredConnectEmail(check.email);
      const res = await startSellerOnboarding(check.email);
      window.location.assign(res.url);
    } catch (err: unknown) {
      setError(toErrorMessage(err, "Could not start Stripe onboarding."));
      setOnboarding(false);
    }
  }

  const primaryLabel = onboarding
    ? "Opening Stripe\u2026"
    : statusData?.onboardingComplete ? "Manage Stripe onboarding"
      : statusData?.connected ? "Continue Stripe setup" : "Connect with Stripe";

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
              onChange={(e) => { setEmailDraft(e.target.value); setFieldError(null); setError(null); }}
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
                key="returned" className={statusData?.onboardingComplete ? "mkt-notice mkt-notice--ok" : "mkt-notice"}
                role="status" aria-live="polite" variants={noticeVariants} initial="initial" animate="animate" exit="exit"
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
        <SellerStatusCard status={statusData} checking={checking} />
      </div>
    </div>
  );
}
