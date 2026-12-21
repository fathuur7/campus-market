import type { Transition } from "motion/react";

/**
 * Hallmark Studio restrained motion curve:
 * ease-out only, <= 220ms, opacity and transform y only.
 */
export const EASE_STUDIO: readonly [number, number, number, number] = [
  0.16, 1, 0.3, 1,
];

export const TRANSITION_MICRO: Transition = {
  duration: 0.12,
  ease: EASE_STUDIO,
};

export const TRANSITION_SHORT: Transition = {
  duration: 0.18,
  ease: EASE_STUDIO,
};

export const TRANSITION_PAGE: Transition = {
  duration: 0.22,
  ease: EASE_STUDIO,
};
