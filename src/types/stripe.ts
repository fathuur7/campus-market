export type OrderStatus = "paid" | "refunded";

export interface OrderBreakdown {
  amountCents: number;
  platformFeeCents: number;
  sellerPayoutCents: number;
  feeRate: number;
}

export interface SellerConnectStatus {
  email: string;
  connected: boolean;
  accountHint: string | null;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  onboardingComplete: boolean;
  activeListingCount: number;
  updatedAt: string | null;
}

export interface OrderReceipt {
  id: string;
  listingId: string | null;
  sessionId: string;
  listingTitle: string;
  listingImageUrl: string;
  sellerEmail: string;
  buyerEmail: string;
  buyerName: string;
  currency: string;
  amountCents: number;
  platformFeeCents: number;
  sellerPayoutCents: number;
  status: OrderStatus;
  createdAt: string;
}

export interface SellerOrderSummary {
  id: string;
  listingId: string | null;
  listingTitle: string;
  listingImageUrl: string;
  buyerName: string;
  buyerEmail: string;
  currency: string;
  amountCents: number;
  platformFeeCents: number;
  sellerPayoutCents: number;
  status: OrderStatus;
  createdAt: string;
}

export interface OnboardResult {
  ok: true;
  url: string;
  accountHint: string;
}

export interface CheckoutResult {
  ok: true;
  url: string;
}
