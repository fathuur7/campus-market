"use client";

import { useId, useRef, useState } from "react";
import { Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { QUICK_INQUIRY_TEMPLATES } from "@/constants/categories";
import { sendSellerMessage } from "@/lib/supabase/messagesApi";
import { noticeVariants } from "@/motion/variants";
import type { SellerMessageDraft } from "@/types/marketplace";

interface MessageSellerFormProps {
  listingId: string;
  sellerName: string;
  secondarySubmit?: boolean;
  onMessageSent?: () => void;
}

interface InquiryErrors {
  buyerEmail?: string;
  message?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function MessageSellerForm({
  listingId,
  sellerName,
  secondarySubmit = false,
  onMessageSent,
}: MessageSellerFormProps) {
  const baseId = useId();
  const id = (name: string) => `${baseId}-${name}`;
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const [draft, setDraft] = useState<SellerMessageDraft>({
    listingId,
    buyerName: "",
    buyerEmail: "",
    message: "",
  });
  const [errors, setErrors] = useState<InquiryErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function handleQuickChip(template: string) {
    setDraft((prev) => ({ ...prev, message: template }));
    setErrors((prev) => ({ ...prev, message: undefined }));
    setFeedback(null);
    messageRef.current?.focus();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: InquiryErrors = {};
    const email = draft.buyerEmail.trim();
    const message = draft.message.trim();

    if (!email) nextErrors.buyerEmail = "Enter your email so the seller can reply.";
    else if (!EMAIL_PATTERN.test(email)) nextErrors.buyerEmail = "Enter a valid email address.";

    if (!message) nextErrors.message = "Write a short message before sending.";
    else if (message.length > 1000) nextErrors.message = "Message must be 1000 characters or fewer.";

    if (nextErrors.buyerEmail || nextErrors.message) {
      setErrors(nextErrors);
      setFeedback(null);
      if (nextErrors.buyerEmail) emailRef.current?.focus();
      else messageRef.current?.focus();
      return;
    }

    setErrors({});
    setFeedback(null);
    setSubmitting(true);

    try {
      const result = await sendSellerMessage({
        listingId,
        buyerName: draft.buyerName,
        buyerEmail: email,
        message,
      });
      setDraft((prev) => ({ ...prev, message: "" }));
      setFeedback({ kind: "ok", text: result.email.note });
      onMessageSent?.();
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not send your message right now.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="mkt-inquiry-panel" aria-labelledby={id("heading")} onSubmit={(e) => void handleSubmit(e)} noValidate>
      <h2 id={id("heading")}>Message {sellerName}</h2>

      <div className="mkt-inquiry-starters" role="group" aria-label="Quick message starters">
        {QUICK_INQUIRY_TEMPLATES.map((template) => (
          <button key={template} type="button" className="mkt-btn mkt-btn--sm" onClick={() => handleQuickChip(template)}>
            {template}
          </button>
        ))}
      </div>

      <div className="mkt-inquiry-row">
        <div className="mkt-field">
          <label className="mkt-label" htmlFor={id("name")}>Your name (optional)</label>
          <input
            id={id("name")} name="buyerName" type="text" autoComplete="name" maxLength={80}
            className="mkt-input" placeholder="First and last name"
            value={draft.buyerName} aria-describedby={id("name-h")}
            onChange={(e) => { setDraft((prev) => ({ ...prev, buyerName: e.target.value })); setFeedback(null); }}
          />
          <p id={id("name-h")} className="mkt-helper">Shown alongside your inquiry.</p>
        </div>

        <div className="mkt-field">
          <label className="mkt-label" htmlFor={id("email")}>Your email</label>
          <input
            ref={emailRef} id={id("email")} name="buyerEmail" type="email" autoComplete="email"
            required className="mkt-input" placeholder="you@campus.edu"
            value={draft.buyerEmail} aria-invalid={Boolean(errors.buyerEmail)} aria-describedby={id("email-h")}
            onChange={(e) => { setDraft((prev) => ({ ...prev, buyerEmail: e.target.value })); setErrors((prev) => ({ ...prev, buyerEmail: undefined })); setFeedback(null); }}
          />
          <p id={id("email-h")} className={errors.buyerEmail ? "mkt-helper mkt-helper--error" : "mkt-helper"} role={errors.buyerEmail ? "alert" : undefined}>
            {errors.buyerEmail ?? "Seller replies go to this address."}
          </p>
        </div>
      </div>

      <div className="mkt-field">
        <label className="mkt-label" htmlFor={id("message")}>Message</label>
        <textarea
          ref={messageRef} id={id("message")} name="message" required rows={4} maxLength={1000}
          className="mkt-textarea" placeholder="Ask about item condition, included parts, or campus pickup timing."
          value={draft.message} aria-invalid={Boolean(errors.message)} aria-describedby={id("message-h")}
          onChange={(e) => { setDraft((prev) => ({ ...prev, message: e.target.value })); setErrors((prev) => ({ ...prev, message: undefined })); setFeedback(null); }}
        />
        <p id={id("message-h")} className={errors.message ? "mkt-helper mkt-helper--error" : "mkt-helper"} role={errors.message ? "alert" : undefined}>
          {errors.message ?? "Mention when and where on campus you can meet."}
        </p>
      </div>

      <button
        type="submit"
        className={secondarySubmit ? "mkt-btn mkt-btn--full" : "mkt-btn mkt-btn--primary mkt-btn--full"}
        disabled={submitting}
      >
        <Send size={15} aria-hidden="true" />
        <span>{submitting ? "Sending\u2026" : "Send message"}</span>
      </button>

      <AnimatePresence>
        {feedback && (
          <motion.div
            key={feedback.kind}
            className={feedback.kind === "ok" ? "mkt-notice mkt-notice--ok" : "mkt-notice mkt-notice--error"}
            role={feedback.kind === "error" ? "alert" : "status"}
            aria-live="polite"
            variants={noticeVariants} initial="initial" animate="animate" exit="exit"
          >
            {feedback.text}
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
