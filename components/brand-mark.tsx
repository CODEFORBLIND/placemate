import React from "react";
import { cn } from "@/lib/utils";

/** Minimal monochrome architectural mark for PlaceMate (no coloured box). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-5 shrink-0 text-foreground", className)}
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M12 6.2L13.7 10.3L17.8 12L13.7 13.7L12 17.8L10.3 13.7L6.2 12L10.3 10.3L12 6.2Z"
        fill="currentColor"
      />
    </svg>
  );
}
