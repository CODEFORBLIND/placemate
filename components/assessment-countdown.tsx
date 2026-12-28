"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { IconClock } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;

function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

function formatUnlockTime(iso: string, referenceIso?: string | null): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const refDate = referenceIso ? new Date(referenceIso) : null;
  const base = refDate && !Number.isNaN(refDate.getTime()) ? refDate : null;

  const timeStr = date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  if (base) {
    const isSameDay =
      date.getFullYear() === base.getFullYear() &&
      date.getMonth() === base.getMonth() &&
      date.getDate() === base.getDate();

    const tomorrow = new Date(base);
    tomorrow.setDate(base.getDate() + 1);
    const isTomorrow =
      date.getFullYear() === tomorrow.getFullYear() &&
      date.getMonth() === tomorrow.getMonth() &&
      date.getDate() === tomorrow.getDate();

    if (isSameDay) return `Unlocks today at ${timeStr}`;
    if (isTomorrow) return `Unlocks tomorrow at ${timeStr}`;
  }

  const dateStr = date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
  return `Unlocks ${dateStr} at ${timeStr}`;
}

export type CountdownState = {
  isLocked: boolean;
  remainingMs: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
  progressPercent: number;
  unlockLabel: string;
};

/**
 * Live 1-second automatic countdown timer compensated for client/server clock skew.
 * Recomputes from the target timestamp on each tick so browser tab sleep never causes drift.
 */
export function useAssessmentCountdown(
  targetIso: string | null | undefined,
  serverNowIso?: string | null,
  onExpire?: () => void,
): CountdownState {
  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  const targetMs = useMemo(() => {
    if (!targetIso) return null;
    const parsed = new Date(targetIso).getTime();
    return Number.isNaN(parsed) ? null : parsed;
  }, [targetIso]);

  const serverNowMs = useMemo(() => {
    if (!serverNowIso) return null;
    const parsed = new Date(serverNowIso).getTime();
    return Number.isNaN(parsed) ? null : parsed;
  }, [serverNowIso]);

  const initialRemainingMs = useMemo(() => {
    if (targetMs === null || serverNowMs === null) return 0;
    return Math.max(0, targetMs - serverNowMs);
  }, [targetMs, serverNowMs]);

  const [tickState, setTickState] = useState<{
    targetIso: string;
    remainingMs: number;
  } | null>(null);

  const firedForTargetRef = useRef<string | null>(null);

  useEffect(() => {
    if (!targetIso || targetMs === null) return;

    const offsetMs = serverNowMs !== null ? serverNowMs - Date.now() : 0;

    const update = () => {
      const next = Math.max(0, targetMs - (Date.now() + offsetMs));
      setTickState({ targetIso, remainingMs: next });
      if (next <= 0) {
        clearInterval(interval);
        if (firedForTargetRef.current !== targetIso) {
          firedForTargetRef.current = targetIso;
          onExpireRef.current?.();
        }
      }
    };

    const immediate = serverNowMs === null ? setTimeout(update, 0) : null;
    const interval = setInterval(update, 1000);

    return () => {
      if (immediate !== null) clearTimeout(immediate);
      clearInterval(interval);
    };
  }, [targetIso, targetMs, serverNowMs]);

  const remainingMs = !targetIso
    ? 0
    : tickState?.targetIso === targetIso
      ? tickState.remainingMs
      : initialRemainingMs;

  const totalSeconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const isLocked = Boolean(targetIso) && remainingMs > 0;
  const elapsedMs = Math.max(0, Math.min(DAY_MS, DAY_MS - remainingMs));
  const progressPercent = Math.round((elapsedMs / DAY_MS) * 100);

  return {
    isLocked,
    remainingMs,
    hours,
    minutes,
    seconds,
    formatted: `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`,
    progressPercent,
    unlockLabel: targetIso ? formatUnlockTime(targetIso, serverNowIso) : "",
  };
}

interface AssessmentCooldownBannerProps {
  countdown: CountdownState;
  compact?: boolean;
  className?: string;
}

export function AssessmentCooldownBanner({
  countdown,
  compact = false,
  className,
}: AssessmentCooldownBannerProps) {
  if (!countdown.isLocked) return null;

  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-muted/40",
        compact ? "p-4 space-y-3" : "p-5 space-y-3.5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] font-medium text-foreground">
          <IconClock className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>Next assessment unlocks in</span>
        </div>
        <Badge
          variant="outline"
          className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 text-[11px]"
        >
          1 per day
        </Badge>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div
          className={cn(
            "font-mono font-semibold tracking-tight tabular-nums text-foreground leading-none",
            compact ? "text-[26px]" : "text-[32px]",
          )}
          aria-live="off"
        >
          {countdown.formatted}
        </div>
        {countdown.unlockLabel && (
          <span className="text-[12px] text-muted-foreground">
            {countdown.unlockLabel}
          </span>
        )}
      </div>

      <Progress
        value={countdown.progressPercent}
        barClassName="bg-amber-500"
      />
    </div>
  );
}
