import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { UUID_PATTERN } from "@/lib/marketplace/parseListing";
import { consumeRateLimits } from "@/lib/marketplace/resendNotify";
import {
  extractClientIp,
  getStripeClient,
  isStripeConfigured,
  normalizeSellerEmail,
  STRIPE_SESSION_ID_RE,
} from "@/lib/stripe/client";
import {
  mapOrderRowToReceipt,
  recordCompletedStripeSession,
} from "@/lib/stripe/recordOrder";
import { getSellerStripeAccountRow } from "@/lib/stripe/syncAccount";
import {
  getSupabaseServiceClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/serviceClient";

const RATE_MAX_PER_IP = 60;
const ORDER_COLUMNS =
  "id, listing_id, stripe_checkout_session_id, listing_title, listing_image_url, seller_email, buyer_email, buyer_name, currency, amount_cents, platform_fee_cents, seller_payout_cents, status, created_at";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

function isStripeNotFound(error: unknown): boolean {
  return (
    error instanceof Stripe.errors.StripeError &&
    (error.statusCode === 404 || error.code === "resource_missing")
  );
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { sessionId: rawSessionId } = await context.params;
  const sessionId = rawSessionId.trim();
  if (!STRIPE_SESSION_ID_RE.test(sessionId)) {
    return NextResponse.json(
      { ok: false, error: "Invalid Stripe Checkout Session identifier." },
      { status: 400 },
    );
  }

  const ip = extractClientIp(request);
  if (ip && !consumeRateLimits([{ key: `stripe:order:ip:${ip}`, max: RATE_MAX_PER_IP }])) {
    return NextResponse.json(
      { ok: false, code: "rate_limited", error: "Too many receipt requests. Please wait a minute." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  if (!isSupabaseServiceConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Order lookup is not configured on this server." },
      { status: 503 },
    );
  }

  const supabase = getSupabaseServiceClient();
  const { data: existing, error: orderError } = await supabase
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("stripe_checkout_session_id", sessionId)
    .maybeSingle();

  if (orderError) {
    return NextResponse.json({ ok: false, error: "Could not look up order." }, { status: 500 });
  }

  if (existing) {
    const receipt = mapOrderRowToReceipt(existing);
    if (receipt !== null) {
      return NextResponse.json(
        { ok: true, order: receipt },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const listingId = request.nextUrl.searchParams.get("listing")?.trim() ?? "";
  if (!UUID_PATTERN.test(listingId) || !isStripeConfigured()) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }

  const { data: listingRow, error: listingError } = await supabase
    .from("listings")
    .select("id, seller_email")
    .eq("id", listingId)
    .maybeSingle();

  if (listingError) {
    return NextResponse.json({ ok: false, error: "Could not verify listing order." }, { status: 500 });
  }
  const sellerEmail = normalizeSellerEmail(
    listingRow && typeof listingRow.seller_email === "string" ? listingRow.seller_email : null,
  );
  if (sellerEmail === null) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }

  const sellerAccount = await getSellerStripeAccountRow(sellerEmail);
  if (sellerAccount === null) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }

  try {
    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(
      sessionId,
      { expand: ["payment_intent"] },
      { stripeAccount: sellerAccount.stripe_account_id },
    );

    if (
      session.payment_status !== "paid" ||
      session.metadata?.listing_id?.trim() !== listingId
    ) {
      return NextResponse.json(
        { ok: false, error: "Order has not been paid yet." },
        { status: 404 },
      );
    }

    const { receipt } = await recordCompletedStripeSession(
      session,
      sellerAccount.stripe_account_id,
    );
    return NextResponse.json(
      { ok: true, order: receipt },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error: unknown) {
    if (isStripeNotFound(error)) {
      return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
    }
    return NextResponse.json(
      { ok: false, error: "Could not finalize order receipt right now." },
      { status: 500 },
    );
  }
}
