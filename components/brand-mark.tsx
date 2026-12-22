import React from "react";
import { cn } from "@/lib/utils";

/** Precision geometric brand mark using cobalt stroke and crisp white star core. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-7 shrink-0", className)}
    >
      <rect
        x="1.25"
        y="1.25"
        width="25.5"
        height="25.5"
        rx="6"
        fill="#131929"
        stroke="#3B82F6"
        strokeWidth="1.5"
      />
      <path
        d="M14 6.2L16.1 11.9L21.8 14L16.1 16.1L14 21.8L11.9 16.1L6.2 14L11.9 11.9L14 6.2Z"
        fill="#60A5FA"
      />
      <circle cx="14" cy="14" r="2" fill="#FFFFFF" />
    </svg>
  );
}
