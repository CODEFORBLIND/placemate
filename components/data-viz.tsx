import React from "react";
import { cn } from "@/lib/utils";

/**
 * Compact 3px inline data bar paired with a tabular numeric figure.
 * Colour goes strictly on data, never chrome.
 */
export function InlineDataBar({
  value,
  max = 100,
  tone = "data",
  suffix = "%",
  className,
}: {
  value: number | null | undefined;
  max?: number;
  tone?: "data" | "positive" | "neutral";
  suffix?: string;
  className?: string;
}) {
  if (value === null || value === undefined) {
    return <span className="text-[#6e6e78] tabular-nums">—</span>;
  }

  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  const fillColor =
    tone === "positive"
      ? "bg-[#3fc07a]"
      : tone === "neutral"
        ? "bg-[#71717a]"
        : "bg-[#3b82f6]";

  return (
    <div className={cn("inline-flex flex-col items-end gap-1 min-w-[56px]", className)}>
      <span className="text-[13px] font-medium text-foreground tabular-nums leading-none">
        {value}
        <span className="text-[11px] text-muted-foreground">{suffix}</span>
      </span>
      <div className="h-[3px] w-14 overflow-hidden rounded-[1px] bg-[#222227]">
        <div
          className={cn("h-full rounded-[1px]", fillColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/**
 * Horizontal enterprise bar list for the Placement Funnel (TPO & PC).
 * One data hue on the final outcome ("Placed"), neutral bars for pipeline stages.
 */
export function PlacementFunnelChart({
  stages,
}: {
  stages: { label: string; count: number; highlight?: boolean }[];
}) {
  const maxVal = Math.max(1, ...stages.map((s) => s.count));

  return (
    <div className="space-y-3">
      {stages.map((stage) => {
        const pct = Math.round((stage.count / maxVal) * 100);
        return (
          <div key={stage.label} className="space-y-1.5">
            <div className="flex items-baseline justify-between text-[13px]">
              <span
                className={
                  stage.highlight
                    ? "font-medium text-foreground"
                    : "text-muted-foreground"
                }
              >
                {stage.label}
              </span>
              <span className="tabular-nums font-medium text-foreground">
                {stage.count}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[#1a1a1f]">
              <div
                className={cn(
                  "h-full rounded-[2px]",
                  stage.highlight ? "bg-[#3fc07a]" : "bg-[#3b82f6]",
                )}
                style={{ width: `${stage.count === 0 ? 0 : Math.max(3, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Enterprise horizontal bar breakdown for ATS Rubric scores.
 * Uses right-aligned tabular figures and one clean data hue.
 */
export function RubricBarList({
  items,
}: {
  items: { key: string; label: string; score: number; max: number }[];
}) {
  return (
    <div className="divide-y divide-[#1a1a1e] border-y border-[#1e1e22]">
      {items.map((item) => {
        const pct = Math.max(
          0,
          Math.min(100, Math.round((item.score / item.max) * 100)),
        );
        return (
          <div
            key={item.key}
            className="grid grid-cols-[1fr_120px_64px] items-center gap-4 py-2.5 text-[13px]"
          >
            <span className="text-foreground truncate">{item.label}</span>
            <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[#1c1c21]">
              <div
                className="h-full rounded-[2px] bg-[#3b82f6]"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-right tabular-nums text-xs text-muted-foreground">
              <span className="text-foreground font-medium">{item.score}</span>/
              {item.max}
            </span>
          </div>
        );
      })}
    </div>
  );
}
