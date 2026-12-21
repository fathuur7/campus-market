"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { createMarketplaceListing } from "@/lib/supabase/listingsMutations";
import { uploadListingImage, validateListingImageFile } from "@/lib/supabase/storageApi";
import { noticeVariants } from "@/motion/variants";
import type { ListingCategory, ListingCondition, ListingDraft } from "@/types/marketplace";
import {
  CREATE_ERROR_ORDER, INITIAL_LISTING_DRAFT, SAMPLE_FILL_DRAFT, validateListingDraft,
  type CreateFormErrors, type CreateFormField, type CreateTypeOption, type ListingTypeChoice,
} from "./createValidation";
import { CreateListingFields } from "./CreateListingFields";
import { CreateStepper } from "./CreateStepper";
import { ListingTypeStrip } from "./ListingTypeStrip";
import { LiveListingPreview } from "./LiveListingPreview";
import { PhotoUploadDropzone } from "./PhotoUploadDropzone";
import { usePhotoPreview } from "./usePhotoPreview";

type SubmitPhase = "idle" | "uploading" | "publishing";

export function CreateListingStudio() {
  const router = useRouter();
  const [typeChoice, setTypeChoice] = useState<ListingTypeChoice>("item");
  const [draft, setDraft] = useState<ListingDraft>(INITIAL_LISTING_DRAFT);
  const [errors, setErrors] = useState<CreateFormErrors>({});
  const [submitPhase, setSubmitPhase] = useState<SubmitPhase>("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const photo = usePhotoPreview();
  const busy = submitPhase !== "idle";

  function handleSelectType(option: CreateTypeOption) {
    const wasFree = typeChoice === "free";
    setTypeChoice(option.key);
    setSubmitError(null);
    setErrors((prev) => ({ ...prev, price: undefined }));
    setDraft((prev) => ({
      ...prev,
      listingType: option.listingType,
      category: option.defaultCategory,
      price: option.defaultPrice ?? (wasFree && prev.price === "0" ? "" : prev.price),
    }));
  }

  function handleTextChange(field: CreateFormField, value: string) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setSubmitError(null);
  }

  function handleFillSample() {
    setTypeChoice("item");
    setDraft((prev) => ({ ...SAMPLE_FILL_DRAFT, imageUrl: prev.imageUrl }));
    setErrors({});
    setSubmitError(null);
  }

  function handleReset() {
    photo.clear();
    setTypeChoice("item");
    setDraft(INITIAL_LISTING_DRAFT);
    setErrors({});
    setSubmitError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const photoCheck = photo.file
      ? validateListingImageFile(photo.file)
      : { ok: false as const, error: "Choose a listing photo before publishing." };
    const nextErrors = validateListingDraft(draft);
    const firstInvalid = CREATE_ERROR_ORDER.find((field) => Boolean(nextErrors[field]));

    if (!photoCheck.ok || firstInvalid) {
      if (!photoCheck.ok) photo.setError(photoCheck.error);
      setErrors(nextErrors);
      setSubmitError("Fix the highlighted fields before publishing.");
      const control = formRef.current?.elements.namedItem(!photoCheck.ok ? "photo" : firstInvalid!);
      if (control instanceof HTMLElement) control.focus();
      return;
    }

    setErrors({});
    setSubmitError(null);
    setSubmitPhase("uploading");

    try {
      const publicUrl = await uploadListingImage(photo.file!);
      setSubmitPhase("publishing");
      const created = await createMarketplaceListing({
        title: draft.title, description: draft.description, price: Number(draft.price),
        category: draft.category, condition: draft.condition,
        listingType: typeChoice === "free" ? "free" : draft.listingType,
        location: draft.location, sellerName: draft.sellerName,
        sellerEmail: draft.sellerEmail, imageUrl: publicUrl,
      });
      router.push(`/listing/${created.id}`);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : "Could not publish your listing right now.");
      setSubmitPhase("idle");
    }
  }

  const submitLabel =
    submitPhase === "uploading" ? "Uploading photo\u2026"
      : submitPhase === "publishing" ? "Publishing\u2026" : "Publish listing";

  return (
    <>
      <header className="mkt-create-head">
        <h1>Create a listing</h1>
        <p className="mkt-create-sub">
          Choose a listing type, upload a clear photo, and preview your sheet before publishing.
        </p>
      </header>

      <CreateStepper draft={draft} hasPhoto={Boolean(photo.file)} />
      <ListingTypeStrip selected={typeChoice} onSelect={handleSelectType} />

      <div className="mkt-create-grid">
        <form ref={formRef} className="mkt-create-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
          <PhotoUploadDropzone
            file={photo.file} previewUrl={photo.previewUrl} error={photo.error} disabled={busy}
            onFileSelect={(file) => { setDraft((prev) => ({ ...prev, imageUrl: photo.selectFile(file) })); setSubmitError(null); }}
            onFileError={photo.setError}
            onRemove={() => { photo.clear(); setDraft((prev) => ({ ...prev, imageUrl: "" })); }}
          />

          <CreateListingFields
            draft={draft} errors={errors} onTextChange={handleTextChange}
            onCategoryChange={(category: ListingCategory) => { setDraft((prev) => ({ ...prev, category })); setSubmitError(null); }}
            onConditionChange={(condition: ListingCondition) => { setDraft((prev) => ({ ...prev, condition })); setSubmitError(null); }}
          />

          <AnimatePresence>
            {submitError && (
              <motion.div
                className="mkt-notice mkt-notice--error" role="alert" aria-live="polite"
                variants={noticeVariants} initial="initial" animate="animate" exit="exit"
              >
                {submitError}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mkt-form-actions">
            <button type="button" className="mkt-btn" disabled={busy} onClick={handleFillSample}>
              Fill sample item
            </button>
            <button type="button" className="mkt-btn" disabled={busy} onClick={handleReset}>
              Reset form
            </button>
            <button type="submit" className="mkt-btn mkt-btn--primary" disabled={busy}>
              {submitLabel}
            </button>
          </div>
        </form>

        <LiveListingPreview draft={draft} previewUrl={photo.previewUrl} />
      </div>
    </>
  );
}
