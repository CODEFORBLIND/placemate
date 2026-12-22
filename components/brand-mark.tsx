import React from "react";
import { cn } from "@/lib/utils";

/** Geometric PlaceMate brand mark used consistently across landing, auth, and portals. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-7 shrink-0", className)}
    >
      <rect width="32" height="32" rx="7" fill="#2563EB" />
      <path
        d="M16 6.5L18.4 13.6L25.5 16L18.4 18.4L16 25.5L13.6 18.4L6.5 16L13.6 13.6L16 6.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
