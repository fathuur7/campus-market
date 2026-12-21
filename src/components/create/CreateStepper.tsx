"use client";

import type { ListingDraft } from "@/types/marketplace";

interface CreateStepperProps {
  draft: ListingDraft;
  hasPhoto: boolean;
}

export function CreateStepper({ draft, hasPhoto }: CreateStepperProps) {
  const step2Done = Boolean(
    draft.title.trim() && draft.price.trim() && draft.sellerEmail.trim(),
  );
  const step3Done = step2Done && Boolean(hasPhoto || draft.description.trim());
  const progress = step3Done ? 1 : step2Done ? 2 / 3 : 1 / 3;

  const steps = [
    { num: 1, label: "Listing type", complete: true, active: false },
    {
      num: 2,
      label: "Details and photo",
      complete: step2Done,
      active: !step2Done,
    },
    {
      num: 3,
      label: "Ready to preview",
      complete: step3Done,
      active: step2Done && !step3Done,
    },
  ];

  return (
    <div
      className="mkt-stepper"
      role="group"
      aria-label="Listing creation progress"
    >
      {steps.map((step) => (
        <div
          key={step.num}
          className="mkt-step"
          data-complete={step.complete ? "true" : undefined}
          data-active={step.active ? "true" : undefined}
        >
          <span className="mkt-step-num" aria-hidden="true">
            {step.num}
          </span>
          <span>
            {step.num}. {step.label}
          </span>
        </div>
      ))}

      <div className="mkt-stepper-track" aria-hidden="true">
        <span
          className="mkt-stepper-fill"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
    </div>
  );
}
