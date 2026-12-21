import type {
  OrderReceipt,
  OrderStatus,
  SellerConnectStatus,
  SellerOrderSummary,
} from "@/types/stripe";

const VALID_ORDER_STATUS = new Set<OrderStatus>(["paid", "refunded"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readOptionalString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readSafeInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isSafeInteger(parsed) ? parsed : null;
  }
  return null;
}

function parseOrderStatus(value: unknown): OrderStatus {
  const normalized = readString(value)?.toLowerCase();
  if (normalized && VALID_ORDER_STATUS.has(normalized as OrderStatus)) {
    return normalized as OrderStatus;
  }
  return "paid";
}

export function parseOrderReceipt(row: unknown): OrderReceipt | null {
  if (!isRecord(row)) return null;

  const id = readString(row.id);
  const sessionId = readString(row.sessionId ?? row.stripe_checkout_session_id);
  const listingTitle = readString(row.listingTitle ?? row.listing_title);
  const sellerEmail = readString(row.sellerEmail ?? row.seller_email);
  const createdAt = readString(row.createdAt ?? row.created_at);
  const amountCents = readSafeInt(row.amountCents ?? row.amount_cents);
  const platformFeeCents = readSafeInt(row.platformFeeCents ?? row.platform_fee_cents);
  const sellerPayoutCents = readSafeInt(row.sellerPayoutCents ?? row.seller_payout_cents);

  if (
    !id || !sessionId || !listingTitle || !sellerEmail || !createdAt ||
    !Number.isFinite(Date.parse(createdAt)) ||
    amountCents === null || amountCents < 50 ||
    platformFeeCents === null || platformFeeCents < 0 || platformFeeCents >= amountCents ||
    sellerPayoutCents === null || sellerPayoutCents <= 0 ||
    sellerPayoutCents !== amountCents - platformFeeCents
  ) {
    return null;
  }

  return {
    id,
    listingId: readString(row.listingId ?? row.listing_id),
    sessionId,
    listingTitle,
    listingImageUrl: readOptionalString(row.listingImageUrl ?? row.listing_image_url),
    sellerEmail,
    buyerEmail: readOptionalString(row.buyerEmail ?? row.buyer_email),
    buyerName: readOptionalString(row.buyerName ?? row.buyer_name),
    currency: (readString(row.currency) ?? "usd").toLowerCase(),
    amountCents,
    platformFeeCents,
    sellerPayoutCents,
    status: parseOrderStatus(row.status),
    createdAt,
  };
}

export function parseSellerOrderSummary(row: unknown): SellerOrderSummary | null {
  if (!isRecord(row)) return null;

  const id = readString(row.id);
  const listingTitle = readString(row.listingTitle ?? row.listing_title);
  const createdAt = readString(row.createdAt ?? row.created_at);
  const amountCents = readSafeInt(row.amountCents ?? row.amount_cents);
  const platformFeeCents = readSafeInt(row.platformFeeCents ?? row.platform_fee_cents);
  const sellerPayoutCents = readSafeInt(row.sellerPayoutCents ?? row.seller_payout_cents);

  if (
    !id || !listingTitle || !createdAt || !Number.isFinite(Date.parse(createdAt)) ||
    amountCents === null || amountCents < 50 ||
    platformFeeCents === null || platformFeeCents < 0 || platformFeeCents >= amountCents ||
    sellerPayoutCents === null || sellerPayoutCents <= 0 ||
    sellerPayoutCents !== amountCents - platformFeeCents
  ) {
    return null;
  }

  return {
    id,
    listingId: readString(row.listingId ?? row.listing_id),
    listingTitle,
    listingImageUrl: readOptionalString(row.listingImageUrl ?? row.listing_image_url),
    buyerName: readOptionalString(row.buyerName ?? row.buyer_name),
    buyerEmail: readOptionalString(row.buyerEmail ?? row.buyer_email),
    currency: (readString(row.currency) ?? "usd").toLowerCase(),
    amountCents,
    platformFeeCents,
    sellerPayoutCents,
    status: parseOrderStatus(row.status),
    createdAt,
  };
}

export function parseSellerConnectStatus(raw: unknown): SellerConnectStatus | null {
  if (!isRecord(raw)) return null;
  const email = readString(raw.email);
  if (!email) return null;

  const activeCount = readSafeInt(raw.activeListingCount) ?? 0;
  return {
    email,
    connected: Boolean(raw.connected),
    accountHint: readString(raw.accountHint),
    chargesEnabled: Boolean(raw.chargesEnabled),
    payoutsEnabled: Boolean(raw.payoutsEnabled),
    detailsSubmitted: Boolean(raw.detailsSubmitted),
    onboardingComplete: Boolean(raw.onboardingComplete),
    activeListingCount: Math.max(0, activeCount),
    updatedAt: readString(raw.updatedAt),
  };
}
