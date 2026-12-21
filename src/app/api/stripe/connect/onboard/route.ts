import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { consumeRateLimits, type RateLimitRule } from "@/lib/marketplace/resendNotify";
import {
  extractClientIp,
  getSafeAppOrigin,
  getStripeClient,
  isStripeConfigured,
  normalizeSellerEmail,
} from "@/lib/stripe/client";
import {
  getSellerStripeAccountRow,
  isDeletedStripeAccountError,
  maskStripeAccountId,
  upsertSellerStripeAccountRow,
} from "@/lib/stripe/syncAccount";
import { isSupabaseServiceConfigured } from "@/lib/supabase/serviceClient";

const RATE_MAX_PER_EMAIL = 6;
const RATE_MAX_PER_IP = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function deriveDisplayName(email: string): string {
  const local = email.split("@")[0]?.replace(/[._+-]+/g, " ").trim() ?? "";
  return local.length >= 2 ? local.slice(0, 64) : "Campus Market Seller";
}

async function resolveOrCreateConnectAccount(
  stripe: Stripe,
  email: string,
): Promise<Stripe.Account> {
  const existing = await getSellerStripeAccountRow(email);
  if (existing !== null) {
    try {
      const retrieved = await stripe.accounts.retrieve(existing.stripe_account_id);
      if (!("deleted" in retrieved && retrieved.deleted)) {
        return retrieved;
      }
    } catch (error: unknown) {
      if (!isDeletedStripeAccountError(error)) {
        throw error;
      }
    }
  }

  const created = await stripe.v2.core.accounts.create({
    contact_email: email,
    display_name: deriveDisplayName(email),
    dashboard: "full",
    defaults: {
      responsibilities: {
        fees_collector: "stripe",
        losses_collector: "stripe",
      },
    },
    identity: {
      country: "us",
    },
    configuration: {
      merchant: {
        capabilities: {
          card_payments: { requested: true },
        },
      },
    },
  });

  return stripe.accounts.retrieve(created.id);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 },
    );
  }
  if (!isRecord(body)) {
    return NextResponse.json(
      { ok: false, error: "Request body must be a JSON object." },
      { status: 400 },
    );
  }

  const email = normalizeSellerEmail(body.email);
  if (email === null) {
    return NextResponse.json(
      { ok: false, error: "Enter a valid seller email address." },
      { status: 400 },
    );
  }

  const ip = extractClientIp(request);
  const rules: RateLimitRule[] = [
    { key: `stripe:onboard:email:${email}`, max: RATE_MAX_PER_EMAIL },
  ];
  if (ip) {
    rules.push({ key: `stripe:onboard:ip:${ip}`, max: RATE_MAX_PER_IP });
  }
  if (!consumeRateLimits(rules)) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        error: "Too many onboarding requests. Please wait a minute and try again.",
      },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  if (!isStripeConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Stripe Connect onboarding is not configured on this server." },
      { status: 503 },
    );
  }

  try {
    const stripe = getStripeClient();
    const account = await resolveOrCreateConnectAccount(stripe, email);
    await upsertSellerStripeAccountRow(email, account);

    const origin = getSafeAppOrigin(request);
    const encodedEmail = encodeURIComponent(email);
    const refreshUrl = `${origin}/connect?refresh=1&email=${encodedEmail}`;
    const returnUrl = `${origin}/connect?return=1&email=${encodedEmail}`;
    const isAlreadyOnboarded = Boolean(account.charges_enabled && account.details_submitted);

    const accountLink = await stripe.v2.core.accountLinks.create({
      account: account.id,
      use_case: isAlreadyOnboarded
        ? {
            type: "account_update",
            account_update: {
              refresh_url: refreshUrl,
              return_url: returnUrl,
            },
          }
        : {
            type: "account_onboarding",
            account_onboarding: {
              refresh_url: refreshUrl,
              return_url: returnUrl,
            },
          },
    });

    return NextResponse.json(
      {
        ok: true,
        url: accountLink.url,
        accountHint: maskStripeAccountId(account.id),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not start Stripe seller onboarding right now." },
      { status: 500 },
    );
  }
}
