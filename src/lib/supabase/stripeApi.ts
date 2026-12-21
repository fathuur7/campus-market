import { UUID_PATTERN } from "@/lib/marketplace/parseListing";
import {
  parseOrderReceipt,
  parseSellerConnectStatus,
  parseSellerOrderSummary,
} from "@/lib/stripe/parsers";
import { getSupabaseClient } from "@/lib/supabase/client";
import type {
  CheckoutResult,
  OnboardResult,
  OrderReceipt,
  SellerConnectStatus,
  SellerOrderSummary,
} from "@/types/stripe";

const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
const SESSION_ID_RE = /^cs_(test|live)_[A-Za-z0-9_]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readServerError(payload: unknown, fallback: string): string {
  return isRecord(payload) && typeof payload.error === "string" && payload.error.trim()
    ? payload.error.trim()
    : fallback;
}

function normalizeEmail(raw: string): string | null {
  if (/[\r\n]/.test(raw)) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254 || /\s/.test(trimmed)) return null;
  return EMAIL_RE.test(trimmed) ? trimmed : null;
}

async function fetchJson(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, cache: "no-store" });
  const payload: unknown = await res.json().catch(() => null);
  return { res, payload };
}

export async function fetchReadySellerEmails(): Promise<Set<string>> {
  const supabase = getSupabaseClient();
  if (supabase === null) return new Set();
  try {
    const { data, error } = await supabase.rpc("get_ready_seller_emails");
    if (error || !Array.isArray(data)) return new Set();
    const emails = new Set<string>();
    for (const row of data) {
      const raw = isRecord(row) ? row.seller_email : row;
      if (typeof raw === "string") {
        const normalized = normalizeEmail(raw);
        if (normalized !== null) emails.add(normalized);
      }
    }
    return emails;
  } catch {
    return new Set();
  }
}

export async function fetchSellerStripeReady(email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  const supabase = getSupabaseClient();
  if (normalized === null || supabase === null) return false;
  try {
    const { data, error } = await supabase.rpc("is_seller_stripe_ready", {
      p_seller_email: normalized,
    });
    return !error && data === true;
  } catch {
    return false;
  }
}

export async function startSellerOnboarding(email: string): Promise<OnboardResult> {
  const normalized = normalizeEmail(email);
  if (normalized === null) throw new Error("Enter a valid seller email address.");

  const { res, payload } = await fetchJson("/api/stripe/connect/onboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: normalized }),
  });
  if (!res.ok) throw new Error(readServerError(payload, "Could not start Stripe onboarding."));
  if (
    !isRecord(payload) ||
    typeof payload.url !== "string" ||
    !payload.url.trim() ||
    typeof payload.accountHint !== "string"
  ) {
    throw new Error("Server returned an unexpected onboarding response.");
  }
  return { ok: true, url: payload.url.trim(), accountHint: payload.accountHint.trim() };
}

export async function fetchSellerConnectStatus(email: string): Promise<SellerConnectStatus> {
  const normalized = normalizeEmail(email);
  if (normalized === null) throw new Error("Enter a valid seller email address.");

  const { res, payload } = await fetchJson(
    `/api/stripe/connect/status?email=${encodeURIComponent(normalized)}`,
  );
  if (!res.ok) throw new Error(readServerError(payload, "Could not load Stripe account status."));
  const status = isRecord(payload) ? parseSellerConnectStatus(payload.status) : null;
  if (status === null) throw new Error("Server returned an unexpected Stripe status payload.");
  return status;
}

export async function startBuyNowCheckout(listingId: string): Promise<CheckoutResult> {
  const trimmed = listingId.trim();
  if (!UUID_PATTERN.test(trimmed)) throw new Error("Invalid listing identifier.");

  const { res, payload } = await fetchJson("/api/stripe/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ listingId: trimmed }),
  });
  if (!res.ok) throw new Error(readServerError(payload, "Could not start Stripe Checkout."));
  if (!isRecord(payload) || typeof payload.url !== "string" || !payload.url.trim()) {
    throw new Error("Server returned an unexpected checkout response.");
  }
  return { ok: true, url: payload.url.trim() };
}

export async function fetchOrderReceipt(
  sessionId: string,
  listingId?: string,
): Promise<OrderReceipt | null> {
  const trimmedSession = sessionId.trim();
  if (!SESSION_ID_RE.test(trimmedSession)) {
    throw new Error("Invalid checkout session identifier.");
  }
  const trimmedListing = listingId?.trim() ?? "";
  const query = UUID_PATTERN.test(trimmedListing)
    ? `?listing=${encodeURIComponent(trimmedListing)}`
    : "";
  const { res, payload } = await fetchJson(
    `/api/stripe/orders/${encodeURIComponent(trimmedSession)}${query}`,
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(readServerError(payload, "Could not load your order receipt."));
  const receipt = isRecord(payload) ? parseOrderReceipt(payload.order) : null;
  if (receipt === null) throw new Error("Server returned an unexpected order receipt.");
  return receipt;
}

export async function fetchMySellerOrders(accessToken: string): Promise<SellerOrderSummary[]> {
  const token = accessToken.trim();
  if (!token) return [];
  const { res, payload } = await fetchJson("/api/stripe/connect/orders", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 503) return [];
  if (!res.ok) throw new Error(readServerError(payload, "Could not load your marketplace orders."));
  if (!isRecord(payload) || !Array.isArray(payload.orders)) return [];

  const orders: SellerOrderSummary[] = [];
  for (const row of payload.orders) {
    const parsed = parseSellerOrderSummary(row);
    if (parsed !== null) orders.push(parsed);
  }
  return orders;
}
