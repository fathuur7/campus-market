import Stripe from "stripe";
import { getStripeClient, STRIPE_ACCOUNT_ID_RE } from "@/lib/stripe/client";
import { getSupabaseServiceClient } from "@/lib/supabase/serviceClient";
import type { SellerConnectStatus } from "@/types/stripe";

export interface SellerStripeAccountRow {
  seller_email: string;
  stripe_account_id: string;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  onboarding_complete: boolean;
  created_at: string;
  updated_at: string;
}

const ACCOUNT_COLUMNS =
  "seller_email, stripe_account_id, charges_enabled, payouts_enabled, details_submitted, onboarding_complete, created_at, updated_at";
const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseAccountRow(row: unknown): SellerStripeAccountRow | null {
  if (!isRecord(row)) return null;
  const sellerEmail = typeof row.seller_email === "string" ? row.seller_email.trim().toLowerCase() : "";
  const accountId = typeof row.stripe_account_id === "string" ? row.stripe_account_id.trim() : "";
  if (!sellerEmail || !STRIPE_ACCOUNT_ID_RE.test(accountId)) return null;
  const fallbackNow = new Date().toISOString();
  return {
    seller_email: sellerEmail,
    stripe_account_id: accountId,
    charges_enabled: Boolean(row.charges_enabled),
    payouts_enabled: Boolean(row.payouts_enabled),
    details_submitted: Boolean(row.details_submitted),
    onboarding_complete: Boolean(row.onboarding_complete),
    created_at: typeof row.created_at === "string" ? row.created_at : fallbackNow,
    updated_at: typeof row.updated_at === "string" ? row.updated_at : fallbackNow,
  };
}

export function maskStripeAccountId(accountId: string): string {
  const trimmed = accountId.trim();
  return trimmed.startsWith("acct_") && trimmed.length >= 9
    ? `acct_...${trimmed.slice(-4)}`
    : "acct_...";
}

export function isDeletedStripeAccountError(error: unknown): boolean {
  if (!(error instanceof Stripe.errors.StripeError)) return false;
  if (error.code === "resource_missing" || error.code === "account_invalid" || error.statusCode === 404) {
    return true;
  }
  const msg = error.message.toLowerCase();
  return msg.includes("no such account") || msg.includes("does not have access to account");
}

export async function getSellerStripeAccountRow(
  normalizedEmail: string,
): Promise<SellerStripeAccountRow | null> {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from("seller_stripe_accounts")
    .select(ACCOUNT_COLUMNS)
    .eq("seller_email", normalizedEmail)
    .maybeSingle();
  if (error) throw new Error("Could not read seller Stripe account status.");
  return parseAccountRow(data);
}

export async function upsertSellerStripeAccountRow(
  normalizedEmail: string,
  account: Pick<Stripe.Account, "id" | "charges_enabled" | "payouts_enabled" | "details_submitted">,
): Promise<SellerStripeAccountRow> {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase.rpc("upsert_seller_stripe_account", {
    p_seller_email: normalizedEmail,
    p_stripe_account_id: account.id,
    p_charges_enabled: Boolean(account.charges_enabled),
    p_payouts_enabled: Boolean(account.payouts_enabled),
    p_details_submitted: Boolean(account.details_submitted),
  });
  if (error) throw new Error("Could not save seller Stripe account status.");
  const parsed = parseAccountRow(data);
  if (parsed === null) throw new Error("Unexpected seller Stripe account payload from database.");
  return parsed;
}

export async function countActiveListingsForEmail(normalizedEmail: string): Promise<number> {
  const supabase = getSupabaseServiceClient();
  const { count, error } = await supabase
    .from("listings")
    .select("id", { count: "exact", head: true })
    .eq("status", "available")
    .ilike("seller_email", escapeLike(normalizedEmail));
  if (error || typeof count !== "number" || !Number.isFinite(count)) return 0;
  return Math.max(0, count);
}

export async function syncSellerStripeAccountLive(
  normalizedEmail: string,
): Promise<{ row: SellerStripeAccountRow | null; accountDeleted: boolean }> {
  const existing = await getSellerStripeAccountRow(normalizedEmail);
  if (existing === null) return { row: null, accountDeleted: false };

  const stripe = getStripeClient();
  let retrieved: Stripe.Account | Stripe.DeletedAccount;
  try {
    retrieved = await stripe.accounts.retrieve(existing.stripe_account_id);
  } catch (error: unknown) {
    if (isDeletedStripeAccountError(error)) return { row: null, accountDeleted: true };
    throw error;
  }

  if ("deleted" in retrieved && retrieved.deleted) {
    return { row: null, accountDeleted: true };
  }
  const updated = await upsertSellerStripeAccountRow(normalizedEmail, retrieved);
  return { row: updated, accountDeleted: false };
}

export function buildSellerConnectStatus(
  email: string,
  row: SellerStripeAccountRow | null,
  activeListingCount: number,
): SellerConnectStatus {
  if (row === null) {
    return {
      email,
      connected: false,
      accountHint: null,
      chargesEnabled: false,
      payoutsEnabled: false,
      detailsSubmitted: false,
      onboardingComplete: false,
      activeListingCount,
      updatedAt: null,
    };
  }
  return {
    email,
    connected: true,
    accountHint: maskStripeAccountId(row.stripe_account_id),
    chargesEnabled: row.charges_enabled,
    payoutsEnabled: row.payouts_enabled,
    detailsSubmitted: row.details_submitted,
    onboardingComplete: row.onboarding_complete,
    activeListingCount,
    updatedAt: row.updated_at,
  };
}

export async function getLiveSellerConnectStatus(
  normalizedEmail: string,
): Promise<SellerConnectStatus> {
  const [synced, activeListingCount] = await Promise.all([
    syncSellerStripeAccountLive(normalizedEmail),
    countActiveListingsForEmail(normalizedEmail),
  ]);
  return buildSellerConnectStatus(normalizedEmail, synced.row, activeListingCount);
}
