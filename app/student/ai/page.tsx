"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  GraduationCap,
  Loader2,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Upload,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress, Skeleton } from "@/components/ui/feedback";
import { ScoreValue, formatDate } from "@/components/status-badges";
import { apiData, apiRequest, ApiError } from "@/lib/client-api";
import type { AtsAnalysis } from "@/schemas/ats.schema";

type AtsJobView = {
  id: number;
  status: "queued" | "processing" | "done" | "failed";
  cached: boolean;
  createdAt: string;
  completedAt: string | null;
  waiting: "quota" | "retry" | null;
  error: { code: string; message: string } | null;
  result: AtsAnalysis | null;
};

type TutorHistory = {
  demoMode: boolean;
  nextAvailableAt: string | null;
  assessments: {
    id: number;
    title: string;
    score: number;
    maxScore: number;
    percent: number;
    summary: string | null;
    completedAt: string;
  }[];
};

export default function StudentAiStudioPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [atsJob, setAtsJob] = useState<AtsJobView | null>(null);
  const [lastCompleted, setLastCompleted] = useState<AtsJobView | null>(null);
  const [loadingAts, setLoadingAts] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [atsError, setAtsError] = useState<string | null>(null);

  const [history, setHistory] = useState<TutorHistory | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [improvisor, setImprovisor] = useState<{
    report: string | null;
    cached: boolean;
    generatedAt: string | null;
  } | null>(null);
  const [loadingImprovisor, setLoadingImprovisor] = useState(true);
  const [refreshingImprovisor, setRefreshingImprovisor] = useState(false);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const startPolling = useCallback(
    (jobId: number) => {
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const data = await apiData<{
            job: AtsJobView | null;
            lastCompleted: AtsJobView | null;
          }>(`/api/agents/ats?jobId=${jobId}`);
          setAtsJob(data.job);
          if (data.lastCompleted) setLastCompleted(data.lastCompleted);

          if (data.job?.status === "done") {
            stopPolling();
            setLastCompleted(data.job);
          } else if (data.job?.status === "failed") {
            stopPolling();
            setAtsError(
              data.job.error?.message || "Resume analysis failed. Please try again.",
            );
          }
        } catch {
          stopPolling();
        }
      }, 3000);
    },
    [stopPolling],
  );

  const loadInitial = useCallback(async () => {
    setLoadingAts(true);
    setLoadingHistory(true);
    setLoadingImprovisor(true);

    const [atsRes, histRes, impRes] = await Promise.allSettled([
      apiData<{ job: AtsJobView | null; lastCompleted: AtsJobView | null }>(
        "/api/agents/ats",
      ),
      apiData<TutorHistory>("/api/agents/tutor"),
      apiRequest<{
        report: string | null;
        cached: boolean;
        generatedAt: string | null;
      }>("/api/agents/improvisor"),
    ]);

    if (atsRes.status === "fulfilled") {
      setAtsJob(atsRes.value.job);
      setLastCompleted(
        atsRes.value.job?.status === "done"
          ? atsRes.value.job
          : atsRes.value.lastCompleted,
      );
      if (
        atsRes.value.job &&
        (atsRes.value.job.status === "queued" ||
          atsRes.value.job.status === "processing")
      ) {
        startPolling(atsRes.value.job.id);
      }
    }
    setLoadingAts(false);

    if (histRes.status === "fulfilled") {
      setHistory(histRes.value);
    }
    setLoadingHistory(false);

    if (impRes.status === "fulfilled") {
      setImprovisor(impRes.value);
    }
    setLoadingImprovisor(false);
  }, [startPolling]);

  useEffect(() => {
    loadInitial();
    return stopPolling;
  }, [loadInitial, stopPolling]);

  const submitAts = async (file?: File) => {
    setAtsError(null);
    setUploading(true);
    try {
      let res: { data: AtsJobView };
      if (file) {
        const form = new FormData();
        form.append("file", file);
        res = await apiRequest<{ data: AtsJobView }>("/api/agents/ats", {
          method: "POST",
          body: form,
        });
      } else {
        res = await apiRequest<{ data: AtsJobView }>("/api/agents/ats", {
          method: "POST",
          body: JSON.stringify({}),
        });
      }

      setAtsJob(res.data);
      if (res.data.status === "done") {
        setLastCompleted(res.data);
      } else if (
        res.data.status === "queued" ||
        res.data.status === "processing"
      ) {
        startPolling(res.data.id);
      }
    } catch (err) {
      setAtsError(
        err instanceof ApiError
          ? err.message
          : "Could not start resume analysis.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!file) return;
    if (file.type !== "application/pdf") {
      setAtsError("Please upload a PDF file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAtsError("Resume must be smaller than 5 MB.");
      return;
    }
    submitAts(file);
  };

  const handleRefreshImprovisor = async () => {
    setRefreshingImprovisor(true);
    try {
      const res = await apiRequest<{
        report: string | null;
        cached: boolean;
        generatedAt: string | null;
      }>("/api/agents/improvisor?refresh=true");
      setImprovisor(res);
    } finally {
      setRefreshingImprovisor(false);
    }
  };

  const isRunning =
    uploading ||
    atsJob?.status === "queued" ||
    atsJob?.status === "processing";

  const analysis =
    (atsJob?.status === "done" ? atsJob.result : lastCompleted?.result) ?? null;

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            AI Career Studio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Resume evaluation, targeted MCQ practice, and personalized coaching
            based on your profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            disabled={isRunning}
            onClick={() => submitAts()}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${isRunning ? "animate-spin" : ""}`}
            />
            Re-analyze stored PDF
          </Button>
          <Button
            size="sm"
            disabled={isRunning}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-1.5 h-4 w-4" />
            Upload new resume
          </Button>
        </div>
      </div>

      {atsError && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{atsError}</span>
        </div>
      )}

      {isRunning && (
        <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
          <span>
            ATS Agent is analyzing your PDF resume and refreshing your pgvector
            job-match embedding. This usually takes 10–20 seconds...
          </span>
        </div>
      )}

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT 7 COLS: ATS AGENT */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="border-border bg-card shadow-none">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <CardTitle className="text-base">ATS Resume Review</CardTitle>
                </div>
                {analysis && (
                  <Badge variant="secondary" className="text-xs">
                    {analysis.domain.label}
                  </Badge>
                )}
              </div>
              <CardDescription>
                {analysis
                  ? `Analyzed on ${formatDate(analysis.meta.generatedAt)} (${analysis.source.pageCount} page${analysis.source.pageCount === 1 ? "" : "s"})`
                  : "Upload your resume PDF to receive a structured ATS quality and role-fit report."}
              </CardDescription>
            </CardHeader>

            <CardContent>
              {loadingAts ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-36 w-full" />
                </div>
              ) : !analysis ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 px-4 text-center">
                  <FileText className="h-8 w-8 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium">No resume analyzed yet</p>
                  <p className="mt-1 text-xs text-muted-foreground max-w-sm">
                    Upload a PDF resume or re-analyze the resume attached to
                    your profile to unlock ATS scoring, skill-gap detection, and
                    vector job matching.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="mr-1.5 h-4 w-4" />
                      Upload PDF
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => submitAts()}
                    >
                      Analyze profile resume
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Headline Scores */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-border bg-background/60 p-4 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-muted-foreground">
                          Document quality (ATS)
                        </span>
                        <ScoreValue
                          value={analysis.documentQuality.score}
                          className="text-2xl"
                        />
                      </div>
                      <Progress value={analysis.documentQuality.score} />
                    </div>

                    <div className="rounded-lg border border-border bg-background/60 p-4 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-muted-foreground">
                          Role fit ({analysis.domain.label})
                        </span>
                        <ScoreValue
                          value={analysis.roleFit.score}
                          className="text-2xl"
                        />
                      </div>
                      <Progress value={analysis.roleFit.score} />
                    </div>
                  </div>

                  {/* Summary */}
                  <p className="text-sm leading-relaxed text-foreground">
                    {analysis.summary}
                  </p>

                  {/* Rubric Breakdown */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-muted-foreground">
                      Score breakdown
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {[
                        ...analysis.documentQuality.breakdown,
                        ...analysis.roleFit.breakdown,
                      ].map((comp) => {
                        const pct = Math.round((comp.score / comp.max) * 100);
                        return (
                          <div
                            key={comp.key}
                            className="rounded-md border border-border bg-background/40 px-3 py-2.5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-foreground font-medium">
                                {comp.label}
                              </span>
                              <span className="font-mono text-muted-foreground tabular-nums">
                                {comp.score}/{comp.max}
                              </span>
                            </div>
                            <Progress value={pct} className="h-1.5" />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pass/Fail Checks */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-muted-foreground">
                      ATS checks
                    </h3>
                    <div className="space-y-1.5">
                      {analysis.checks.map((check) => (
                        <div
                          key={check.id}
                          className="flex items-start gap-2.5 text-sm"
                        >
                          {check.passed ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                          )}
                          <div>
                            <span className="text-foreground">{check.label}</span>
                            {check.detail && (
                              <span className="block text-xs text-muted-foreground">
                                {check.detail}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Skills Coverage */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-muted-foreground">
                        Matched skills ({analysis.skills.matched.length})
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.skills.matched.slice(0, 12).map((s) => (
                          <Badge
                            key={s.name}
                            variant="outline"
                            className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs"
                          >
                            {s.name}
                          </Badge>
                        ))}
                        {analysis.skills.matched.length === 0 && (
                          <span className="text-xs text-muted-foreground">
                            None matched yet
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-muted-foreground">
                        Missing core skills
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.skills.missing
                          .filter((s) => s.tier === "core")
                          .slice(0, 8)
                          .map((s) => (
                            <Badge
                              key={s.name}
                              variant="outline"
                              className="border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs"
                            >
                              {s.name}
                            </Badge>
                          ))}
                        {analysis.skills.missing.filter((s) => s.tier === "core")
                          .length === 0 && (
                          <span className="text-xs text-emerald-300">
                            All core skills covered
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actionable Suggestions */}
                  {analysis.documentSuggestions.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-muted-foreground">
                        Priority improvements
                      </h3>
                      <ul className="space-y-2">
                        {analysis.documentSuggestions.slice(0, 5).map((s, idx) => (
                          <li
                            key={idx}
                            className="rounded-md border border-border bg-background/50 px-3 py-2 text-sm text-foreground"
                          >
                            {s.action}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT 5 COLS: TUTOR + IMPROVISOR + RESOURCES */}
        <div className="lg:col-span-5 space-y-6">
          {/* Tutor Practice Card */}
          <Card className="border-border bg-card shadow-none">
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-primary" />
                    <CardTitle className="text-base">
                      Tutor Practice Agent
                    </CardTitle>
                  </div>
                  <CardDescription className="mt-1">
                    5 tailored scenario questions testing your claimed resume
                    skills.
                  </CardDescription>
                </div>
                {history?.demoMode && (
                  <Badge
                    variant="outline"
                    className="border-primary/30 bg-primary/10 text-primary text-[11px]"
                  >
                    Demo mode
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <Button
                className="w-full"
                onClick={() => router.push("/student/ai/practice")}
              >
                <Sparkles className="mr-2 h-4 w-4" />
                Start practice assessment
              </Button>

              {loadingHistory ? (
                <Skeleton className="h-24 w-full" />
              ) : history && history.assessments.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-muted-foreground">
                    Recent attempts
                  </h3>
                  <div className="space-y-1.5">
                    {history.assessments.slice(0, 5).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-md border border-border bg-background/50 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-medium text-foreground">
                            {item.title}
                          </div>
                          <div className="text-muted-foreground">
                            {formatDate(item.completedAt)}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-mono font-semibold text-foreground">
                            {item.score}/{item.maxScore}
                          </span>
                          <span className="ml-2">
                            <ScoreValue value={item.percent} />
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Complete your first practice screening to establish an
                  assessment benchmark and unlock the Improvisor trajectory
                  report.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Improvisor Coach Card */}
          <Card className="border-border bg-card shadow-none">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <CardTitle className="text-base">Improvisor Coach</CardTitle>
                </div>
                {improvisor?.report && (
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={refreshingImprovisor}
                    onClick={handleRefreshImprovisor}
                  >
                    <RefreshCw
                      className={`mr-1 h-3 w-3 ${refreshingImprovisor ? "animate-spin" : ""}`}
                    />
                    Refresh
                  </Button>
                )}
              </div>
              <CardDescription>
                Synthesizes your resume baseline and assessment scores into your
                next technical focus.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingImprovisor ? (
                <Skeleton className="h-20 w-full" />
              ) : improvisor?.report ? (
                <div className="rounded-lg border border-primary/25 bg-primary/5 p-4 text-sm leading-relaxed text-foreground">
                  {improvisor.report}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
                  Take at least one Tutor practice assessment to generate your
                  personalized Improvisor trajectory report.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recommended Resources */}
          {analysis?.resources && analysis.resources.length > 0 && (
            <Card className="border-border bg-card shadow-none">
              <CardHeader>
                <CardTitle className="text-base">
                  Recommended learning resources
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {analysis.resources.map((res, idx) => {
                  const href =
                    res.url && res.url.startsWith("http")
                      ? res.url
                      : `https://www.youtube.com/results?search_query=${encodeURIComponent(res.title + " tutorial")}`;
                  return (
                    <a
                      key={idx}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-md border border-border bg-background/50 px-3.5 py-2.5 text-sm transition-colors hover:border-primary/40 hover:bg-muted/40"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="truncate font-medium text-foreground">
                          {res.title}
                        </span>
                        <Badge variant="secondary" className="text-[11px] shrink-0">
                          {res.type}
                        </Badge>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </a>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
