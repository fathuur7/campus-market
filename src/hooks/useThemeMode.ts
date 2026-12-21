"use client";

import { useEffect, useSyncExternalStore } from "react";

export type ThemeMode = "light" | "dark";

export interface UseThemeModeResult {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
}

const STORAGE_KEY = "campus-market-theme";
const THEME_CHANGE_EVENT = "campus-market-theme-change";

let fallbackTheme: ThemeMode | null = null;

function parseTheme(value: string | null | undefined): ThemeMode | null {
  return value === "dark" || value === "light" ? value : null;
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  if (document.documentElement.dataset.theme !== theme) {
    document.documentElement.dataset.theme = theme;
  }
}

function getServerSnapshot(): ThemeMode {
  return "light";
}

function getSnapshot(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const stored = parseTheme(window.localStorage.getItem(STORAGE_KEY));
    if (stored) return stored;
  } catch {
    if (fallbackTheme) return fallbackTheme;
  }
  return parseTheme(document.documentElement.dataset.theme) ?? fallbackTheme ?? "light";
}

function subscribe(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onThemeChange = () => {
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      applyThemeToDocument(getSnapshot());
      listener();
    }
  };
  window.addEventListener(THEME_CHANGE_EVENT, onThemeChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onThemeChange);
    window.removeEventListener("storage", onStorage);
  };
}

function toggleTheme(): void {
  if (typeof window === "undefined") return;
  const next: ThemeMode = getSnapshot() === "dark" ? "light" : "dark";
  fallbackTheme = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Keep in-memory fallback active when storage is restricted.
  }
  applyThemeToDocument(next);
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function useThemeMode(): UseThemeModeResult {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  return {
    theme,
    isDark: theme === "dark",
    toggleTheme,
  };
}
