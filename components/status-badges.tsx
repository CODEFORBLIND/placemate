import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Restrained dark-tinted semantic status tokens (hue on a dark tint of itself).
 * Colour communicates real status only — never decorative chrome.
 */
const TONE_MAP: Record<string, string> = {
  // Application pipeline
  APPLIED: "border-[#27272d] bg-[#18181c] text-[#b4b4be]",
  SHORTLISTED: "border-[#3a2d15] bg-[#211a0d] text-[#e5a835]",
  INTERVIEWING: "border-[#1d324d] bg-[#111c2b] text-[#6aa6f8]",
  OFFERED: "border-[#193c28] bg-[#102419] text-[#45c47c]",
  REJECTED: "border-[#421e26] bg-[#241116] text-[#e86b82]",

  // Offer statuses
  PENDING: "border-[#3a2d15] bg-[#211a0d] text-[#e5a835]",
  ACCEPTED: "border-[#193c28] bg-[#102419] text-[#45c47c]",

  // Profile & placement statuses
  APPROVED: "border-[#193c28] bg-[#102419] text-[#45c47c]",
  PENDING_APPROVAL: "border-[#3a2d15] bg-[#211a0d] text-[#e5a835]",
  DRAFT: "border-[#27272d] bg-[#18181c] text-[#9a9aa4]",
  Placed: "border-[#193c28] bg-[#102419] text-[#45c47c]",
  Active: "border-[#27272d] bg-[#18181c] text-[#d4d4dc]",
  Pending: "border-[#3a2d15] bg-[#211a0d] text-[#e5a835]",
  Draft: "border-[#27272d] bg-[#18181c] text-[#9a9aa4]",

  // Assessment performance
  Best: "border-[#193c28] bg-[#102419] text-[#45c47c]",
  Average: "border-[#3a2d15] bg-[#211a0d] text-[#e5a835]",
  Poor: "border-[#421e26] bg-[#241116] text-[#e86b82]",
  "Not assessed": "border-[#27272d] bg-[#18181c] text-[#8f8f99]",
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
        TONE_MAP[status] ?? "border-[#27272d] bg-[#18181c] text-[#c4c4cc]",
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
    return <span className="text-[#6e6e78] tabular-nums">—</span>;
  }
  const color =
    value >= 75
      ? "text-[#45c47c]"
      : value >= 55
        ? "text-[#e5a835]"
        : "text-[#e86b82]";
  return (
    <span className={cn("font-medium tabular-nums", color, className)}>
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
  return `${LABEL_MAP[employmentType] ?? employmentType} · ${LABEL_MAP[jobType] ?? jobType}`;
}
