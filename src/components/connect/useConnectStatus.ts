"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { fetchSellerConnectStatus, startSellerOnboarding } from "@/lib/supabase/stripeApi";
import type { SellerConnectStatus } from "@/types/stripe";
import {
  getStoredConnectEmail, saveStoredConnectEmail,
  subscribeStoredConnectEmail, validateConnectEmail,
} from "./connectEmailStore";

const POLL_INTERVAL_MS = 5000;
const MAX_POLL_ATTEMPTS = 12;

function toErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

function getReturnMessage(result: SellerConnectStatus): string {
  if (result.onboardingComplete) {
    return "Returned from Stripe. Your account is active and eligible listings now show Buy Now.";
  }
  if (result.detailsSubmitted) {
    return "Returned from Stripe. Your details were submitted and Stripe is verifying your account.";
  }
  return "Returned from Stripe. Complete the remaining Stripe onboarding steps to enable Buy Now.";
}

export function useConnectStatus(paramEmail: string, isReturn: boolean) {
  const storedEmail = useSyncExternalStore(
    subscribeStoredConnectEmail, getStoredConnectEmail, () => "",
  );
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const email = emailDraft ?? (paramEmail || storedEmail);

  const [statusData, setStatusData] = useState<SellerConnectStatus | null>(null);
  const [manualChecking, setManualChecking] = useState(false);
  const [autoSettledTarget, setAutoSettledTarget] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [returnedBanner, setReturnedBanner] = useState<string | null>(null);
  const [pollState, setPollState] = useState({ email: "", attempts: 0 });
  const requestRef = useRef(0);

  const autoTarget = useMemo(
    () => validateConnectEmail(paramEmail || storedEmail).email,
    [paramEmail, storedEmail],
  );
  const needsAutoFetch = emailDraft === null && autoTarget !== null && autoSettledTarget !== autoTarget;
  const checking = manualChecking || needsAutoFetch;

  const activeStatus =
    statusData && statusData.email.toLowerCase() === email.trim().toLowerCase() ? statusData : null;
  const isPendingVerification = Boolean(
    activeStatus?.connected && activeStatus.detailsSubmitted && !activeStatus.onboardingComplete,
  );
  const pollEmail = isPendingVerification && activeStatus ? activeStatus.email : null;
  const pollAttempts = pollEmail !== null && pollState.email === pollEmail ? pollState.attempts : 0;
  const isAutoPolling = pollEmail !== null && pollAttempts < MAX_POLL_ATTEMPTS && !onboarding;

  // Reset onboarding lock when returning from Stripe via browser Back (bfcache).
  useEffect(() => {
    const handlePageShow = () => setOnboarding(false);
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    if (!needsAutoFetch || autoTarget === null) return;
    let cancelled = false;
    const reqId = ++requestRef.current;
    const target = autoTarget;
    void fetchSellerConnectStatus(target)
      .then((result) => {
        if (cancelled || requestRef.current !== reqId) return;
        saveStoredConnectEmail(result.email);
        setStatusData(result);
        setError(null);
        if (isReturn && paramEmail && result.email.toLowerCase() === paramEmail.toLowerCase()) {
          setReturnedBanner(getReturnMessage(result));
        }
        setAutoSettledTarget(target);
      })
      .catch((err: unknown) => {
        if (cancelled || requestRef.current !== reqId) return;
        setError(toErrorMessage(err, "Could not load Stripe account status."));
        setAutoSettledTarget(target);
      });
    return () => { cancelled = true; };
  }, [needsAutoFetch, autoTarget, isReturn, paramEmail]);

  useEffect(() => {
    if (!isAutoPolling || pollEmail === null) return;
    let cancelled = false;
    const advancePoll = () =>
      setPollState((prev) => ({ email: pollEmail, attempts: prev.email === pollEmail ? prev.attempts + 1 : 1 }));
    const timer = setTimeout(() => {
      const reqId = ++requestRef.current;
      void fetchSellerConnectStatus(pollEmail)
        .then((result) => {
          if (cancelled || requestRef.current !== reqId) return;
          setStatusData(result);
          if (result.onboardingComplete) {
            setReturnedBanner((prev) =>
              prev ? "Stripe verification completed. Your account is active and eligible listings now show Buy Now." : null,
            );
          }
          advancePoll();
        })
        .catch(() => {
          if (!cancelled && requestRef.current === reqId) advancePoll();
        });
    }, POLL_INTERVAL_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [isAutoPolling, pollEmail, pollAttempts]);

  function handleEmailChange(nextValue: string) {
    requestRef.current += 1;
    setEmailDraft(nextValue);
    setManualChecking(false); setFieldError(null); setError(null); setReturnedBanner(null);
  }

  async function handleCheckStatus() {
    if (checking || onboarding) return;
    const check = validateConnectEmail(email);
    if (check.email === null) { setFieldError(check.error); return; }
    setFieldError(null);
    const reqId = ++requestRef.current;
    setManualChecking(true); setError(null); setReturnedBanner(null);
    setPollState({ email: "", attempts: 0 });
    try {
      const result = await fetchSellerConnectStatus(check.email);
      if (requestRef.current !== reqId) return;
      saveStoredConnectEmail(result.email);
      setStatusData(result);
      setAutoSettledTarget(result.email);
    } catch (err: unknown) {
      if (requestRef.current === reqId) setError(toErrorMessage(err, "Could not load Stripe account status."));
    } finally {
      if (requestRef.current === reqId) setManualChecking(false);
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

  return {
    email, activeStatus, checking, onboarding, isAutoPolling,
    fieldError, error, returnedBanner,
    handleEmailChange, handleCheckStatus, handleConnectSubmit,
  };
}
