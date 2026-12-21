import type Stripe from "stripe";
import { UUID_PATTERN } from "@/lib/marketplace/parseListing";
import { STRIPE_ACCOUNT_ID_RE, STRIPE_SESSION_ID_RE } from "@/lib/stripe/client";
import { computeOrderBreakdown, MIN_STRIPE_CHARGE_CENTS } from "@/lib/stripe/fees";
import { parseOrderReceipt, parseSellerOrderSummary } from "@/lib/stripe/parsers";
import { getSupabaseServiceClient } from "@/lib/supabase/serviceClient";
import type { OrderReceipt, SellerOrderSummary } from "@/types/stripe";

const CURRENCY_RE = /^[a-z]{3}$/;

export class OrderRecordError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "OrderRecordError";
    this.statusCode = statusCode;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function mapOrderRowToReceipt(row: unknown): OrderReceipt | null {
  return parseOrderReceipt(row);
}

export function mapOrderRowToSellerSummary(row: unknown): SellerOrderSummary | null {
  return parseSellerOrderSummary(row);
}

function extractPaymentIntent(session: Stripe.Checkout.Session): {
  paymentIntentId: string | null;
  applicationFeeAmount: number | null;
} {
  const pi = session.payment_intent;
  if (typeof pi === "string") {
    const trimmed = pi.trim();
    return { paymentIntentId: trimmed || null, applicationFeeAmount: null };
  }
  if (pi && typeof pi === "object" && typeof pi.id === "string") {
    const fee =
      typeof pi.application_fee_amount === "number" &&
      Number.isSafeInteger(pi.application_fee_amount)
        ? pi.application_fee_amount
        : null;
    return { paymentIntentId: pi.id.trim() || null, applicationFeeAmount: fee };
  }
  return { paymentIntentId: null, applicationFeeAmount: null };
}

function resolvePlatformFeeCents(
  amountCents: number,
  applicationFeeAmount: number | null,
  metadataFeeRaw: string | undefined,
): number {
  if (
    applicationFeeAmount !== null &&
    applicationFeeAmount >= 0 &&
    applicationFeeAmount < amountCents
  ) {
    return applicationFeeAmount;
  }
  if (typeof metadataFeeRaw === "string" && /^\d+$/.test(metadataFeeRaw.trim())) {
    const parsed = Number(metadataFeeRaw.trim());
    if (Number.isSafeInteger(parsed) && parsed >= 0 && parsed < amountCents) {
      return parsed;
    }
  }
  return computeOrderBreakdown(amountCents).platformFeeCents;
}

export async function recordCompletedStripeSession(
  session: Stripe.Checkout.Session,
  connectedAccountId: string,
): Promise<{ receipt: OrderReceipt; alreadyRecorded: boolean }> {
  const accountId = connectedAccountId.trim();
  const sessionId = session.id.trim();

  if (session.payment_status !== "paid") {
    throw new Error("Stripe Checkout Session has not been paid.");
  }
  if (!STRIPE_SESSION_ID_RE.test(sessionId)) {
    throw new Error("Invalid Stripe Checkout Session identifier.");
  }
  if (!STRIPE_ACCOUNT_ID_RE.test(accountId)) {
    throw new Error("Invalid Stripe connected account identifier.");
  }

  const listingId = session.metadata?.listing_id?.trim() ?? "";
  if (!UUID_PATTERN.test(listingId)) {
    throw new Error("Stripe Checkout Session is missing a valid listing_id.");
  }

  const amountCents = session.amount_total;
  if (
    typeof amountCents !== "number" ||
    !Number.isSafeInteger(amountCents) ||
    amountCents < MIN_STRIPE_CHARGE_CENTS
  ) {
    throw new Error("Stripe Checkout Session amount_total is invalid.");
  }

  const currency = (session.currency ?? "usd").trim().toLowerCase();
  if (!CURRENCY_RE.test(currency)) {
    throw new Error("Stripe Checkout Session currency is invalid.");
  }

  const { paymentIntentId, applicationFeeAmount } = extractPaymentIntent(session);
  const platformFeeCents = resolvePlatformFeeCents(
    amountCents,
    applicationFeeAmount,
    session.metadata?.platform_fee_cents,
  );
  const buyerEmail = (session.customer_details?.email ?? session.customer_email ?? "").trim();
  const buyerName = (session.customer_details?.name ?? "").trim();

  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase.rpc("complete_stripe_checkout_order", {
    p_listing_id: listingId,
    p_checkout_session_id: sessionId,
    p_payment_intent_id: paymentIntentId,
    p_stripe_account_id: accountId,
    p_buyer_email: buyerEmail,
    p_buyer_name: buyerName,
    p_currency: currency,
    p_amount_cents: amountCents,
    p_platform_fee_cents: platformFeeCents,
  });

  if (error) {
    const code = error.code ?? "";
    if (code === "42501") {
      throw new OrderRecordError(
        error.message || "Stripe account does not match the listing seller.",
        403,
      );
    }
    if (code === "22023" || code === "22P02") {
      throw new OrderRecordError(error.message || "Invalid Stripe order payload.", 400);
    }
    throw new Error(error.message || "Could not record completed Stripe order.");
  }
  if (!isRecord(data)) {
    throw new Error("Unexpected order response from database.");
  }

  const receipt = mapOrderRowToReceipt(data.order);
  if (receipt === null) {
    throw new Error("Database returned an invalid order receipt.");
  }

  return {
    receipt,
    alreadyRecorded: Boolean(data.already_recorded),
  };
}
