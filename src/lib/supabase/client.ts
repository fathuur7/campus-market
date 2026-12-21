import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;
let serverClient: SupabaseClient | null = null;

function readSupabaseAnonKey(): string | null {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  return key.length > 0 ? key : null;
}

export function getSupabaseUrl(): string | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  if (rawUrl.length === 0) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return rawUrl.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseUrl() !== null && readSupabaseAnonKey() !== null;
}

export function getSupabaseClient(): SupabaseClient | null {
  const isBrowser = typeof window !== "undefined";
  if (isBrowser && browserClient !== null) return browserClient;
  if (!isBrowser && serverClient !== null) return serverClient;

  const url = getSupabaseUrl();
  const anonKey = readSupabaseAnonKey();
  if (url === null || anonKey === null) return null;

  const client = createClient(url, anonKey, {
    auth: {
      persistSession: isBrowser,
      autoRefreshToken: isBrowser,
      detectSessionInUrl: false,
    },
  });

  if (isBrowser) browserClient = client;
  else serverClient = client;
  return client;
}

export function requireSupabase(): {
  supabase: SupabaseClient;
  supabaseUrl: string;
} {
  const supabase = getSupabaseClient();
  const supabaseUrl = getSupabaseUrl();
  if (supabase === null || supabaseUrl === null) {
    throw new Error("Marketplace connection is not configured yet.");
  }
  return { supabase, supabaseUrl };
}
