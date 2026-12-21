import type { OrderBreakdown } from "@/types/stripe";

export const PLATFORM_FEE_RATE = 0.1;
export const MIN_STRIPE_CHARGE_CENTS = 50;
export const MAX_STRIPE_CHARGE_CENTS = 99_999_999;

const CURRENCY_CODE_RE = /^[a-z]{3}$/i;

export function usdToCents(priceUsd: number): number {
  if (!Number.isFinite(priceUsd) || priceUsd < 0) {
    throw new RangeError("Price must be a finite non-negative USD amount.");
  }
  const cents = Math.round(priceUsd * 100);
  if (!Number.isSafeInteger(cents) || cents > MAX_STRIPE_CHARGE_CENTS) {
    throw new RangeError("Price exceeds the maximum supported checkout amount.");
  }
  return cents;
}

export function computeOrderBreakdown(amountCents: number): OrderBreakdown {
  if (
    !Number.isSafeInteger(amountCents) ||
    amountCents < MIN_STRIPE_CHARGE_CENTS ||
    amountCents > MAX_STRIPE_CHARGE_CENTS
  ) {
    throw new RangeError(
      `Order amount must be an integer between ${MIN_STRIPE_CHARGE_CENTS} and ${MAX_STRIPE_CHARGE_CENTS} cents.`,
    );
  }

  const platformFeeCents = Math.round(amountCents * PLATFORM_FEE_RATE);
  if (platformFeeCents < 0 || platformFeeCents >= amountCents) {
    throw new RangeError("Calculated platform fee is out of bounds.");
  }

  const sellerPayoutCents = amountCents - platformFeeCents;
  return {
    amountCents,
    platformFeeCents,
    sellerPayoutCents,
    feeRate: PLATFORM_FEE_RATE,
  };
}

export function formatCentsUsd(cents: number, currency: string = "usd"): string {
  const safeCents = Number.isFinite(cents) && cents >= 0 ? Math.round(cents) : 0;
  const trimmedCurrency = currency.trim();
  const safeCurrency = CURRENCY_CODE_RE.test(trimmedCurrency)
    ? trimmedCurrency.toUpperCase()
    : "USD";

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: safeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeCents / 100);
  } catch {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeCents / 100);
  }
}
