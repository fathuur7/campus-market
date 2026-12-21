import Stripe from "stripe";

export const SELLER_EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
export const STRIPE_ACCOUNT_ID_RE = /^acct_[A-Za-z0-9]+$/;
export const STRIPE_SESSION_ID_RE = /^cs_(test|live)_[A-Za-z0-9_]+$/;

const VERCEL_HOST_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.vercel\.app$/i;
const HOST_HEADER_RE = /^[A-Za-z0-9.-]+(?::\d{1,5})?$/;
const DEFAULT_LOCAL_ORIGIN = "http://localhost:3000";

let cachedStripeClient: Stripe | null = null;

export function isStripeConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  return key.startsWith("sk_") || key.startsWith("rk_");
}

export function getStripeClient(): Stripe {
  if (typeof window !== "undefined") {
    throw new Error("Stripe server client cannot be used in the browser.");
  }
  if (cachedStripeClient !== null) {
    return cachedStripeClient;
  }

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (!secretKey || (!secretKey.startsWith("sk_") && !secretKey.startsWith("rk_"))) {
    throw new Error("STRIPE_SECRET_KEY is not configured on this server.");
  }

  cachedStripeClient = new Stripe(secretKey);
  return cachedStripeClient;
}

export function normalizeSellerEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (/[\r\n]/.test(raw)) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized.length === 0 || normalized.length > 254) return null;
  if (/\s/.test(normalized)) return null;
  return SELLER_EMAIL_RE.test(normalized) ? normalized : null;
}

export function extractClientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || null;
}

function parseOriginUrl(raw: string | null | undefined): URL | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\s\r\n]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

function collectVercelHosts(): Set<string> {
  const hosts = new Set<string>();
  const rawVars = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  for (const raw of rawVars) {
    const cleaned = raw?.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "").toLowerCase();
    if (cleaned) hosts.add(cleaned);
  }
  return hosts;
}

function isAllowedOrigin(candidate: URL, configuredSite: URL | null): boolean {
  if (candidate.username || candidate.password) return false;
  if (configuredSite !== null && candidate.origin === configuredSite.origin) {
    return true;
  }
  const host = candidate.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1") {
    return candidate.protocol === "http:" || candidate.protocol === "https:";
  }
  if (candidate.protocol === "https:") {
    if (collectVercelHosts().has(host)) return true;
    if (process.env.VERCEL === "1" && configuredSite === null && VERCEL_HOST_RE.test(host)) {
      return true;
    }
  }
  return false;
}

function parseHeaderOrigin(request: Request): URL | null {
  const rawHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.split(",")[0]?.trim() ||
    "";
  if (!rawHost || !HOST_HEADER_RE.test(rawHost)) return null;

  const rawProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  let proto = rawProto === "http" || rawProto === "https" ? rawProto : "";
  if (!proto) {
    const reqUrl = parseOriginUrl(request.url);
    proto = reqUrl?.protocol === "https:" ? "https" : "http";
  }
  return parseOriginUrl(`${proto}://${rawHost}`);
}

export function getSafeAppOrigin(
  request: Request,
  configuredSiteUrl: string | undefined = process.env.NEXT_PUBLIC_SITE_URL,
): string {
  const configuredSite = parseOriginUrl(configuredSiteUrl);
  const headerOrigin = parseHeaderOrigin(request);
  if (headerOrigin !== null && isAllowedOrigin(headerOrigin, configuredSite)) {
    return headerOrigin.origin;
  }

  const requestUrlOrigin = parseOriginUrl(request.url);
  if (requestUrlOrigin !== null && isAllowedOrigin(requestUrlOrigin, configuredSite)) {
    return requestUrlOrigin.origin;
  }

  if (configuredSite !== null) {
    return configuredSite.origin;
  }
  return DEFAULT_LOCAL_ORIGIN;
}
