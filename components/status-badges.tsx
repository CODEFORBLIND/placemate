import React from "react";
import { cn } from "@/lib/utils";

type StatusTone = {
  pill: string;
  dot: string;
};

const NEUTRAL: StatusTone = {
  pill: "border-border bg-muted/75 text-muted-foreground",
  dot: "bg-muted-foreground/70",
};

const POSITIVE: StatusTone = {
  pill: "border-emerald-700/20 bg-emerald-50/90 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  dot: "bg-emerald-600 dark:bg-emerald-400",
};

const WARNING: StatusTone = {
  pill: "border-amber-700/20 bg-amber-50/90 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
  dot: "bg-amber-600 dark:bg-amber-400",
};

const INFO: StatusTone = {
  pill: "border-blue-700/20 bg-blue-50/90 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300",
  dot: "bg-blue-600 dark:bg-blue-400",
};

const NEGATIVE: StatusTone = {
  pill: "border-rose-700/20 bg-rose-50/90 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
  dot: "bg-rose-600 dark:bg-rose-400",
};

const TONE_MAP: Record<string, StatusTone> = {
  APPLIED: NEUTRAL,
  SHORTLISTED: WARNING,
  INTERVIEWING: INFO,
  OFFERED: POSITIVE,
  REJECTED: NEGATIVE,

  PENDING: WARNING,
  ACCEPTED: POSITIVE,

  APPROVED: POSITIVE,
  PENDING_APPROVAL: WARNING,
  DRAFT: NEUTRAL,
  Placed: POSITIVE,
  Active: INFO,
  Pending: WARNING,
  Draft: NEUTRAL,

  Best: POSITIVE,
  Average: WARNING,
  Poor: NEGATIVE,
  "Not assessed": NEUTRAL,
};

export const STATUS_LABEL_MAP: Record<string, string> = {
  APPLIED: "Applied",
  SHORTLISTED: "Shortlisted",
  INTERVIEWING: "Interview Scheduled",
  OFFERED: "Offer Issued",
  REJECTED: "Not Selected",
  PENDING: "Awaiting Decision",
  ACCEPTED: "Accepted",
  APPROVED: "Verified",
  PENDING_APPROVAL: "Under Review",
  DRAFT: "Draft",
  FULL_TIME: "Full-time",
  INTERNSHIP: "Internship",
  REMOTE: "Remote",
  ONSITE: "On-site",
  HYBRID: "Hybrid",
};

export function statusLabel(status: string): string {
  return STATUS_LABEL_MAP[status] ?? status;
}

export function StatusBadge({
  status,
  labelOverride,
  className,
}: {
  status: string;
  labelOverride?: string;
  className?: string;
}) {
  const tone = TONE_MAP[status] ?? NEUTRAL;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium whitespace-nowrap leading-none",
        tone.pill,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", tone.dot)} />
      {labelOverride ?? STATUS_LABEL_MAP[status] ?? status}
    </span>
  );
}

const PIPELINE_STAGES = [
  { key: "APPLIED", label: "Applied" },
  { key: "SHORTLISTED", label: "Shortlisted" },
  { key: "INTERVIEWING", label: "Interview" },
  { key: "OFFERED", label: "Offer" },
] as const;

const STAGE_INDEX: Record<string, number> = {
  APPLIED: 0,
  SHORTLISTED: 1,
  INTERVIEWING: 2,
  OFFERED: 3,
};

/** Signature Swiss stage-rail showing exact progress across the 4 placement stages. */
export function StageRail({
  status,
  className,
}: {
  status: "APPLIED" | "SHORTLISTED" | "INTERVIEWING" | "OFFERED" | "REJECTED";
  className?: string;
}) {
  const isRejected = status === "REJECTED";
  const currentIdx = isRejected ? -1 : (STAGE_INDEX[status] ?? 0);

  return (
    <div
      aria-label={`Stage: ${statusLabel(status)}`}
      className={cn("w-full", className)}
    >
      <div className="grid grid-cols-4 gap-1.5">
        {PIPELINE_STAGES.map((stage, idx) => {
          const reached = !isRejected && idx <= currentIdx;
          const isCurrent = !isRejected && idx === currentIdx;
          return (
            <div key={stage.key} className="space-y-1.5">
              <div
                className={cn(
                  "h-1.5 w-full rounded-full transition-colors",
                  isRejected
                    ? idx === 0
                      ? "bg-rose-500/70"
                      : "bg-border"
                    : reached
                      ? status === "OFFERED"
                        ? "bg-emerald-600 dark:bg-emerald-400"
                        : isCurrent
                          ? "bg-primary"
                          : "bg-primary/55"
                      : "bg-border",
                )}
              />
              <div
                className={cn(
                  "text-[11.5px] leading-none truncate",
                  isRejected
                    ? "text-muted-foreground/70"
                    : isCurrent
                      ? "font-semibold text-foreground"
                      : reached
                        ? "text-muted-foreground"
                        : "text-muted-foreground/60",
                )}
              >
                {stage.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ScoreValue({
  value,
  suffix = "%",
  className,
}: {
  value: number | null | undefined;
  suffix?: string;
  className?: string;
}) {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground tabular-nums">—</span>;
  }
  const color =
    value >= 75
      ? "text-emerald-700 dark:text-emerald-400"
      : value >= 55
        ? "text-amber-700 dark:text-amber-400"
        : "text-rose-700 dark:text-rose-400";
  return (
    <span
      className={cn("font-mono font-semibold tabular-nums", color, className)}
    >
      {value}
      {suffix}
    </span>
  );
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatJobMode(employmentType: string, jobType: string): string {
  return `${STATUS_LABEL_MAP[employmentType] ?? employmentType} · ${STATUS_LABEL_MAP[jobType] ?? jobType}`;
}
