"use client";

import { useEffect, useRef } from "react";

const DEFAULT_MIN_INTERVAL_MS = 10_000;

export function useFocusRevalidate(
  onRevalidate: () => void,
  enabled = true,
  minIntervalMs = DEFAULT_MIN_INTERVAL_MS,
): void {
  const callbackRef = useRef(onRevalidate);
  const lastTriggeredRef = useRef(0);

  useEffect(() => {
    callbackRef.current = onRevalidate;
  }, [onRevalidate]);

  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;
    lastTriggeredRef.current = Date.now();

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastTriggeredRef.current < minIntervalMs) return;
      lastTriggeredRef.current = now;
      callbackRef.current();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, minIntervalMs]);
}
