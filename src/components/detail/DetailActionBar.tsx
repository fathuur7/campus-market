"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, Flag, Link2 } from "lucide-react";
import { useSavedListings } from "@/hooks/useSavedListings";

interface DetailActionBarProps {
  listingId: string;
  listingTitle: string;
  onOpenReport: () => void;
}

export function DetailActionBar({
  listingId,
  listingTitle,
  onOpenReport,
}: DetailActionBarProps) {
  const { isSaved, toggleSaved } = useSavedListings();
  const saved = isSaved(listingId);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopyLink() {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      return;
    }
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="mkt-detail-facts" role="group" aria-label="Listing actions">
      <button
        type="button"
        className="mkt-btn mkt-btn--sm"
        aria-pressed={saved}
        data-saved={saved ? "true" : undefined}
        aria-label={
          saved
            ? `Remove ${listingTitle} from saved`
            : `Save ${listingTitle}`
        }
        onClick={() => toggleSaved(listingId)}
      >
        <Bookmark
          size={14}
          aria-hidden="true"
          fill={saved ? "currentColor" : "none"}
        />
        <span>{saved ? "Saved" : "Save"}</span>
      </button>

      <button
        type="button"
        className="mkt-btn mkt-btn--sm"
        onClick={handleCopyLink}
      >
        {copied ? (
          <Check size={14} aria-hidden="true" />
        ) : (
          <Link2 size={14} aria-hidden="true" />
        )}
        <span>{copied ? "Copied" : "Copy link"}</span>
      </button>

      <button
        type="button"
        className="mkt-btn mkt-btn--ghost mkt-btn--sm"
        onClick={onOpenReport}
      >
        <Flag size={14} aria-hidden="true" />
        <span>Report listing</span>
      </button>
    </div>
  );
}
