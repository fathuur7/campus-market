"use client";

import { useId, useRef, useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { MarketplaceImage } from "@/components/ui/MarketplaceImage";
import { validateListingImageFile } from "@/lib/supabase/storageApi";
import { formatFileSize } from "./createValidation";

interface PhotoUploadDropzoneProps {
  file: File | null;
  previewUrl: string;
  error?: string;
  disabled?: boolean;
  onFileSelect: (file: File) => void;
  onFileError: (message: string) => void;
  onRemove: () => void;
}

export function PhotoUploadDropzone({
  file,
  previewUrl,
  error,
  disabled = false,
  onFileSelect,
  onFileError,
  onRemove,
}: PhotoUploadDropzoneProps) {
  const inputId = useId();
  const helperId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function validateAndAccept(picked: File | undefined) {
    if (!picked || disabled) return;
    const result = validateListingImageFile(picked);
    if (!result.ok) {
      onFileError(result.error);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    onFileSelect(picked);
  }

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    validateAndAccept(event.target.files?.[0]);
  }

  function handleDragOver(event: React.DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    if (!disabled && !dragging) setDragging(true);
  }

  function handleDragLeave() {
    setDragging(false);
  }

  function handleDrop(event: React.DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    validateAndAccept(event.dataTransfer.files?.[0]);
  }

  function handleRemoveClick() {
    if (disabled) return;
    if (inputRef.current) inputRef.current.value = "";
    onRemove();
  }

  return (
    <div className="mkt-field">
      <span className="mkt-label">Listing photo</span>

      <label
        htmlFor={inputId}
        className="mkt-dropzone"
        data-dragging={dragging ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          id={inputId}
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={helperId}
          onChange={handleChange}
        />
        <Upload size={20} aria-hidden="true" />
        <span>
          {file
            ? "Choose or drop another photo to replace"
            : "Choose a photo or drag it here"}
        </span>
        <span className="mkt-create-sub">
          JPEG, PNG, WebP, or GIF up to 5 MB
        </span>
      </label>

      {file && previewUrl && (
        <div className="mkt-upload-preview">
          <div className="mkt-seller-id">
            <div className="mkt-upload-thumb">
              <MarketplaceImage
                src={previewUrl}
                alt="Selected listing photo thumbnail"
                sizes="64px"
                priority
                compact
              />
            </div>
            <div className="mkt-seller-meta">
              <span className="mkt-seller-name">{file.name}</span>
              <span className="mkt-seller-dept num">
                {formatFileSize(file.size)}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="mkt-btn mkt-btn--sm"
            disabled={disabled}
            onClick={handleRemoveClick}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Remove photo</span>
          </button>
        </div>
      )}

      <p
        id={helperId}
        className={error ? "mkt-helper mkt-helper--error" : "mkt-helper"}
        role={error ? "alert" : undefined}
      >
        {error ?? "Required. Upload one clear daylight photo of your item."}
      </p>
    </div>
  );
}
