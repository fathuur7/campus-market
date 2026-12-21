import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { parseSellerMessage, UUID_PATTERN } from "@/lib/marketplace/parseListing";
import {
  consumeRateLimits,
  sendResendNotification,
  type RateLimitRule,
} from "@/lib/marketplace/resendNotify";
import { getSafeAppOrigin } from "@/lib/stripe/client";
import { getSupabaseUrl } from "@/lib/supabase/client";

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const RATE_MAX_PER_USER = 5;
const RATE_MAX_PER_IP = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractClientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || null;
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  const tokenMatch = /^Bearer\s+(\S+)$/i.exec(authHeader);
  if (!tokenMatch) {
    return NextResponse.json({ ok: false, error: "Authentication token is required." }, { status: 401 });
  }
  const accessToken = tokenMatch[1];

  const supabaseUrl = getSupabaseUrl();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ ok: false, error: "Marketplace database is not configured." }, { status: 503 });
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: authData, error: authError } = await supabase.auth.getUser(accessToken);
  const authenticatedUserId = authData?.user?.id?.trim() ?? "";
  if (authError || !UUID_PATTERN.test(authenticatedUserId)) {
    return NextResponse.json(
      { ok: false, error: "Invalid or expired authentication token." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }
  if (!isRecord(body)) {
    return NextResponse.json({ ok: false, error: "Invalid inquiry payload." }, { status: 400 });
  }

  const listingId = typeof body.listingId === "string" ? body.listingId.trim() : "";
  const buyerName = (typeof body.buyerName === "string" ? body.buyerName.trim() : "") || "Campus Buyer";
  const buyerEmail = typeof body.buyerEmail === "string" ? body.buyerEmail.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!UUID_PATTERN.test(listingId)) {
    return NextResponse.json({ ok: false, error: "Invalid listing identifier." }, { status: 400 });
  }
  if (buyerName.length > 80) {
    return NextResponse.json({ ok: false, error: "Name must be 80 characters or fewer." }, { status: 400 });
  }
  if (buyerEmail.length > 254 || !EMAIL_PATTERN.test(buyerEmail)) {
    return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
  }
  if (message.length < 1 || message.length > 1000) {
    return NextResponse.json({ ok: false, error: "Message must be between 1 and 1000 characters." }, { status: 400 });
  }

  const ip = extractClientIp(request);
  const rateRules: RateLimitRule[] = [{ key: `u:${authenticatedUserId}`, max: RATE_MAX_PER_USER }];
  if (ip) {
    rateRules.push({ key: `ip:${ip}`, max: RATE_MAX_PER_IP });
  }
  if (!consumeRateLimits(rateRules)) {
    return NextResponse.json(
      {
        ok: false,
        code: "rate_limited",
        error: "Too many messages sent. Please wait a minute before sending another inquiry.",
      },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  const { data, error } = await supabase.rpc("create_listing_message", {
    p_listing_id: listingId,
    p_buyer_name: buyerName,
    p_buyer_email: buyerEmail,
    p_message: message,
  });

  if (error) {
    const code = error.code ?? "";
    if (code === "42501" || code.startsWith("PGRST30")) {
      return NextResponse.json({ ok: false, error: "Please refresh your session and try again." }, { status: 401 });
    }
    if (code === "P0002") {
      return NextResponse.json({ ok: false, error: "Listing not found." }, { status: 404 });
    }
    if (code === "22023" || code === "22P02") {
      return NextResponse.json({ ok: false, error: error.message || "Invalid inquiry details." }, { status: 400 });
    }
    return NextResponse.json({ ok: false, error: "Could not save your inquiry right now." }, { status: 500 });
  }

  if (!isRecord(data)) {
    return NextResponse.json({ ok: false, error: "Unexpected database response." }, { status: 500 });
  }

  const listingTitle = typeof data.listing_title === "string" ? data.listing_title : "Marketplace listing";
  const parsedMessage = parseSellerMessage(data.message, listingTitle);
  const sellerEmail = typeof data.seller_email === "string" ? data.seller_email.trim() : "";
  const sellerName = typeof data.seller_name === "string" ? data.seller_name.trim() : "Seller";
  const listingPrice = Number(data.listing_price ?? 0);

  if (!parsedMessage || !EMAIL_PATTERN.test(sellerEmail)) {
    return NextResponse.json({ ok: false, error: "Unexpected message record returned." }, { status: 500 });
  }

  const email = await sendResendNotification({
    sellerEmail,
    sellerName,
    buyerName: parsedMessage.buyerName,
    buyerEmail: parsedMessage.buyerEmail,
    listingId: parsedMessage.listingId,
    listingTitle,
    listingPrice: Number.isFinite(listingPrice) ? listingPrice : 0,
    message: parsedMessage.message,
    origin: getSafeAppOrigin(request),
  });

  return NextResponse.json({ ok: true, saved: true, message: parsedMessage, email }, { status: 201 });
}
