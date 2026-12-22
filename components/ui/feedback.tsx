import * as React from "react";
import { cn } from "@/lib/utils";

/** Flat neutral placeholder bar — no pulsing shimmer gradients. */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="skeleton"
      className={cn("rounded-[4px] bg-[#1a1a1e]", className)}
      {...props}
    />
  );
}

function Separator({
  className,
  orientation = "horizontal",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  orientation?: "horizontal" | "vertical";
}) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn(
        "shrink-0 bg-border",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className,
      )}
      {...props}
    />
  );
}

function Progress({
  value = 0,
  className,
  barClassName,
}: {
  value?: number;
  className?: string;
  barClassName?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-[2px] bg-[#1e1e23]",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-[2px] bg-[#3b82f6] transition-all duration-200",
          barClassName,
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export { Skeleton, Separator, Progress };
