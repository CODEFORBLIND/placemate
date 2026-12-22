"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  BrainCircuit,
  Clock,
  FileText,
  Flag,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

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
    <div className="w-full max-w-3xl space-y-4 mt-8 text-left">
      <h3 className="text-lg font-semibold text-[#E6E9EF]">Detailed Assessment Report</h3>
      {report.map((item, idx) => (
        <Card key={item.id} className="bg-[#131720] border-[#232935]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#8B93A7]">Q{idx + 1}</span>
                <Badge
                  variant="outline"
                  className="text-[#22D3EE] border-[#22D3EE]/30 bg-[#22D3EE]/10 uppercase tracking-wider text-[10px]"
                >
                  {item.question_type}
                </Badge>
              </div>
              {item.is_correct ? (
                <span className="flex items-center gap-1 text-xs font-medium text-green-400">
                  <CheckCircle2 className="h-4 w-4" /> Correct
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs font-medium text-red-400">
                  <XCircle className="h-4 w-4" /> Incorrect
                </span>
              )}
            </div>

            <p className="text-sm font-medium text-[#E6E9EF] mb-4 leading-relaxed">
              {item.question_text}
            </p>

            <div className="space-y-2 mb-4 text-xs">
              <div
                className={`p-3 rounded-md border ${
                  item.is_correct
                    ? "border-green-500/40 bg-green-500/10 text-green-400"
                    : "border-red-500/40 bg-red-500/10 text-red-400"
                }`}
              >
                <span className="font-semibold">Your Answer: </span>
                {item.user_answer ?? "Not answered"}
              </div>

              {!item.is_correct && (
                <div className="p-3 rounded-md border border-green-500/40 bg-green-500/10 text-green-400">
                  <span className="font-semibold">Correct Answer: </span>
                  {item.correct_answer}
                </div>
              )}
            </div>

            <div className="p-3 rounded-md bg-[#232935]/50 border border-[#232935]">
              <p className="text-xs text-[#8B93A7] leading-relaxed">
                <strong className="text-[#E6E9EF]">Explanation: </strong>
                {item.explanation}
              </p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function PracticeAssessmentPage() {
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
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
  const [visitedIndices, setVisitedIndices] = useState<Set<number>>(() => new Set([0]));
  const [markedForReview, setMarkedForReview] = useState<Set<number>>(() => new Set());

  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(5);
  const [report, setReport] = useState<ReportItem[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const hasStartedRef = useRef(false);
  const isTestActive = !isLoading && !isFinished && !lockInfo && !error && questions.length > 0;

  // Warn the user before reloading or closing the tab mid-assessment
  useEffect(() => {
    if (!isTestActive) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "Reloading will erase your current answers and restart from Question 1.";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isTestActive]);

  useEffect(() => {
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;
    const generateAssessment = async () => {
      try {
        const res = await fetch("/api/agents/tutor", { method: "POST" });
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
          setError(data.error || "Failed to generate questions.");
        }
      } catch (err) {
        console.error("Failed to generate assessment", err);
        setError("A network error occurred.");
      } finally {
        setIsLoading(false);
      }
    };
    generateAssessment();
  }, []);

  const goToQuestion = (index: number) => {
    if (index < 0 || index >= questions.length || isSaving) return;
    setCurrentIndex(index);
    setVisitedIndices(prev => {
      const next = new Set(prev);
      next.add(index);
      return next;
    });
  };

  const handleSelectOption = (option: string) => {
    if (isSaving) return;
    const currentQ = questions[currentIndex];
    setAnswers(prev => ({ ...prev, [currentQ.id]: option }));
  };

  const handleClearSelection = () => {
    if (isSaving) return;
    const currentQ = questions[currentIndex];
    setAnswers(prev => {
      const next = { ...prev };
      delete next[currentQ.id];
      return next;
    });
  };

  const handleToggleReview = () => {
    if (isSaving) return;
    const currentQ = questions[currentIndex];
    setMarkedForReview(prev => {
      const next = new Set(prev);
      if (next.has(currentQ.id)) next.delete(currentQ.id);
      else next.add(currentQ.id);
      return next;
    });
  };

  const handleExit = () => {
    const confirmed = window.confirm(
      "Exiting now will lose your current progress and you will have to restart from Question 1. Continue?"
    );
    if (confirmed) router.push('/pc-dashboard');
  };

  const handleSubmitTest = async () => {
    if (isSaving || !assessmentId) return;

    const unansweredCount = questions.length - Object.keys(answers).length;
    if (unansweredCount > 0) {
      const proceed = window.confirm(
        `You still have ${unansweredCount} unanswered question${unansweredCount > 1 ? "s" : ""}. Submit the assessment anyway?`
      );
      if (!proceed) return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/agents/tutor", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessmentId, answers }),
      });
      const data = await res.json();

      if (res.ok && data.report) {
        setScore(data.score);
        setMaxScore(data.maxScore);
        setReport(data.report);
        setIsFinished(true);
      } else {
        setError(data.error || "Failed to grade assessment.");
      }
    } catch (err) {
      console.error("Failed to submit assessment", err);
      setError("A network error occurred while submitting.");
    } finally {
      setIsSaving(false);
    }
  };

  // UI STATE 1: Loading
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B0E14] flex flex-col items-center justify-center p-6">
        <Loader2 className="h-10 w-10 text-[#22D3EE] animate-spin mb-4" />
        <h2 className="text-xl font-semibold text-[#E6E9EF]">Tutor Agent</h2>
        <p className="text-[#8B93A7] mt-2">Analyzing your core skills and generating 5 custom scenarios...</p>
      </div>
    );
  }

  // UI STATE 1.25: 24-Hour Cooldown Locked
  if (lockInfo) {
    const unlockDate = new Date(lockInfo.nextAvailableAt);
    const msLeft = Math.max(0, unlockDate.getTime() - Date.now());
    const hoursLeft = Math.floor(msLeft / (1000 * 60 * 60));
    const minsLeft = Math.floor((msLeft % (1000 * 60 * 60)) / (1000 * 60));

    return (
      <div className="h-screen overflow-y-auto bg-[#0B0E14] flex flex-col items-center justify-start py-12 px-6 text-center">
        <div className="w-16 h-16 rounded-full bg-[#22D3EE]/10 flex items-center justify-center mb-5">
          <Clock className="h-8 w-8 text-[#22D3EE]" />
        </div>
        <h2 className="text-2xl font-semibold text-[#E6E9EF]">Daily Assessment Completed</h2>
        <p className="text-[#8B93A7] mt-2 max-w-md">
          Your last score was <strong className="text-[#E6E9EF]">{lockInfo.lastScore} / {lockInfo.maxScore}</strong>.
          To keep practice focused, assessments unlock once every 24 hours.
        </p>
        <p className="text-sm text-[#22D3EE] mt-3 mb-8">
          Next assessment available in {hoursLeft}h {minsLeft}m ({unlockDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            className="bg-[#232935] hover:bg-[#1B212C] text-[#E6E9EF]"
            onClick={() => router.push('/pc-dashboard')}
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Return to Dashboard
          </Button>

          {lockInfo.report.length > 0 && (
            <Button
              variant="outline"
              className="border-[#22D3EE]/40 text-[#22D3EE] hover:bg-[#22D3EE]/10"
              onClick={() => setShowLockedReport(prev => !prev)}
            >
              <FileText className="mr-2 h-4 w-4" />
              {showLockedReport ? 'Hide Detailed Report' : 'View Last Report'}
            </Button>
          )}
        </div>

        {showLockedReport && lockInfo.report.length > 0 && (
          <DetailedReportList report={lockInfo.report} />
        )}
      </div>
    );
  }

  // UI STATE 1.5: Error
  if (error || (!isLoading && !isFinished && questions.length === 0)) {
    return (
      <div className="h-screen overflow-y-auto bg-[#0B0E14] flex flex-col items-center justify-center p-6 text-center">
        <XCircle className="h-10 w-10 text-red-500 mb-4" />
        <h2 className="text-xl font-semibold text-[#E6E9EF]">Assessment Error</h2>
        <p className="text-[#8B93A7] mt-2 mb-6">{error || "Could not load questions."}</p>
        <Button
          className="bg-[#232935] hover:bg-[#1B212C] text-[#E6E9EF]"
          onClick={() => router.push('/pc-dashboard')}
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Return to Dashboard
        </Button>
      </div>
    );
  }

  // UI STATE 2: Finished + Detailed Report
  if (isFinished) {
    return (
      <div className="h-screen overflow-y-auto bg-[#0B0E14] flex flex-col items-center justify-start py-12 px-6 text-center animate-in fade-in duration-500">
        <div className="w-20 h-20 rounded-full bg-[#22D3EE]/10 flex items-center justify-center mb-5">
          <BrainCircuit className="h-10 w-10 text-[#22D3EE]" />
        </div>
        <h1 className="text-4xl font-bold text-[#E6E9EF] mb-2">{score} / {maxScore}</h1>
        <p className="text-lg text-[#8B93A7] mb-6">Assessment Complete</p>

        <Button
          className="bg-[#22D3EE] hover:bg-[#22D3EE]/90 text-[#0B0E14] font-semibold h-11 px-8"
          onClick={() => router.push('/pc-dashboard')}
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Return to Dashboard
        </Button>

        {report.length > 0 && <DetailedReportList report={report} />}
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const selectedOption = answers[currentQ.id] ?? null;
  const isCurrentMarked = markedForReview.has(currentQ.id);
  const answeredCount = Object.keys(answers).length;

  // UI STATE 3: Active Question + Side Question Palette
  return (
    <div className="h-screen overflow-y-auto bg-[#0B0E14] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto">
        {/* Top Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-[#232935]">
          <Button
            variant="ghost"
            className="text-[#8B93A7] hover:text-[#E6E9EF] hover:bg-[#1B212C]"
            onClick={handleExit}
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Exit
          </Button>

          <div className="flex items-center gap-2 text-xs text-amber-400/90 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-md">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Do not reload this page — unsaved progress will be lost.</span>
          </div>
        </div>

        {/* Main 2-Column Exam Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6 items-start">
          {/* Left Column: Active Question Card */}
          <Card className="bg-[#131720] border-[#232935] shadow-xl">
            <CardContent className="p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-[#E6E9EF]">
                    Question {currentIndex + 1} of {questions.length}
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[#22D3EE] border-[#22D3EE]/30 bg-[#22D3EE]/10 uppercase tracking-wider text-[10px]"
                  >
                    {currentQ.question_type}
                  </Badge>
                </div>

                {isCurrentMarked && (
                  <Badge
                    variant="outline"
                    className="text-purple-300 border-purple-500/40 bg-purple-500/15 text-[10px]"
                  >
                    <Flag className="h-3 w-3 mr-1" /> Marked for Review
                  </Badge>
                )}
              </div>

              <h2 className="text-lg font-medium text-[#E6E9EF] mb-6 leading-relaxed">
                {currentQ.question_text}
              </h2>

              <div className="space-y-2.5 mb-6">
                {currentQ.options.map((opt, idx) => {
                  const isSelected = selectedOption === opt;
                  const optionStyle = isSelected
                    ? "border-[#22D3EE] bg-[#22D3EE]/10 text-[#22D3EE]"
                    : "border-[#232935] bg-[#0B0E14]/50 text-[#8B93A7] hover:border-[#8B93A7]/50";

                  return (
                    <div
                      key={idx}
                      onClick={() => handleSelectOption(opt)}
                      className={`p-4 rounded-lg border transition-all cursor-pointer flex items-start gap-3 ${optionStyle}`}
                    >
                      <span
                        className={`text-xs font-bold w-6 h-6 rounded flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? "bg-[#22D3EE] text-[#0B0E14]"
                            : "bg-[#1B212C] text-[#8B93A7]"
                        }`}
                      >
                        {OPTION_LABELS[idx] ?? idx + 1}
                      </span>
                      <span className="text-sm font-medium leading-snug">{opt}</span>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#232935]">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleToggleReview}
                    className={
                      isCurrentMarked
                        ? "border-purple-500/50 bg-purple-500/15 text-purple-300 hover:bg-purple-500/25"
                        : "border-[#232935] bg-[#0B0E14] text-[#8B93A7] hover:text-[#E6E9EF] hover:bg-[#1B212C]"
                    }
                  >
                    <Flag className="mr-1.5 h-3.5 w-3.5" />
                    {isCurrentMarked ? "Unmark Review" : "Mark for Review"}
                  </Button>

                  {selectedOption && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClearSelection}
                      className="text-[#8B93A7] hover:text-[#E6E9EF] hover:bg-[#1B212C]"
                    >
                      Clear
                    </Button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentIndex === 0 || isSaving}
                    onClick={() => goToQuestion(currentIndex - 1)}
                    className="border-[#232935] bg-[#0B0E14] text-[#E6E9EF] hover:bg-[#1B212C]"
                  >
                    <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                  </Button>

                  {currentIndex < questions.length - 1 ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isSaving}
                      onClick={() => goToQuestion(currentIndex + 1)}
                      className="bg-[#22D3EE] hover:bg-[#22D3EE]/90 text-[#0B0E14] font-semibold"
                    >
                      Next <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isSaving}
                      onClick={handleSubmitTest}
                      className="bg-emerald-500 hover:bg-emerald-400 text-[#0B0E14] font-semibold"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Grading...
                        </>
                      ) : (
                        "Submit Test"
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right Column: Question Palette Sidebar */}
          <Card className="bg-[#131720] border-[#232935] shadow-xl lg:sticky lg:top-6">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-[#E6E9EF]">Question Palette</h3>
                <span className="text-xs text-[#8B93A7]">
                  {answeredCount}/{questions.length} Answered
                </span>
              </div>

              {/* Numbered Question Grid */}
              <div className="grid grid-cols-5 gap-2 mb-5">
                {questions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isAnswered = Boolean(answers[q.id]);
                  const isMarked = markedForReview.has(q.id);
                  const isVisited = visitedIndices.has(idx);

                  let tileStyle =
                    "bg-[#0B0E14] border-[#232935] text-[#8B93A7] hover:border-[#8B93A7]/60";

                  if (isCurrent) {
                    tileStyle =
                      "bg-[#22D3EE] border-[#22D3EE] text-[#0B0E14] font-bold ring-2 ring-[#22D3EE]/30";
                  } else if (isMarked) {
                    tileStyle =
                      "bg-purple-500/20 border-purple-500/60 text-purple-300 font-semibold";
                  } else if (isAnswered) {
                    tileStyle =
                      "bg-emerald-500/20 border-emerald-500/50 text-emerald-400 font-semibold";
                  } else if (isVisited) {
                    tileStyle =
                      "bg-orange-500/15 border-orange-500/40 text-orange-400 font-medium";
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      className={`h-10 rounded-md border text-sm transition-all cursor-pointer relative ${tileStyle}`}
                    >
                      {idx + 1}
                      {isMarked && isAnswered && !isCurrent && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Status Legend */}
              <div className="space-y-2 text-xs text-[#8B93A7] pb-5 mb-5 border-b border-[#232935]">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-sm bg-[#22D3EE]" />
                  <span>Current</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-sm bg-emerald-500/30 border border-emerald-500/60" />
                  <span>Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-sm bg-orange-500/20 border border-orange-500/50" />
                  <span>Not Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-sm bg-purple-500/25 border border-purple-500/60" />
                  <span>Marked for Review</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-sm bg-[#0B0E14] border border-[#232935]" />
                  <span>Not Visited</span>
                </div>
              </div>

              {/* Submit Test Button */}
              <Button
                type="button"
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-[#0B0E14] font-semibold h-10"
                disabled={isSaving}
                onClick={handleSubmitTest}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Grading Assessment...
                  </>
                ) : (
                  "Submit Test"
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}