"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

export interface MotionShellProps {
  children: ReactNode;
}

export function MotionShell({ children }: MotionShellProps) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
