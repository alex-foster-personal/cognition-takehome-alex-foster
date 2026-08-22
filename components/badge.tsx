import type { ReactNode } from "react";
import type { Tone } from "@/lib/display";

// Shared status badge. FROZEN after S1.
//
// House style: tinted background, 1px same-hue border, darker same-hue text,
// square corners, uppercase notation type. No solid-filled pills except the
// single `emphasis="loud"` instance a screen is allowed for a genuinely
// blocking count.

const TONE_CLASSES: Record<Tone, string> = {
  positive: "bg-positive-tint border-positive-base text-positive-text",
  negative: "bg-negative-tint border-negative-base text-negative-text",
  warning: "bg-warning-tint border-warning-base text-warning-text",
  info: "bg-info-tint border-info-base text-info-text",
  neutral: "bg-neutral-tint border-neutral-base text-neutral-text",
};

const LOUD_CLASSES: Record<Tone, string> = {
  positive: "bg-positive-base border-positive-base text-surface-primary",
  negative: "bg-negative-base border-negative-base text-surface-primary",
  warning: "bg-warning-base border-warning-base text-surface-primary",
  info: "bg-info-base border-info-base text-surface-primary",
  neutral: "bg-neutral-base border-neutral-base text-surface-primary",
};

export interface BadgeProps {
  tone: Tone;
  /** `loud` is a solid fill; at most one per screen. */
  emphasis?: "default" | "loud";
  /** Hover explanation for the state the badge names. */
  title?: string;
  children: ReactNode;
}

export function Badge({
  tone,
  emphasis = "default",
  title,
  children,
}: BadgeProps) {
  const toneClasses =
    emphasis === "loud" ? LOUD_CLASSES[tone] : TONE_CLASSES[tone];
  return (
    <span
      title={title}
      className={`notation inline-flex items-center border px-[var(--space-75)] py-[var(--space-25)] ${toneClasses}`}
    >
      {children}
    </span>
  );
}
