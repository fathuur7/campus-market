import { NextRequest, NextResponse } from "next/server";
import { UUID_PATTERN } from "@/lib/marketplace/parseListing";
import { consumeRateLimits, type RateLimitRule } from "@/lib/marketplace/resendNotify";
import {
  extractClientIp,
  getSafeAppOrigin,
  getStripeClient,
  isStripeConfigured,
  normalizeSellerEmail,
} from "@/lib/stripe/client";
import {
  computeOrderBreakdown,
  MIN_STRIPE_CHARGE_CENTS,
  usdToCents,
} from "@/lib/stripe/fees";
import { syncSellerStripeAccountLive } from "@/lib/stripe/syncAccount";
import {
  getSupabaseServiceClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/serviceClient";

const RATE_MAX_PER_LISTING = 15;
const RATE_MAX_PER_IP = 20;

interface ListingCheckoutRow {
  id: string;
  title: string;
  price: number | string;
  category: string;
  condition: string;
  location: string;
  seller_email: string;
  image_url: string;
  status: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function errJson(error: string, status: number, extra?: Record<string, string>) {
  return NextResponse.json({ ok: false, ...extra, error }, { status });
}

function resolveHttpsImageUrl(imageUrl: string, origin: string): string | null {
  const trimmed = imageUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("https://")) return trimmed;
  if (trimmed.startsWith("/") && origin.startsWith("https://")) return `${origin}${trimmed}`;
  return null;
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("Invalid JSON request body.", 400);
  }
  if (!isRecord(body)) return errJson("Request body must be a JSON object.", 400);

  const listingId = typeof body.listingId === "string" ? body.listingId.trim() : "";
  if (!UUID_PATTERN.test(listingId)) return errJson("Invalid listing identifier.", 400);

  const ip = extractClientIp(request);
  const rules: RateLimitRule[] = [{ key: `stripe:checkout:listing:${listingId}`, max: RATE_MAX_PER_LISTING }];
  if (ip) rules.push({ key: `stripe:checkout:ip:${ip}`, max: RATE_MAX_PER_IP });
  if (!consumeRateLimits(rules)) {
    return NextResponse.json(
      { ok: false, code: "rate_limited", error: "Too many checkout requests. Please wait a minute." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  if (!isStripeConfigured() || !isSupabaseServiceConfigured()) {
    return errJson("Stripe checkout is not configured on this server.", 503);
  }

  const supabase = getSupabaseServiceClient();
  const { data: rawListing, error: listingError } = await supabase
    .from("listings")
    .select("id, title, price, category, condition, location, seller_email, image_url, status")
    .eq("id", listingId)
    .maybeSingle();

  if (listingError) return errJson("Could not load listing details.", 500);
  if (!rawListing) return errJson("Listing not found.", 404);

  const listing = rawListing as ListingCheckoutRow;
  if (listing.status === "sold") return errJson("This listing has already been sold.", 409);

  const numericPrice = typeof listing.price === "number" ? listing.price : Number(listing.price);
  let amountCents: number;
  try {
    amountCents = usdToCents(numericPrice);
  } catch {
    return errJson("Listing price is invalid for checkout.", 400);
  }
  if (amountCents < MIN_STRIPE_CHARGE_CENTS) {
    return errJson("Instant Buy requires a listing price of at least $0.50.", 400);
  }

  const sellerEmail = normalizeSellerEmail(listing.seller_email);
  if (sellerEmail === null) return errJson("Listing seller email is invalid.", 400);

  try {
    const synced = await syncSellerStripeAccountLive(sellerEmail);
    if (
      synced.row === null ||
      !synced.row.charges_enabled ||
      !synced.row.onboarding_complete
    ) {
      return errJson("This seller has not enabled Instant Buy payouts yet.", 400);
    }

    const breakdown = computeOrderBreakdown(amountCents);
    const origin = getSafeAppOrigin(request);
    const httpsImageUrl = resolveHttpsImageUrl(listing.image_url, origin);
    const stripe = getStripeClient();

    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: breakdown.amountCents,
              product_data: {
                name: listing.title.trim().slice(0, 120),
                description: `${listing.condition} | ${listing.category} | ${listing.location}`.slice(0, 250),
                ...(httpsImageUrl ? { images: [httpsImageUrl] } : {}),
              },
            },
          },
        ],
        payment_intent_data: {
          application_fee_amount: breakdown.platformFeeCents,
          metadata: { listing_id: listing.id, seller_email: sellerEmail },
        },
        metadata: {
          listing_id: listing.id,
          seller_email: sellerEmail,
          platform_fee_cents: String(breakdown.platformFeeCents),
        },
        success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}&listing=${listing.id}`,
        cancel_url: `${origin}/listing/${listing.id}?checkout=cancelled`,
      },
      { stripeAccount: synced.row.stripe_account_id },
    );

    if (!session.url) return errJson("Stripe did not return a checkout redirect URL.", 502);
    return NextResponse.json(
      { ok: true, url: session.url },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return errJson("Could not start Stripe Checkout right now.", 500);
  }
}
