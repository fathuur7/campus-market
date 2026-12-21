import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { UUID_PATTERN } from "@/lib/marketplace/parseListing";
import {
  getStripeClient,
  isStripeConfigured,
  STRIPE_ACCOUNT_ID_RE,
} from "@/lib/stripe/client";
import {
  OrderRecordError,
  recordCompletedStripeSession,
} from "@/lib/stripe/recordOrder";
import {
  getSupabaseServiceClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/serviceClient";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature")?.trim() ?? "";
  if (!signature) {
    return NextResponse.json(
      { ok: false, error: "Missing stripe-signature header." },
      { status: 400 },
    );
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  if (!webhookSecret || !isStripeConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Stripe webhook handling is not configured on this server." },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const stripe = getStripeClient();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid Stripe webhook signature." },
      { status: 400 },
    );
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const connectedAccountId = event.account?.trim() ?? "";
      const listingId = session.metadata?.listing_id?.trim() ?? "";

      if (
        STRIPE_ACCOUNT_ID_RE.test(connectedAccountId) &&
        session.payment_status === "paid" &&
        UUID_PATTERN.test(listingId)
      ) {
        await recordCompletedStripeSession(session, connectedAccountId);
      }
    } else if (event.type === "account.updated") {
      const account = event.data.object as Stripe.Account;
      const eventAccount = event.account?.trim() ?? "";
      if (eventAccount && eventAccount !== account.id) {
        return NextResponse.json(
          { ok: false, error: "Webhook account header does not match account payload." },
          { status: 403 },
        );
      }
      if (STRIPE_ACCOUNT_ID_RE.test(account.id)) {
        const supabase = getSupabaseServiceClient();
        const { error } = await supabase.rpc("sync_stripe_account_by_id", {
          p_stripe_account_id: account.id,
          p_charges_enabled: Boolean(account.charges_enabled),
          p_payouts_enabled: Boolean(account.payouts_enabled),
          p_details_submitted: Boolean(account.details_submitted),
        });
        if (error) {
          throw new Error("Could not sync Stripe account status.");
        }
      }
    }
  } catch (error: unknown) {
    if (error instanceof OrderRecordError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Webhook event processing failed." },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
