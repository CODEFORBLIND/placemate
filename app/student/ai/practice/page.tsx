"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconAlert,
  IconArrowLeft,
  IconArrowRight,
  IconCancelCircle,
  IconCheckCircle,
  IconClock,
  IconFile,
  IconFlag,
  IconLoader,
  IconPlay,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  AssessmentCooldownBanner,
  useAssessmentCountdown,
} from "@/components/assessment-countdown";
import {
  AssessmentReportDetails,
  type AssessmentReportItem,
} from "@/components/assessment-report";
import { ScoreValue } from "@/components/status-badges";
import { cn } from "@/lib/utils";

type Question = {
  id: number;
  question_type: string;
  question_text: string;
  options: string[];
};

type LockInfo = {
  assessmentId: number;
  title: string;
  completedAt: string;
  nextAvailableAt: string;
  serverNow: string;
  lastScore: number;
  maxScore: number;
  report: AssessmentReportItem[];
};

type CompletedInfo = {
  assessmentId: number;
  title: string;
  score: number;
  maxScore: number;
  completedAt: string;
  nextAvailableAt: string | null;
  serverNow: string;
  report: AssessmentReportItem[];
};

const OPTION_LABELS = ["A", "B", "C", "D"];

export default function StudentPracticePage() {
  const router = useRouter();
  const startedRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [assessmentId, setAssessmentId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [lockInfo, setLockInfo] = useState<LockInfo | null>(null);
  const [showLockedReport, setShowLockedReport] = useState(false);

  const [completedInfo, setCompletedInfo] = useState<CompletedInfo | null>(
    null,
  );
  const [showCompletedReport, setShowCompletedReport] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]));
  const [flagged, setFlagged] = useState<Set<number>>(() => new Set());
  const [submitting, setSubmitting] = useState(false);

  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const activeCooldownTarget =
    completedInfo?.nextAvailableAt ?? lockInfo?.nextAvailableAt ?? null;
  const activeServerNow =
    completedInfo?.serverNow ?? lockInfo?.serverNow ?? null;

  const countdown = useAssessmentCountdown(
    activeCooldownTarget,
    activeServerNow,
  );

  const startAssessment = useCallback(async () => {
    setLoading(true);
    setError(null);
    setLockInfo(null);
    setCompletedInfo(null);
    setShowLockedReport(false);
    setShowCompletedReport(false);
    setCurrentIndex(0);
    setAnswers({});
    setVisited(new Set([0]));
    setFlagged(new Set());

    try {
      const res = await fetch("/api/agents/tutor", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json();

      if (data.locked) {
        setLockInfo({
          assessmentId: data.assessmentId,
          title: data.title ?? "AI Technical Screening",
          completedAt: data.completedAt ?? new Date().toISOString(),
          nextAvailableAt: data.nextAvailableAt,
          serverNow: data.serverNow ?? new Date().toISOString(),
          lastScore: data.lastScore,
          maxScore: data.maxScore,
          report: data.report || [],
        });
      } else if (res.ok && data.questions) {
        setAssessmentId(data.assessmentId);
        setQuestions(data.questions);
      } else {
        setError(data.error || "Could not start practice assessment.");
      }
    } catch {
      setError("Network error while starting assessment.");
    } finally {
      setLoading(false);
    }
  }, []);

  const isActive =
    !loading && !completedInfo && !lockInfo && !error && questions.length > 0;

  useEffect(() => {
    if (!isActive) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "Reloading will reset unsaved answers.";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isActive]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    startAssessment();
  }, [startAssessment]);

  const goTo = (idx: number) => {
    if (idx < 0 || idx >= questions.length || submitting) return;
    setCurrentIndex(idx);
    setVisited((prev) => new Set(prev).add(idx));
  };

  const executeSubmit = async () => {
    if (submitting || !assessmentId) return;
    setConfirmSubmitOpen(false);
    setSubmitting(true);
    try {
      const res = await fetch("/api/agents/tutor", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({ assessmentId, answers }),
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setCompletedInfo({
          assessmentId: data.assessmentId,
          title: data.title ?? "AI Technical Screening",
          score: data.score,
          maxScore: data.maxScore,
          completedAt: data.completedAt ?? new Date().toISOString(),
          nextAvailableAt: data.nextAvailableAt ?? null,
          serverNow: data.serverNow ?? new Date().toISOString(),
          report: data.report,
        });
        setShowCompletedReport(false);
      } else {
        setError(data.error || "Could not grade assessment.");
      }
    } catch {
      setError("Network error while grading assessment.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestSubmit = () => {
    const unanswered = questions.length - Object.keys(answers).length;
    if (unanswered > 0) {
      setConfirmSubmitOpen(true);
    } else {
      executeSubmit();
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <IconLoader className="h-8 w-8 animate-spin text-primary mb-4" />
        <h2 className="text-[19px] font-semibold">
          Preparing your technical screening
        </h2>
        <p className="mt-1 text-[14px] text-muted-foreground">
          Tailoring 5 questions to the skills on your resume...
        </p>
      </div>
    );
  }

  if (lockInfo) {
    const percent =
      lockInfo.maxScore > 0
        ? Math.round((lockInfo.lastScore / lockInfo.maxScore) * 100)
        : 0;

    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center py-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-amber-600 dark:text-amber-400 mb-4">
          <IconClock className="h-6 w-6" />
        </div>

        <h1 className="text-[24px] font-semibold tracking-tight">
          {countdown.isLocked
            ? "Daily assessment completed"
            : "Your next daily assessment is ready"}
        </h1>
        <p className="mt-2 max-w-md text-[14px] text-muted-foreground">
          Last score:{" "}
          <strong className="font-mono text-foreground">
            {lockInfo.lastScore}/{lockInfo.maxScore}
          </strong>{" "}
          (<ScoreValue value={percent} />). Students can take one screening
          every 24 hours.
        </p>

        {countdown.isLocked && (
          <AssessmentCooldownBanner
            countdown={countdown}
            className="mt-6 w-full max-w-md text-left"
          />
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={() => router.push("/student/ai")}>
            <IconArrowLeft className="h-4 w-4" />
            Back to Career Prep
          </Button>
          {!countdown.isLocked && (
            <Button onClick={startAssessment}>
              <IconPlay className="h-4 w-4" />
              Start new assessment
            </Button>
          )}
          <Button
            variant={countdown.isLocked ? "default" : "outline"}
            onClick={() => setShowLockedReport((v) => !v)}
          >
            <IconFile className="h-4 w-4" />
            {showLockedReport
              ? "Hide assessment report"
              : "Inspect assessment report"}
          </Button>
        </div>

        {showLockedReport && (
          <AssessmentReportDetails
            className="mt-8"
            assessment={{
              id: lockInfo.assessmentId,
              title: lockInfo.title,
              score: lockInfo.lastScore,
              maxScore: lockInfo.maxScore,
              percent,
              summary: null,
              completedAt: lockInfo.completedAt,
            }}
            report={lockInfo.report}
          />
        )}
      </div>
    );
  }

  if (error || (!completedInfo && questions.length === 0)) {
    return (
      <div className="flex flex-col items-center py-20 text-center">
        <IconCancelCircle className="h-9 w-9 text-destructive mb-3" />
        <h2 className="text-[19px] font-semibold">Assessment unavailable</h2>
        <p className="mt-1 text-[14px] text-muted-foreground mb-5">
          {error || "Could not load questions."}
        </p>
        <Button variant="outline" onClick={() => router.push("/student/ai")}>
          <IconArrowLeft className="h-4 w-4" />
          Return to Career Prep
        </Button>
      </div>
    );
  }

  if (completedInfo) {
    const percent =
      completedInfo.maxScore > 0
        ? Math.round((completedInfo.score / completedInfo.maxScore) * 100)
        : 0;

    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center py-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-700/25 bg-emerald-50 text-primary dark:border-emerald-500/30 dark:bg-emerald-500/15 mb-4">
          <IconCheckCircle className="h-7 w-7" />
        </div>

        <h1 className="text-[24px] font-semibold tracking-tight">
          Assessment completed
        </h1>
        <div className="mt-2 flex items-baseline gap-3">
          <span className="font-mono text-4xl font-semibold tabular-nums">
            {completedInfo.score} / {completedInfo.maxScore}
          </span>
          <span className="text-lg">
            <ScoreValue value={percent} />
          </span>
        </div>
        <p className="mt-1.5 text-[14px] text-muted-foreground">
          Score saved. Review each question’s explanation below.
        </p>

        {countdown.isLocked && (
          <AssessmentCooldownBanner
            countdown={countdown}
            className="mt-6 w-full max-w-md text-left"
          />
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={() => router.push("/student/ai")}>
            <IconArrowLeft className="h-4 w-4" />
            Return to Career Prep
          </Button>
          {!countdown.isLocked && (
            <Button onClick={startAssessment}>
              <IconPlay className="h-4 w-4" />
              Start new assessment
            </Button>
          )}
          <Button onClick={() => setShowCompletedReport((v) => !v)}>
            <IconFile className="h-4 w-4" />
            {showCompletedReport
              ? "Hide assessment report"
              : "Inspect full report"}
          </Button>
        </div>

        {showCompletedReport && (
          <AssessmentReportDetails
            className="mt-8"
            assessment={{
              id: completedInfo.assessmentId,
              title: completedInfo.title,
              score: completedInfo.score,
              maxScore: completedInfo.maxScore,
              percent,
              summary: null,
              completedAt: completedInfo.completedAt,
            }}
            report={completedInfo.report}
          />
        )}
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const selectedOption = answers[currentQ.id] ?? null;
  const isFlagged = flagged.has(currentQ.id);
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = questions.length - answeredCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setConfirmExitOpen(true)}
        >
          <IconArrowLeft className="h-4 w-4" />
          Exit quiz
        </Button>
        <div className="flex items-center gap-2 rounded-[6px] border border-amber-700/20 bg-amber-50/90 px-3 py-1.5 text-[12.5px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
          <IconAlert className="h-3.5 w-3.5 shrink-0" />
          <span>Avoid reloading this tab until you submit your answers.</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_290px] items-start">
        <div className="dossier-surface p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[14px] font-semibold text-foreground">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <Badge variant="secondary" className="text-[12px] capitalize">
                {currentQ.question_type}
              </Badge>
            </div>
            {isFlagged && (
              <Badge
                variant="outline"
                className="border-amber-700/25 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 text-[12px]"
              >
                <IconFlag className="h-3.5 w-3.5" /> Flagged
              </Badge>
            )}
          </div>

          <h2 className="text-[19px] font-medium leading-[1.55] text-foreground max-w-[68ch]">
            {currentQ.question_text}
          </h2>

          <div className="space-y-2.5">
            {currentQ.options.map((opt, idx) => {
              const selected = selectedOption === opt;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => ({ ...prev, [currentQ.id]: opt }))
                  }
                  className={cn(
                    "w-full rounded-[8px] border p-4 text-left transition-colors flex items-start gap-3.5",
                    selected
                      ? "border-primary bg-primary/8 text-foreground"
                      : "border-border bg-muted/25 text-foreground/85 hover:border-foreground/30 hover:bg-muted/50",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] font-mono text-[13px] font-semibold",
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-muted-foreground",
                    )}
                  >
                    {OPTION_LABELS[idx] ?? idx + 1}
                  </span>
                  <span className="text-[15px] leading-snug">{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setFlagged((prev) => {
                    const next = new Set(prev);
                    if (next.has(currentQ.id)) next.delete(currentQ.id);
                    else next.add(currentQ.id);
                    return next;
                  })
                }
              >
                <IconFlag className="h-3.5 w-3.5" />
                {isFlagged ? "Unflag" : "Flag for review"}
              </Button>
              {selectedOption && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setAnswers((prev) => {
                      const next = { ...prev };
                      delete next[currentQ.id];
                      return next;
                    })
                  }
                >
                  Clear selection
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={currentIndex === 0 || submitting}
                onClick={() => goTo(currentIndex - 1)}
              >
                <IconArrowLeft className="h-4 w-4" /> Previous
              </Button>
              {currentIndex < questions.length - 1 ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={submitting}
                  onClick={() => goTo(currentIndex + 1)}
                >
                  Next <IconArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={submitting}
                  onClick={handleRequestSubmit}
                >
                  {submitting && (
                    <IconLoader className="h-4 w-4 animate-spin" />
                  )}
                  Submit assessment
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="dossier-surface p-5 space-y-5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-semibold text-foreground">
              Question map
            </span>
            <span className="font-mono text-muted-foreground tabular-nums">
              {answeredCount}/{questions.length} answered
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCur = idx === currentIndex;
              const isAns = Boolean(answers[q.id]);
              const isFl = flagged.has(q.id);
              const isVis = visited.has(idx);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  className={cn(
                    "h-9 rounded-[6px] border font-mono text-[13px] font-medium transition-colors",
                    isCur
                      ? "border-primary bg-primary text-primary-foreground"
                      : isFl
                        ? "border-amber-700/30 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                        : isAns
                          ? "border-emerald-700/25 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : isVis
                            ? "border-input bg-muted text-foreground"
                            : "border-border bg-card text-muted-foreground",
                  )}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            className="w-full"
            disabled={submitting}
            onClick={handleRequestSubmit}
          >
            {submitting ? (
              <>
                <IconLoader className="h-4 w-4 animate-spin" />
                Grading...
              </>
            ) : (
              "Submit assessment"
            )}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmExitOpen}
        onOpenChange={setConfirmExitOpen}
        title="Exit practice quiz?"
        description="Your unsaved selections will be lost if you leave before submitting."
        confirmLabel="Exit quiz"
        tone="destructive"
        onConfirm={() => router.push("/student/ai")}
      />

      <ConfirmDialog
        open={confirmSubmitOpen}
        onOpenChange={setConfirmSubmitOpen}
        title="Submit with unanswered questions?"
        description={`You have ${unansweredCount} unanswered question${unansweredCount > 1 ? "s" : ""}. Submit your assessment for grading anyway?`}
        confirmLabel="Submit anyway"
        loading={submitting}
        onConfirm={executeSubmit}
      />
    </div>
  );
}
