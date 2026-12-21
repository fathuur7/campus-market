"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { REPORT_REASONS } from "@/constants/categories";
import { reportMarketplaceListing } from "@/lib/supabase/listingsMutations";
import type { ReportReason } from "@/types/marketplace";

interface ReportListingDialogProps {
  onClose: () => void;
  listingId: string;
  listingTitle: string;
}

export function ReportListingDialog({
  onClose,
  listingId,
  listingTitle,
}: ReportListingDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const firstRadioRef = useRef<HTMLInputElement>(null);
  const baseId = useId();
  const id = (k: string) => `${baseId}-${k}`;

  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog && dialog.open) dialog.close();
    };
  }, []);

  function handleDialogClick(event: React.MouseEvent<HTMLDialogElement>) {
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
    if (!inside) onClose();
  }

  function handleCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onClose();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!reason) {
      setReasonError("Select a reason before submitting a report.");
      setFeedback(null);
      firstRadioRef.current?.focus();
      return;
    }

    setReasonError(undefined);
    setFeedback(null);
    setSubmitting(true);

    try {
      await reportMarketplaceListing(listingId, reason, details);
      setFeedback({
        kind: "ok",
        text: "Report saved for campus moderation review. Thank you for helping keep Campus Market safe.",
      });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not submit your report right now.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const completed = feedback?.kind === "ok";

  return (
    <dialog
      ref={dialogRef}
      className="mkt-report-dialog"
      aria-labelledby={id("title")}
      onCancel={handleCancel}
      onClick={handleDialogClick}
    >
      <div className="mkt-report-head">
        <h2 id={id("title")}>Report listing</h2>
        <button type="button" className="mkt-btn mkt-btn--sm" onClick={onClose}>
          <X size={15} aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>

      <form className="mkt-report-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <p className="mkt-create-sub">{listingTitle}</p>

        <fieldset className="mkt-field" aria-describedby={id("reason-h")}>
          <legend className="mkt-label">Reason for report</legend>
          {REPORT_REASONS.map((option, index) => (
            <label key={option.value} className="mkt-checkbox-row">
              <input
                ref={index === 0 ? firstRadioRef : undefined}
                type="radio" name="reportReason" value={option.value}
                checked={reason === option.value} disabled={submitting || completed}
                onChange={() => { setReason(option.value); setReasonError(undefined); setFeedback(null); }}
              />
              <span>{option.label}</span>
            </label>
          ))}
          <p id={id("reason-h")} className={reasonError ? "mkt-helper mkt-helper--error" : "mkt-helper"} role={reasonError ? "alert" : undefined}>
            {reasonError ?? "Choose the issue that best matches this post."}
          </p>
        </fieldset>

        <div className="mkt-field">
          <label className="mkt-label" htmlFor={id("details")}>Additional details (optional)</label>
          <textarea
            id={id("details")} name="reportDetails" rows={3} maxLength={500}
            className="mkt-textarea" placeholder="Share helpful context for campus moderators."
            value={details} disabled={submitting || completed} aria-describedby={id("details-h")}
            onChange={(event) => { setDetails(event.target.value); setFeedback(null); }}
          />
          <p id={id("details-h")} className="mkt-helper">Optional note up to 500 characters.</p>
        </div>

        {feedback && (
          <div
            className={feedback.kind === "ok" ? "mkt-notice mkt-notice--ok" : "mkt-notice mkt-notice--error"}
            role={feedback.kind === "error" ? "alert" : "status"}
            aria-live="polite"
          >
            {feedback.text}
          </div>
        )}

        <div className="mkt-report-actions">
          <button type="button" className="mkt-btn" onClick={onClose}>
            {completed ? "Close" : "Cancel"}
          </button>
          <button type="submit" className="mkt-btn mkt-btn--primary" disabled={submitting || completed}>
            {submitting ? "Submitting\u2026" : "Submit report"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
