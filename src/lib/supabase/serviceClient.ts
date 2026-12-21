import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseUrl } from "@/lib/supabase/client";

let cachedServiceClient: SupabaseClient | null = null;

function readServiceRoleKey(): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  return key.length > 0 ? key : null;
}

export function isSupabaseServiceConfigured(): boolean {
  return getSupabaseUrl() !== null && readServiceRoleKey() !== null;
}

export function getSupabaseServiceClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("Supabase service client can only be used on the server.");
  }
  if (cachedServiceClient !== null) {
    return cachedServiceClient;
  }

  const supabaseUrl = getSupabaseUrl();
  if (supabaseUrl === null) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not configured on this server.");
  }

  const serviceRoleKey = readServiceRoleKey();
  if (serviceRoleKey === null) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured on this server.");
  }

  cachedServiceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return cachedServiceClient;
}
