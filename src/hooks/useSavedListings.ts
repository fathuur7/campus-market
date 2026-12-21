"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "campus-market-saved-ids";
const EMPTY_SET: ReadonlySet<string> = new Set<string>();
const listeners = new Set<() => void>();

let cachedRaw: string | null = null;
let cachedSet: ReadonlySet<string> = EMPTY_SET;

function emitChange(): void { for (const listener of listeners) listener(); }

function getServerSnapshot(): ReadonlySet<string> { return EMPTY_SET; }

function getSnapshot(): ReadonlySet<string> {
  if (typeof window === "undefined") return EMPTY_SET;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cachedSet;
  }
  if (raw === cachedRaw) return cachedSet;
  cachedRaw = raw;
  if (!raw) return (cachedSet = EMPTY_SET);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return (cachedSet = EMPTY_SET);
    const valid = parsed.filter(
      (entry): entry is string => typeof entry === "string" && entry.trim().length > 0,
    );
    cachedSet = valid.length > 0 ? new Set(valid) : EMPTY_SET;
  } catch {
    cachedSet = EMPTY_SET;
  }
  return cachedSet;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") return () => { listeners.delete(listener); };
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function persist(next: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    if (next.size === 0) {
      window.localStorage.removeItem(STORAGE_KEY);
      cachedRaw = null;
      cachedSet = EMPTY_SET;
    } else {
      const serialized = JSON.stringify([...next]);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedSet = next;
    }
  } catch {
    cachedSet = next.size > 0 ? next : EMPTY_SET;
  }
  emitChange();
}

function toggleSavedId(id: string): void {
  const key = id.trim();
  if (!key) return;
  const next = new Set(getSnapshot());
  if (next.has(key)) next.delete(key);
  else next.add(key);
  persist(next);
}

function clearSavedIds(): void { persist(new Set()); }

export interface UseSavedListingsResult {
  savedIds: ReadonlySet<string>;
  savedCount: number;
  isSaved: (id: string) => boolean;
  toggleSaved: (id: string) => void;
  clearSaved: () => void;
}

export function useSavedListings(): UseSavedListingsResult {
  const savedIds = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isSaved = useCallback((id: string) => savedIds.has(id), [savedIds]);
  return { savedIds, savedCount: savedIds.size, isSaved, toggleSaved: toggleSavedId, clearSaved: clearSavedIds };
}
