"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { MarketplaceImage } from "@/components/ui/MarketplaceImage";

interface PhotoLightboxProps {
  open: boolean;
  onClose: () => void;
  imageUrl: string;
  imageAlt: string;
  title: string;
  priceLabel: string;
}

export function PhotoLightbox({
  open,
  onClose,
  imageUrl,
  imageAlt,
  title,
  priceLabel,
}: PhotoLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  function handleDialogClick(event: React.MouseEvent<HTMLDialogElement>) {
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const clickedInside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!clickedInside) {
      onClose();
    }
  }

  function handleCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="mkt-lightbox"
      style={{ margin: "auto" }}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClick={handleDialogClick}
    >
      <div className="mkt-lightbox-head">
        <div className="mkt-seller-meta">
          <h2 id={titleId}>{title}</h2>
          <span className="mkt-card-price num">{priceLabel}</span>
        </div>
        <button
          type="button"
          className="mkt-btn mkt-btn--sm"
          onClick={onClose}
        >
          <X size={15} aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>
      <div className="mkt-lightbox-stage">
        <MarketplaceImage
          src={imageUrl}
          alt={imageAlt || title}
          sizes="92vw"
          objectFit="contain"
          priority
        />
      </div>
    </dialog>
  );
}
