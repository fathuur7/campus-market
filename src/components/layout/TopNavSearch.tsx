"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

const SEARCH_DEBOUNCE_MS = 250;

export function TopNavSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";

  const [draft, setDraft] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);
  const [isEditing, setIsEditing] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    if (!isEditing) {
      setDraft(urlQuery);
    }
  }

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const buildBrowseUrl = (nextQuery: string) => {
    const trimmed = nextQuery.trim();
    if (pathname === "/") {
      const params = new URLSearchParams(searchParams.toString());
      if (trimmed) {
        params.set("q", trimmed);
      } else {
        params.delete("q");
      }
      params.delete("page");
      const qs = params.toString();
      return qs ? `/?${qs}` : "/";
    }
    return trimmed ? `/?q=${encodeURIComponent(trimmed)}` : "/";
  };

  const applySearch = (nextQuery: string, usePush: boolean) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    const target = buildBrowseUrl(nextQuery);
    if (usePush) {
      router.push(target);
    } else {
      router.replace(target, { scroll: false });
    }
  };

  const handleChange = (value: string) => {
    setDraft(value);
    if (pathname !== "/") return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      const target = buildBrowseUrl(value);
      router.replace(target, { scroll: false });
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pathname === "/" && draft.trim() === urlQuery.trim()) return;
    applySearch(draft, pathname !== "/");
  };

  const handleClear = () => {
    setDraft("");
    if (pathname === "/") {
      applySearch("", false);
    }
    inputRef.current?.focus();
  };

  return (
    <form
      role="search"
      className="mkt-topbar-search"
      onSubmit={handleSubmit}
      aria-label="Search marketplace listings"
    >
      <label htmlFor="topbar-search-input" className="sr-only">
        Search listings
      </label>
      <span className="mkt-topbar-search-icon" aria-hidden="true">
        <Search size={16} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <input
        ref={inputRef}
        id="topbar-search-input"
        type="text"
        name="q"
        enterKeyHint="search"
        autoComplete="off"
        className="mkt-topbar-search-input"
        placeholder="Search bikes, keyboards, furniture…"
        value={draft}
        onFocus={() => setIsEditing(true)}
        onBlur={() => setIsEditing(false)}
        onChange={(event) => handleChange(event.target.value)}
      />
      {draft.length > 0 ? (
        <button
          type="button"
          className="mkt-topbar-search-clear"
          aria-label="Clear search"
          onClick={handleClear}
        >
          <X size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      ) : null}
    </form>
  );
}
