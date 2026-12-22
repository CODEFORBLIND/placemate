import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONE_MAP: Record<string, string> = {
  // Application statuses
  APPLIED: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  SHORTLISTED: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  INTERVIEWING: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  OFFERED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  REJECTED: "border-rose-500/30 bg-rose-500/10 text-rose-300",

  // Offer statuses
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  ACCEPTED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",

  // Profile / Placement statuses
  APPROVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  PENDING_APPROVAL: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  DRAFT: "border-border bg-secondary text-muted-foreground",
  Placed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  Active: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  Pending: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  Draft: "border-border bg-secondary text-muted-foreground",

  // Assessment categories
  Best: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  Average: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  Poor: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  "Not assessed": "border-border bg-secondary text-muted-foreground",
};

const LABEL_MAP: Record<string, string> = {
  APPLIED: "Applied",
  SHORTLISTED: "Shortlisted",
  INTERVIEWING: "Interviewing",
  OFFERED: "Offered",
  REJECTED: "Rejected",
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  APPROVED: "Approved",
  PENDING_APPROVAL: "Pending approval",
  DRAFT: "Draft",
  FULL_TIME: "Full-time",
  INTERNSHIP: "Internship",
  REMOTE: "Remote",
  ONSITE: "On-site",
  HYBRID: "Hybrid",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-medium",
        TONE_MAP[status] ?? "border-border bg-secondary text-secondary-foreground",
        className,
      )}
    >
      {LABEL_MAP[status] ?? status}
    </Badge>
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
    return <span className="font-mono text-muted-foreground">—</span>;
  }
  const color =
    value >= 75
      ? "text-emerald-400"
      : value >= 55
        ? "text-amber-400"
        : "text-rose-400";
  return (
    <span className={cn("font-mono font-medium tabular-nums", color, className)}>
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
