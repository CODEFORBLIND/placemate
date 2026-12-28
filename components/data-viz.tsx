import React from "react";
import { cn } from "@/lib/utils";

/** Precision monograph inline bar paired with tabular figure. */
export function InlineDataBar({
  value,
  max = 100,
  tone = "auto",
  suffix = "%",
  className,
}: {
  value: number | null | undefined;
  max?: number;
  tone?: "auto" | "data" | "positive" | "neutral";
  suffix?: string;
  className?: string;
}) {
  if (value === null || value === undefined) {
    return (
      <span className="font-mono text-muted-foreground tabular-nums text-[13px]">
        —
      </span>
    );
  }

  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  const fillColor =
    tone === "positive"
      ? "bg-primary"
      : tone === "auto"
        ? pct >= 75
          ? "bg-primary"
          : pct >= 55
            ? "bg-amber-600 dark:bg-amber-400"
            : "bg-rose-600 dark:bg-rose-400"
        : "bg-foreground/75";

  return (
    <div
      className={cn(
        "inline-flex flex-col items-end gap-1 min-w-[68px]",
        className,
      )}
    >
      <span className="font-mono text-[13px] font-semibold text-foreground tabular-nums leading-none">
        {value}
        <span className="text-[11px] font-normal text-muted-foreground">
          {suffix}
        </span>
      </span>
      <div className="h-[4px] w-16 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", fillColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/** Placement funnel with stage-to-stage conversion percentages. */
export function PlacementFunnelChart({
  stages,
}: {
  stages: { label: string; count: number; highlight?: boolean }[];
}) {
  const maxVal = Math.max(1, ...stages.map((s) => s.count));

  return (
    <div className="space-y-4">
      {stages.map((stage, idx) => {
        const pct = Math.round((stage.count / maxVal) * 100);
        const prev = idx > 0 ? stages[idx - 1].count : null;
        const stepConv =
          prev && prev > 0 ? Math.round((stage.count / prev) * 100) : null;

        return (
          <div key={stage.label} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
              <span
                className={
                  stage.highlight
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground"
                }
              >
                {stage.label}
              </span>
              <div className="flex items-baseline gap-2.5 tabular-nums">
                {stepConv !== null && (
                  <span className="font-mono text-[11.5px] text-muted-foreground">
                    {stepConv}% conv.
                  </span>
                )}
                <span className="font-mono text-[14.5px] font-semibold text-foreground">
                  {stage.count}
                </span>
              </div>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  stage.highlight
                    ? "bg-primary"
                    : "bg-foreground/75 dark:bg-foreground/65",
                )}
                style={{
                  width: `${stage.count === 0 ? 0 : Math.max(3, pct)}%`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Horizontal rubric bar list for resume score breakdown. */
export function RubricBarList({
  items,
}: {
  items: { key: string; label: string; score: number; max: number }[];
}) {
  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map((item) => {
        const pct = Math.max(
          0,
          Math.min(100, Math.round((item.score / item.max) * 100)),
        );
        return (
          <div
            key={item.key}
            className="grid grid-cols-[1fr_130px_68px] items-center gap-4 py-3 text-[13.5px]"
          >
            <span className="text-foreground truncate font-medium">
              {item.label}
            </span>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  pct >= 75
                    ? "bg-primary"
                    : pct >= 50
                      ? "bg-amber-600 dark:bg-amber-400"
                      : "bg-rose-600 dark:bg-rose-400",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-right font-mono tabular-nums text-[12.5px] text-muted-foreground">
              <span className="text-foreground font-semibold">{item.score}</span>
              /{item.max}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Executive cohort comparison bar (e.g., MCA vs MSc placement progress). */
export function CohortProgressRow({
  label,
  placed,
  total,
  meta,
}: {
  label: string;
  placed: number;
  total: number;
  meta?: string;
}) {
  const pct = total > 0 ? Math.round((placed / total) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-[13.5px]">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-foreground">{label}</span>
          {meta && (
            <span className="text-[12px] text-muted-foreground">{meta}</span>
          )}
        </div>
        <span className="font-mono text-[13px] tabular-nums text-foreground">
          <strong>{placed}</strong>/{total}{" "}
          <span className="text-muted-foreground">({pct}%)</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${placed === 0 ? 0 : Math.max(3, pct)}%` }}
        />
      </div>
    </div>
  );
}
