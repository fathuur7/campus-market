import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { UUID_PATTERN } from "@/lib/marketplace/parseListing";
import { consumeRateLimits, type RateLimitRule } from "@/lib/marketplace/resendNotify";
import { extractClientIp } from "@/lib/stripe/client";
import { mapOrderRowToSellerSummary } from "@/lib/stripe/recordOrder";
import { getSupabaseUrl } from "@/lib/supabase/client";
import {
  getSupabaseServiceClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/serviceClient";
import type { SellerOrderSummary } from "@/types/stripe";

const RATE_MAX_PER_USER = 30;
const RATE_MAX_PER_IP = 60;
const SELLER_ORDER_COLUMNS =
  "id, listing_id, listing_title, listing_image_url, buyer_name, buyer_email, currency, amount_cents, platform_fee_cents, seller_payout_cents, status, created_at";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  const tokenMatch = /^Bearer\s+(\S+)$/i.exec(authHeader);
  if (!tokenMatch) {
    return NextResponse.json(
      { ok: false, error: "Authentication token is required." },
      { status: 401 },
    );
  }
  const accessToken = tokenMatch[1];

  const supabaseUrl = getSupabaseUrl();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (!supabaseUrl || !anonKey || !isSupabaseServiceConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Seller orders are not configured on this server." },
      { status: 503 },
    );
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
  const authenticatedUserId = authData?.user?.id?.trim() ?? "";
  if (authError || !UUID_PATTERN.test(authenticatedUserId)) {
    return NextResponse.json(
      { ok: false, error: "Invalid or expired authentication token." },
      { status: 401 },
    );
  }

  const ip = extractClientIp(request);
  const rules: RateLimitRule[] = [
    { key: `stripe:seller-orders:u:${authenticatedUserId}`, max: RATE_MAX_PER_USER },
  ];
  if (ip) rules.push({ key: `stripe:seller-orders:ip:${ip}`, max: RATE_MAX_PER_IP });
  if (!consumeRateLimits(rules)) {
    return NextResponse.json(
      { ok: false, code: "rate_limited", error: "Too many order requests. Please wait a minute." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  const serviceClient = getSupabaseServiceClient();
  const { data: ownedRows, error: ownedError } = await serviceClient
    .from("listings")
    .select("id")
    .eq("owner_id", authenticatedUserId)
    .limit(500);

  if (ownedError) {
    return NextResponse.json(
      { ok: false, error: "Could not load your owned listings." },
      { status: 500 },
    );
  }

  const ownedIds: string[] = [];
  for (const row of Array.isArray(ownedRows) ? ownedRows : []) {
    const id = typeof row.id === "string" ? row.id.trim() : "";
    if (UUID_PATTERN.test(id)) ownedIds.push(id);
  }

  if (ownedIds.length === 0) {
    return NextResponse.json(
      { ok: true, orders: [] },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { data: orderRows, error: ordersError } = await serviceClient
    .from("orders")
    .select(SELLER_ORDER_COLUMNS)
    .in("listing_id", ownedIds)
    .order("created_at", { ascending: false })
    .limit(100);

  if (ordersError) {
    return NextResponse.json(
      { ok: false, error: "Could not load your marketplace orders." },
      { status: 500 },
    );
  }

  const orders: SellerOrderSummary[] = [];
  for (const row of Array.isArray(orderRows) ? orderRows : []) {
    const parsed = mapOrderRowToSellerSummary(row);
    if (parsed !== null) orders.push(parsed);
  }

  return NextResponse.json(
    { ok: true, orders },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
