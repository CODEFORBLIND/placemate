import React from "react";
import { cn } from "@/lib/utils";

/** Swiss architectural monogram mark for PlaceMate. */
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
        rx="5.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeOpacity="0.35"
      />
      {/* Architectural pillar + cantilevered bowl */}
      <path
        d="M8.25 20.25V7.75H14.5C17.55 7.75 19.75 9.55 19.75 12.25C19.75 14.95 17.55 16.75 14.5 16.75H10.85V20.25H8.25ZM10.85 14.45H14.25C15.95 14.45 17.1 13.6 17.1 12.25C17.1 10.9 15.95 10.05 14.25 10.05H10.85V14.45Z"
        fill="currentColor"
      />
      {/* Precision registration dot */}
      <circle cx="19.25" cy="19.25" r="1.5" fill="#34D399" />
    </svg>
  );
}
