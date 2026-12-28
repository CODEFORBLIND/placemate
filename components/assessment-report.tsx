"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  IconAlert,
  IconCancelCircle,
  IconCheckCircle,
  IconClock,
  IconRefresh,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/feedback";
import { ScoreValue } from "@/components/status-badges";
import { apiData, ApiError } from "@/lib/client-api";
import { cn } from "@/lib/utils";

export type AssessmentReportItem = {
  id: number;
  question_type: string;
  question_text: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  user_answer: string | null;
  is_correct: boolean;
};

export type AssessmentReportMeta = {
  id: number;
  title: string;
  score: number;
  maxScore: number;
  percent: number;
  summary: string | null;
  completedAt: string;
};

export type AssessmentReportPayload = {
  assessment: AssessmentReportMeta;
  report: AssessmentReportItem[];
};

function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

type FilterMode = "all" | "correct" | "incorrect";

interface AssessmentReportDetailsProps {
  assessment?: AssessmentReportMeta | null;
  report: AssessmentReportItem[];
  className?: string;
}

export function AssessmentReportDetails({
  assessment,
  report,
  className,
}: AssessmentReportDetailsProps) {
  const [filter, setFilter] = useState<FilterMode>("all");

  const stats = useMemo(() => {
    const total = report.length > 0 ? report.length : (assessment?.maxScore ?? 0);
    const correct =
      report.length > 0
        ? report.filter((r) => r.is_correct).length
        : (assessment?.score ?? 0);
    const unanswered = report.filter((r) => r.user_answer === null).length;
    const incorrect = Math.max(0, total - correct);
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;

    const byTypeMap = new Map<string, { correct: number; total: number }>();
    for (const item of report) {
      const key = item.question_type || "general";
      const entry = byTypeMap.get(key) ?? { correct: 0, total: 0 };
      entry.total += 1;
      if (item.is_correct) entry.correct += 1;
      byTypeMap.set(key, entry);
    }

    return {
      total,
      correct,
      incorrect,
      unanswered,
      percent,
      byType: Array.from(byTypeMap.entries()).map(([type, counts]) => ({
        type,
        ...counts,
      })),
    };
  }, [assessment, report]);

  const filteredReport = useMemo(() => {
    if (filter === "correct") return report.filter((r) => r.is_correct);
    if (filter === "incorrect") return report.filter((r) => !r.is_correct);
    return report;
  }, [report, filter]);

  return (
    <div className={cn("w-full space-y-5 text-left", className)}>
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-muted/40 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-3.5">
          <div className="text-[11px] text-muted-foreground">Score</div>
          <div className="mt-1 font-mono text-[18px] font-semibold tabular-nums text-foreground">
            {stats.correct}/{stats.total}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-muted-foreground">Accuracy</div>
          <div className="mt-1 text-[18px] font-semibold tabular-nums">
            <ScoreValue value={stats.percent} />
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-muted-foreground">Breakdown</div>
          <div className="mt-1 flex items-center gap-2 text-[13px] tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
              {stats.correct} right
            </span>
            <span className="text-muted-foreground">·</span>
            <span className="text-rose-700 dark:text-rose-400 font-medium">
              {stats.incorrect} wrong
            </span>
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] text-muted-foreground">Completed</div>
          <div className="mt-1 text-[12px] text-foreground leading-snug">
            {assessment?.completedAt
              ? formatDateTime(assessment.completedAt)
              : "Just now"}
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      {stats.byType.length > 0 && (
        <div className="space-y-2">
          <div className="text-[12px] font-medium text-muted-foreground">
            Performance by category
          </div>
          <div className="flex flex-wrap gap-2">
            {stats.byType.map((cat) => {
              const allRight = cat.correct === cat.total;
              const noneRight = cat.correct === 0;
              return (
                <div
                  key={cat.type}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-[12px]",
                    allRight
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : noneRight
                        ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                        : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
                  )}
                >
                  <span className="capitalize font-medium">{cat.type}</span>
                  <span className="font-mono tabular-nums">
                    {cat.correct}/{cat.total}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {report.length === 0 ? (
        <div className="rounded-lg border border-border bg-muted/40 p-5 text-[13px] text-muted-foreground">
          {assessment?.summary
            ? `${assessment.summary}. Detailed question-by-question breakdown is not available for this record.`
            : "Detailed question-by-question breakdown is not available for this assessment."}
        </div>
      ) : (
        <>
          {/* Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="text-[13px] font-medium text-foreground">
              Question analysis
            </div>
            <div className="inline-flex items-center gap-1 rounded-md border border-border bg-muted p-1">
              {(
                [
                  { id: "all", label: `All (${report.length})` },
                  { id: "correct", label: `Correct (${stats.correct})` },
                  { id: "incorrect", label: `Incorrect (${stats.incorrect})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "rounded px-2.5 py-1 text-[12px] font-medium transition-colors",
                    filter === tab.id
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredReport.length === 0 ? (
            <div className="rounded-lg border border-border bg-muted/40 py-8 px-4 text-center text-[13px] text-muted-foreground">
              {filter === "incorrect"
                ? "Perfect score — no incorrect questions to review."
                : "No questions match this filter."}
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredReport.map((item) => {
                const questionNumber =
                  report.findIndex((q) => q.id === item.id) + 1;
                const isSkipped = item.user_answer === null;

                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-muted/30 p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-muted-foreground">
                          Q{questionNumber}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[11px] capitalize"
                        >
                          {item.question_type}
                        </Badge>
                      </div>

                      {item.is_correct ? (
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 dark:text-emerald-400">
                          <IconCheckCircle className="h-3.5 w-3.5" />
                          Correct
                        </span>
                      ) : isSkipped ? (
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-amber-700 dark:text-amber-400">
                          <IconClock className="h-3.5 w-3.5" />
                          Unanswered
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-rose-700 dark:text-rose-400">
                          <IconCancelCircle className="h-3.5 w-3.5" />
                          Incorrect
                        </span>
                      )}
                    </div>

                    <p className="text-[14px] font-medium leading-relaxed text-foreground">
                      {item.question_text}
                    </p>

                    <div className="space-y-2 text-[13px]">
                      <div
                        className={cn(
                          "rounded-md border px-3 py-2.5",
                          item.is_correct
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : isSkipped
                              ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                              : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
                        )}
                      >
                        <span className="font-semibold">Your answer: </span>
                        {item.user_answer ?? "Not answered"}
                      </div>

                      {!item.is_correct && (
                        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                          <span className="font-semibold">
                            Correct answer:{" "}
                          </span>
                          {item.correct_answer}
                        </div>
                      )}
                    </div>

                    <div className="rounded-md border border-border bg-card px-3 py-2.5 text-[13px] leading-relaxed text-muted-foreground">
                      <span className="font-medium text-foreground">
                        Explanation:{" "}
                      </span>
                      {item.explanation}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

interface AssessmentReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: number | "latest" | null;
}

export function AssessmentReportDialog({
  open,
  onOpenChange,
  target,
}: AssessmentReportDialogProps) {
  const [retryNonce, setRetryNonce] = useState(0);
  const [fetchState, setFetchState] = useState<{
    key: string;
    data: AssessmentReportPayload | null;
    error: string | null;
  } | null>(null);

  const requestKey =
    open && target !== null ? `${String(target)}:${retryNonce}` : null;

  useEffect(() => {
    if (!requestKey || target === null) return;
    let cancelled = false;

    const query =
      target === "latest"
        ? "/api/agents/tutor?report=latest"
        : `/api/agents/tutor?assessmentId=${target}`;

    apiData<AssessmentReportPayload>(query, { cache: "no-store" })
      .then((res) => {
        if (!cancelled) {
          setFetchState({ key: requestKey, data: res, error: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFetchState({
            key: requestKey,
            data: null,
            error:
              err instanceof ApiError
                ? err.message
                : "Could not load assessment report.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, target]);

  const current =
    requestKey && fetchState?.key === requestKey ? fetchState : null;
  const loading = Boolean(requestKey) && current === null;
  const data = current?.data ?? null;
  const error = current?.error ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {data?.assessment.title ?? "Assessment report"}
          </DialogTitle>
          <DialogDescription>
            {data
              ? `Completed ${formatDateTime(data.assessment.completedAt)} · Review your answers and explanations`
              : "Detailed analysis of your practice assessment."}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4">
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 space-y-3">
              <div className="flex items-center gap-2 text-[13px] text-destructive">
                <IconAlert className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRetryNonce((n) => n + 1)}
              >
                <IconRefresh className="mr-1.5 h-3.5 w-3.5" />
                Try again
              </Button>
            </div>
          ) : data ? (
            <AssessmentReportDetails
              key={data.assessment.id}
              assessment={data.assessment}
              report={data.report}
            />
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
