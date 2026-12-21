import { buildInquiryEmail } from "@/lib/marketplace/emailTemplate";
import type { EmailDeliveryResult } from "@/types/marketplace";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_EMAILS = 5;
const rateBuckets = new Map<string, number[]>();

export interface RateLimitRule {
  key: string;
  max: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function consumeRateLimits(
  rules: readonly RateLimitRule[],
  now: number = Date.now(),
): boolean {
  const cutoff = now - RATE_WINDOW_MS;
  if (rateBuckets.size > 500) {
    for (const [key, times] of rateBuckets) {
      const fresh = times.filter((t) => t > cutoff);
      if (fresh.length === 0) rateBuckets.delete(key);
      else rateBuckets.set(key, fresh);
    }
  }
  for (const rule of rules) {
    const recent = (rateBuckets.get(rule.key) ?? []).filter((t) => t > cutoff);
    if (recent.length >= rule.max) return false;
  }
  for (const rule of rules) {
    const recent = (rateBuckets.get(rule.key) ?? []).filter((t) => t > cutoff);
    recent.push(now);
    rateBuckets.set(rule.key, recent);
  }
  return true;
}

export function consumeEmailRateLimit(
  keys: readonly string[],
  now: number = Date.now(),
): boolean {
  return consumeRateLimits(
    keys.map((key) => ({ key, max: RATE_MAX_EMAILS })),
    now,
  );
}

function isSandboxRestriction(status: number, body: unknown): boolean {
  if (status === 403) return true;
  if (!isRecord(body)) return false;
  const text = `${String(body.name ?? "")} ${String(body.message ?? "")}`.toLowerCase();
  return (
    text.includes("verify a domain") ||
    text.includes("testing emails") ||
    text.includes("own email address") ||
    text.includes("resend.dev")
  );
}

export interface ResendNotificationParams {
  sellerEmail: string;
  sellerName: string;
  buyerName: string;
  buyerEmail: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  message: string;
  origin: string;
  rateKeys?: readonly string[];
}

export async function sendResendNotification(
  params: ResendNotificationParams,
): Promise<EmailDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  if (!apiKey) {
    return {
      status: "skipped",
      note: "Message saved in Supabase. Email delivery is not configured on this server.",
    };
  }
  if (params.rateKeys && params.rateKeys.length > 0 && !consumeEmailRateLimit(params.rateKeys)) {
    return {
      status: "skipped",
      note: "Message saved in Supabase. Email notification rate limit reached; try again shortly.",
    };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "Campus Marketplace <onboarding@resend.dev>";
  const listingUrl = `${params.origin}/listing/${encodeURIComponent(params.listingId)}`;
  const built = buildInquiryEmail({
    listingTitle: params.listingTitle,
    listingPrice: params.listingPrice,
    listingUrl,
    sellerName: params.sellerName,
    buyerName: params.buyerName,
    buyerEmail: params.buyerEmail,
    message: params.message,
  });

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.sellerEmail],
        reply_to: params.buyerEmail,
        subject: built.subject,
        html: built.html,
        text: built.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const data: unknown = await res.json().catch(() => null);
    if (res.ok) {
      const id = isRecord(data) && typeof data.id === "string" ? data.id : undefined;
      return {
        status: "sent",
        ...(id ? { id } : {}),
        note: "Message saved and email notification sent to the seller.",
      };
    }
    if (isSandboxRestriction(res.status, data)) {
      return {
        status: "sandbox_restricted",
        note: "Message saved in Supabase. Live email delivery to external addresses requires a verified sending domain in Resend (testing mode delivers to the account owner email).",
      };
    }
  } catch {
    // Fall through to honest failure message below.
  }

  return {
    status: "failed",
    note: "Message saved in Supabase, but the email notification could not be delivered right now.",
  };
}
