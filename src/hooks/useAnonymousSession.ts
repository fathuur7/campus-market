"use client";

import { useEffect, useState } from "react";
import { ensureAnonymousSession } from "@/lib/supabase/authSession";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface UseAnonymousSessionResult {
  userId: string | null;
  isReady: boolean;
}

export function useAnonymousSession(): UseAnonymousSessionResult {
  const [state, setState] = useState<UseAnonymousSessionResult>(() => ({
    userId: null,
    isReady: !isSupabaseConfigured(),
  }));

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    let cancelled = false;
    const supabase = getSupabaseClient();

    const subscription = supabase?.auth.onAuthStateChange((_event, session) => {
      if (cancelled) return;
      const nextId = session?.user?.id?.trim() || null;
      setState({ userId: nextId, isReady: true });
    }).data.subscription;

    void ensureAnonymousSession()
      .then((userId) => {
        if (!cancelled) setState({ userId, isReady: true });
      })
      .catch(() => {
        if (!cancelled) setState({ userId: null, isReady: true });
      });

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  return state;
}
