import { getSupabaseClient } from "@/lib/supabase/client";

let inFlightSessionPromise: Promise<string> | null = null;

function normalizeNonEmpty(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function getActiveUserId(): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (supabase === null) return null;

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) return null;
    return normalizeNonEmpty(data.session?.user?.id);
  } catch {
    return null;
  }
}

async function resolveOrCreateAnonymousSession(): Promise<string> {
  const supabase = getSupabaseClient();
  if (supabase === null) {
    throw new Error("Marketplace connection is not configured yet.");
  }

  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();
  if (!sessionError) {
    const existingId = normalizeNonEmpty(sessionData.session?.user?.id);
    if (existingId !== null) return existingId;
  }

  const { data: signInData, error: signInError } =
    await supabase.auth.signInAnonymously();
  if (signInError) {
    throw new Error(
      signInError.message || "Could not start an anonymous guest session.",
    );
  }

  const createdId =
    normalizeNonEmpty(signInData.user?.id) ??
    normalizeNonEmpty(signInData.session?.user?.id);
  if (createdId === null) {
    throw new Error("Guest session did not return a user identifier.");
  }

  return createdId;
}

export async function ensureAnonymousSession(): Promise<string> {
  if (inFlightSessionPromise !== null) {
    return inFlightSessionPromise;
  }

  const promise = resolveOrCreateAnonymousSession().finally(() => {
    if (inFlightSessionPromise === promise) {
      inFlightSessionPromise = null;
    }
  });

  inFlightSessionPromise = promise;
  return promise;
}

export async function getAccessToken(): Promise<string> {
  const supabase = getSupabaseClient();
  if (supabase === null) {
    throw new Error("Marketplace connection is not configured yet.");
  }

  await ensureAnonymousSession();

  const { data: sessionData } = await supabase.auth.getSession();
  const session = sessionData.session;
  const nowSec = Math.floor(Date.now() / 1000);
  const existingToken = normalizeNonEmpty(session?.access_token);
  const expiresAt = session?.expires_at ?? 0;

  if (existingToken !== null && (expiresAt === 0 || expiresAt - nowSec > 30)) {
    return existingToken;
  }

  const { data: refreshed, error: refreshError } =
    await supabase.auth.refreshSession();
  if (!refreshError) {
    const refreshedToken = normalizeNonEmpty(refreshed.session?.access_token);
    if (refreshedToken !== null) return refreshedToken;
  }

  const { data: signInData, error: signInError } =
    await supabase.auth.signInAnonymously();
  if (signInError) {
    throw new Error(
      signInError.message || "Could not refresh your anonymous session.",
    );
  }

  const freshToken = normalizeNonEmpty(signInData.session?.access_token);
  if (freshToken === null) {
    throw new Error("Session did not include an access token.");
  }
  return freshToken;
}
