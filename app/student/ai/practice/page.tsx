"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Flag,
  Loader2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Question = {
  id: number;
  question_type: string;
  question_text: string;
  options: string[];
};

type ReportItem = {
  id: number;
  question_type: string;
  question_text: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  user_answer: string | null;
  is_correct: boolean;
};

const OPTION_LABELS = ["A", "B", "C", "D"];

function DetailedReportList({ report }: { report: ReportItem[] }) {
  return (
    <div className="mt-8 w-full max-w-3xl space-y-4 text-left">
      <h2 className="text-lg font-semibold">Detailed assessment report</h2>
      {report.map((item, idx) => (
        <Card key={item.id} className="border-border bg-card shadow-none">
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">
                  Q{idx + 1}
                </span>
                <Badge
                  variant="outline"
                  className="border-primary/30 bg-primary/10 text-primary text-[11px] capitalize"
                >
                  {item.question_type}
                </Badge>
              </div>
              {item.is_correct ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" /> Correct
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-400">
                  <XCircle className="h-4 w-4" /> Incorrect
                </span>
              )}
            </div>

            <p className="text-sm font-medium leading-relaxed text-foreground">
              {item.question_text}
            </p>

            <div className="space-y-2 text-xs">
              <div
                className={cn(
                  "rounded-md border p-3",
                  item.is_correct
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-300",
                )}
              >
                <span className="font-semibold">Your answer: </span>
                {item.user_answer ?? "Not answered"}
              </div>
              {!item.is_correct && (
                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-300">
                  <span className="font-semibold">Correct answer: </span>
                  {item.correct_answer}
                </div>
              )}
            </div>

            <div className="rounded-md border border-border bg-background/60 p-3 text-xs leading-relaxed text-muted-foreground">
              <strong className="text-foreground">Explanation: </strong>
              {item.explanation}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function StudentPracticePage() {
  const router = useRouter();
  const startedRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [assessmentId, setAssessmentId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lockInfo, setLockInfo] = useState<{
    nextAvailableAt: string;
    lastScore: number;
    maxScore: number;
    report: ReportItem[];
  } | null>(null);
  const [showLockedReport, setShowLockedReport] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]));
  const [flagged, setFlagged] = useState<Set<number>>(() => new Set());

  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(5);
  const [report, setReport] = useState<ReportItem[]>([]);
  const [finished, setFinished] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isActive =
    !loading && !finished && !lockInfo && !error && questions.length > 0;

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

    (async () => {
      try {
        const res = await fetch("/api/agents/tutor", {
          method: "POST",
          credentials: "include",
        });
        const data = await res.json();

        if (data.locked) {
          setLockInfo({
            nextAvailableAt: data.nextAvailableAt,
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
    })();
  }, []);

  const goTo = (idx: number) => {
    if (idx < 0 || idx >= questions.length || submitting) return;
    setCurrentIndex(idx);
    setVisited((prev) => new Set(prev).add(idx));
  };

  const handleSubmit = async () => {
    if (submitting || !assessmentId) return;
    const unanswered = questions.length - Object.keys(answers).length;
    if (
      unanswered > 0 &&
      !window.confirm(
        `You have ${unanswered} unanswered question${unanswered > 1 ? "s" : ""}. Submit anyway?`,
      )
    ) {
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/agents/tutor", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ assessmentId, answers }),
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setScore(data.score);
        setMaxScore(data.maxScore);
        setReport(data.report);
        setFinished(true);
      } else {
        setError(data.error || "Could not grade assessment.");
      }
    } catch {
      setError("Network error while grading assessment.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
        <h2 className="text-lg font-semibold">Preparing practice assessment</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Tutor Agent is generating 5 tailored scenario questions from your
          resume...
        </p>
      </div>
    );
  }

  if (lockInfo) {
    const unlockDate = new Date(lockInfo.nextAvailableAt);
    const msLeft = Math.max(0, unlockDate.getTime() - Date.now());
    const h = Math.floor(msLeft / 3_600_000);
    const m = Math.floor((msLeft % 3_600_000) / 60_000);

    return (
      <div className="flex flex-col items-center py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary mb-4">
          <Clock className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-semibold">Daily assessment completed</h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Your last score was{" "}
          <strong className="font-mono text-foreground">
            {lockInfo.lastScore}/{lockInfo.maxScore}
          </strong>
          . Next practice session unlocks in {h}h {m}m.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => router.push("/student/ai")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to AI Studio
          </Button>
          {lockInfo.report.length > 0 && (
            <Button onClick={() => setShowLockedReport((v) => !v)}>
              <FileText className="mr-2 h-4 w-4" />
              {showLockedReport ? "Hide last report" : "View last report"}
            </Button>
          )}
        </div>

        {showLockedReport && <DetailedReportList report={lockInfo.report} />}
      </div>
    );
  }

  if (error || (!finished && questions.length === 0)) {
    return (
      <div className="flex flex-col items-center py-20 text-center">
        <XCircle className="h-9 w-9 text-destructive mb-3" />
        <h2 className="text-lg font-semibold">Assessment unavailable</h2>
        <p className="mt-1 text-sm text-muted-foreground mb-5">
          {error || "Could not load questions."}
        </p>
        <Button variant="outline" onClick={() => router.push("/student/ai")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Return to AI Studio
        </Button>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary mb-4">
          <BrainCircuit className="h-7 w-7" />
        </div>
        <div className="font-mono text-4xl font-semibold tabular-nums">
          {score} / {maxScore}
        </div>
        <p className="mt-1 text-sm text-muted-foreground mb-6">
          Assessment graded and saved to your profile.
        </p>
        <Button onClick={() => router.push("/student/ai")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Return to AI Career Studio
        </Button>
        {report.length > 0 && <DetailedReportList report={report} />}
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const selectedOption = answers[currentQ.id] ?? null;
  const isFlagged = flagged.has(currentQ.id);
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (window.confirm("Exit assessment? Unsaved answers will be lost.")) {
              router.push("/student/ai");
            }
          }}
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Exit
        </Button>
        <div className="flex items-center gap-2 rounded-md border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>Do not reload this page while taking the assessment.</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px] items-start">
        <Card className="border-border border-t-2 border-t-[#3b82f6] bg-card shadow-none">
          <CardContent className="p-7 space-y-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[15px] font-medium">
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <Badge
                  variant="outline"
                  className="border-primary/30 bg-primary/10 text-primary text-[12px] capitalize"
                >
                  {currentQ.question_type}
                </Badge>
              </div>
              {isFlagged && (
                <Badge
                  variant="outline"
                  className="border-violet-500/40 bg-violet-500/15 text-violet-300 text-[12px]"
                >
                  <Flag className="mr-1 h-3.5 w-3.5" /> Marked
                </Badge>
              )}
            </div>

            <h2 className="text-[19px] font-medium leading-relaxed text-foreground">
              {currentQ.question_text}
            </h2>

            <div className="space-y-3">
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
                      "w-full rounded-lg border p-4 text-left transition-colors flex items-start gap-3.5",
                      selected
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-background/50 text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded font-mono text-[13px] font-semibold",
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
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
                  <Flag className="mr-1.5 h-3.5 w-3.5" />
                  {isFlagged ? "Unmark" : "Mark for review"}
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
                    Clear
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
                  <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                </Button>
                {currentIndex < questions.length - 1 ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={submitting}
                    onClick={() => goTo(currentIndex + 1)}
                  >
                    Next <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    disabled={submitting}
                    onClick={handleSubmit}
                  >
                    {submitting && (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    )}
                    Submit assessment
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-none">
          <CardContent className="p-5 space-y-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                Question palette
              </span>
              <span className="font-mono text-muted-foreground">
                {answeredCount}/{questions.length}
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
                      "h-9 rounded-md border font-mono text-xs font-medium transition-colors",
                      isCur
                        ? "border-primary bg-primary text-primary-foreground"
                        : isFl
                          ? "border-violet-500/60 bg-violet-500/20 text-violet-200"
                          : isAns
                            ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                            : isVis
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                              : "border-border bg-background text-muted-foreground",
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
              onClick={handleSubmit}
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Grading...
                </>
              ) : (
                "Submit test"
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
