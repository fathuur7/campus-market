import { NextRequest, NextResponse } from "next/server";
import { consumeRateLimits, type RateLimitRule } from "@/lib/marketplace/resendNotify";
import {
  extractClientIp,
  isStripeConfigured,
  normalizeSellerEmail,
} from "@/lib/stripe/client";
import {
  buildSellerConnectStatus,
  countActiveListingsForEmail,
  getLiveSellerConnectStatus,
  getSellerStripeAccountRow,
} from "@/lib/stripe/syncAccount";
import { isSupabaseServiceConfigured } from "@/lib/supabase/serviceClient";

const RATE_MAX_PER_EMAIL = 30;
const RATE_MAX_PER_IP = 60;

export async function GET(request: NextRequest) {
  const email = normalizeSellerEmail(request.nextUrl.searchParams.get("email"));
  if (email === null) {
    return NextResponse.json(
      { ok: false, error: "Provide a valid seller email address." },
      { status: 400 },
    );
  }

  const ip = extractClientIp(request);
  const rules: RateLimitRule[] = [
    { key: `stripe:status:email:${email}`, max: RATE_MAX_PER_EMAIL },
  ];
  if (ip) {
    rules.push({ key: `stripe:status:ip:${ip}`, max: RATE_MAX_PER_IP });
  }
  if (!consumeRateLimits(rules)) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        error: "Too many status requests. Please wait a minute and try again.",
      },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  if (!isSupabaseServiceConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Seller payout status is not configured on this server." },
      { status: 503 },
    );
  }

  try {
    const status = isStripeConfigured()
      ? await getLiveSellerConnectStatus(email)
      : buildSellerConnectStatus(
          email,
          await getSellerStripeAccountRow(email),
          await countActiveListingsForEmail(email),
        );

    return NextResponse.json(
      { ok: true, status },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not load Stripe Connect status right now." },
      { status: 500 },
    );
  }
}
