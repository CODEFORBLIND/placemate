import React from "react";
import { cn } from "@/lib/utils";

/** Compact 4px cobalt inline data bar paired with a readable tabular figure. */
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
    return <span className="text-[#6e6e7a] tabular-nums text-[14px]">—</span>;
  }

  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  const fillColor =
    tone === "positive"
      ? "bg-[#3fc07a]"
      : tone === "neutral"
        ? "bg-[#71717a]"
        : "bg-[#3b82f6]";

  return (
    <div
      className={cn(
        "inline-flex flex-col items-end gap-1.5 min-w-[68px]",
        className,
      )}
    >
      <span className="text-[14px] font-semibold text-foreground tabular-nums leading-none">
        {value}
        <span className="text-[12px] font-normal text-muted-foreground">
          {suffix}
        </span>
      </span>
      <div className="h-[4px] w-16 overflow-hidden rounded-[2px] bg-[#222430]">
        <div
          className={cn("h-full rounded-[2px]", fillColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/** Horizontal enterprise placement funnel chart using cobalt pipeline bars and emerald outcome. */
export function PlacementFunnelChart({
  stages,
}: {
  stages: { label: string; count: number; highlight?: boolean }[];
}) {
  const maxVal = Math.max(1, ...stages.map((s) => s.count));

  return (
    <div className="space-y-4">
      {stages.map((stage) => {
        const pct = Math.round((stage.count / maxVal) * 100);
        return (
          <div key={stage.label} className="space-y-2">
            <div className="flex items-baseline justify-between text-[14px]">
              <span
                className={
                  stage.highlight
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground"
                }
              >
                {stage.label}
              </span>
              <span className="tabular-nums text-[15px] font-semibold text-foreground">
                {stage.count}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-[3px] bg-[#1b1d27]">
              <div
                className={cn(
                  "h-full rounded-[3px]",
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

/** Enterprise horizontal rubric bar list for ATS score breakdown. */
export function RubricBarList({
  items,
}: {
  items: { key: string; label: string; score: number; max: number }[];
}) {
  return (
    <div className="divide-y divide-[#1e202b] border-y border-border">
      {items.map((item) => {
        const pct = Math.max(
          0,
          Math.min(100, Math.round((item.score / item.max) * 100)),
        );
        return (
          <div
            key={item.key}
            className="grid grid-cols-[1fr_140px_76px] items-center gap-5 py-3 text-[14px]"
          >
            <span className="text-foreground truncate font-medium">
              {item.label}
            </span>
            <div className="h-2 w-full overflow-hidden rounded-[3px] bg-[#1c1e29]">
              <div
                className="h-full rounded-[3px] bg-[#3b82f6]"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-right tabular-nums text-[13px] text-muted-foreground">
              <span className="text-foreground font-semibold">{item.score}</span>
              /{item.max}
            </span>
          </div>
        );
      })}
    </div>
  );
}
