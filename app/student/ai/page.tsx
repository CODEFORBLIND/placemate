"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconAlert,
  IconArrowRight,
  IconArrowUpRight,
  IconCancelCircle,
  IconCheckCircle,
  IconClock,
  IconFile,
  IconLoader,
  IconRefresh,
  IconUpload,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress, Skeleton } from "@/components/ui/feedback";
import { RubricBarList } from "@/components/data-viz";
import { ScoreValue, formatDate } from "@/components/status-badges";
import {
  AssessmentCooldownBanner,
  useAssessmentCountdown,
} from "@/components/assessment-countdown";
import { AssessmentReportDialog } from "@/components/assessment-report";
import { apiData, apiRequest, ApiError } from "@/lib/client-api";
import type { AtsAnalysis } from "@/schemas/ats.schema";

const DOMAIN_OPTIONS = [
  { id: "", label: "Auto-detect domain" },
  { id: "full-stack", label: "Full Stack Development" },
  { id: "frontend", label: "Frontend Development" },
  { id: "backend", label: "Backend Development" },
  { id: "data-science", label: "Data Science & Analytics" },
  { id: "ml-ai", label: "Machine Learning & AI" },
  { id: "data-engineering", label: "Data Engineering" },
  { id: "devops-cloud", label: "DevOps & Cloud" },
  { id: "mobile", label: "Mobile App Development" },
  { id: "cybersecurity", label: "Cybersecurity" },
  { id: "qa-automation", label: "QA & Test Automation" },
];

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
  serverNow: string;
  hasInProgress: boolean;
  latestAssessmentId: number | null;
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

  const [studioTab, setStudioTab] = useState<"resume" | "practice" | "coach">(
    "resume",
  );
  const [domainOverride, setDomainOverride] = useState("");
  const [atsJob, setAtsJob] = useState<AtsJobView | null>(null);
  const [lastCompleted, setLastCompleted] = useState<AtsJobView | null>(null);
  const [loadingAts, setLoadingAts] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [atsError, setAtsError] = useState<string | null>(null);

  const [history, setHistory] = useState<TutorHistory | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [reportTarget, setReportTarget] = useState<number | "latest" | null>(
    null,
  );
  const [reportDialogOpen, setReportDialogOpen] = useState(false);

  const [improvisor, setImprovisor] = useState<{
    report: string | null;
    cached: boolean;
    generatedAt: string | null;
  } | null>(null);
  const [loadingImprovisor, setLoadingImprovisor] = useState(true);
  const [refreshingImprovisor, setRefreshingImprovisor] = useState(false);

  const refreshHistory = useCallback(async () => {
    try {
      const fresh = await apiData<TutorHistory>("/api/agents/tutor", {
        cache: "no-store",
      });
      setHistory(fresh);
    } catch {
      // keep existing state
    }
  }, []);

  const countdown = useAssessmentCountdown(
    history?.nextAvailableAt,
    history?.serverNow,
    refreshHistory,
  );

  const openAssessmentReport = (target: number | "latest") => {
    setReportTarget(target);
    setReportDialogOpen(true);
  };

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
              data.job.error?.message ||
                "Resume analysis failed. Please try again.",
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
        { cache: "no-store" },
      ),
      apiData<TutorHistory>("/api/agents/tutor", { cache: "no-store" }),
      apiRequest<{
        report: string | null;
        cached: boolean;
        generatedAt: string | null;
      }>("/api/agents/improvisor", { cache: "no-store" }),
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
    setStudioTab("resume");
    try {
      let res: { data: AtsJobView };
      if (file) {
        const form = new FormData();
        form.append("file", file);
        if (domainOverride) form.append("domain", domainOverride);
        res = await apiRequest<{ data: AtsJobView }>("/api/agents/ats", {
          method: "POST",
          body: form,
        });
      } else {
        res = await apiRequest<{ data: AtsJobView }>("/api/agents/ats", {
          method: "POST",
          body: JSON.stringify(
            domainOverride ? { domain: domainOverride } : {},
          ),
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
      setAtsError("Upload a PDF file.");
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

  const latestQuiz = history?.assessments?.[0] ?? null;

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Page Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
            Career prep studio
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Diagnostic resume review, daily tailored technical screening, and
            personalized improvement guidance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-52">
            <NativeSelect
              aria-label="Target domain"
              value={domainOverride}
              onChange={(e) => setDomainOverride(e.target.value)}
            >
              {DOMAIN_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Button
            variant="outline"
            disabled={isRunning}
            onClick={() => submitAts()}
          >
            <IconRefresh
              className={`h-4 w-4 ${isRunning ? "animate-spin" : ""}`}
            />
            Analyze stored PDF
          </Button>
          <Button
            disabled={isRunning}
            onClick={() => fileInputRef.current?.click()}
          >
            <IconUpload className="h-4 w-4" />
            Upload new PDF
          </Button>
        </div>
      </div>

      {/* Readiness Summary Strip */}
      <div className="dossier-surface grid grid-cols-1 divide-y divide-border overflow-hidden sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <button
          type="button"
          onClick={() => setStudioTab("resume")}
          className="px-5 py-4 text-left transition-colors hover:bg-muted/45"
        >
          <div className="text-[12px] text-muted-foreground">
            Resume quality · Role fit
          </div>
          <div className="mt-1.5 flex items-baseline gap-3">
            <span className="font-mono text-[24px] font-semibold leading-none tabular-nums">
              {loadingAts
                ? "—"
                : analysis
                  ? `${analysis.documentQuality.score}/100`
                  : "Not run"}
            </span>
            {analysis && (
              <span className="font-mono text-[13.5px] font-semibold text-primary tabular-nums">
                {analysis.roleFit.score}% role fit
              </span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStudioTab("practice")}
          className="px-5 py-4 text-left transition-colors hover:bg-muted/45"
        >
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span>Daily practice</span>
            {!loadingHistory &&
              (countdown.isLocked ? (
                <span className="font-mono text-[11.5px] text-amber-700 dark:text-amber-400">
                  Unlocks {countdown.formatted}
                </span>
              ) : (
                <span className="font-medium text-primary">Ready now</span>
              ))}
          </div>
          <div className="mt-1.5 flex items-baseline gap-3">
            <span className="font-mono text-[24px] font-semibold leading-none tabular-nums">
              {loadingHistory
                ? "—"
                : latestQuiz
                  ? `${latestQuiz.score}/${latestQuiz.maxScore}`
                  : "0 attempts"}
            </span>
            {latestQuiz && (
              <span className="text-[13px] text-muted-foreground">
                Latest ({latestQuiz.percent}%)
              </span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStudioTab("coach")}
          className="px-5 py-4 text-left transition-colors hover:bg-muted/45"
        >
          <div className="text-[12px] text-muted-foreground">
            Coaching brief
          </div>
          <div className="mt-1.5 text-[15px] font-semibold text-foreground leading-snug">
            {loadingImprovisor
              ? "Loading..."
              : improvisor?.report
                ? "Personalized plan ready"
                : "Complete 1 quiz to unlock"}
          </div>
        </button>
      </div>

      {atsError && (
        <div className="flex items-center gap-2 rounded-[7px] border border-destructive/30 bg-destructive/8 px-4 py-3 text-[13.5px] text-destructive">
          <IconAlert className="h-4 w-4 shrink-0" />
          <span>{atsError}</span>
        </div>
      )}

      {isRunning && (
        <div className="dossier-surface flex items-center gap-3 px-4 py-3.5 text-[14px]">
          <IconLoader className="h-4 w-4 animate-spin text-primary shrink-0" />
          <span>
            Reviewing your resume PDF and updating your campus drive match
            scores...
          </span>
        </div>
      )}

      {/* Focused 3-View Studio Tabs */}
      <Tabs
        value={studioTab}
        onValueChange={(v) => setStudioTab(v as "resume" | "practice" | "coach")}
      >
        <TabsList>
          <TabsTrigger value="resume">Resume diagnostic</TabsTrigger>
          <TabsTrigger value="practice">
            Daily practice
            {history && history.assessments.length > 0 && (
              <span className="font-mono text-[11.5px] text-muted-foreground">
                ({history.assessments.length})
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="coach">Coaching &amp; study resources</TabsTrigger>
        </TabsList>

        {/* TAB 1: RESUME DIAGNOSTIC */}
        <TabsContent value="resume">
          <div className="dossier-surface p-6 sm:p-7">
            {loadingAts ? (
              <div className="space-y-4">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-56 w-full" />
              </div>
            ) : !analysis ? (
              <div className="rounded-[7px] border border-dashed border-border py-14 px-5 text-center space-y-3">
                <p className="text-[16px] font-semibold">
                  No resume reviewed yet
                </p>
                <p className="text-[13.5px] text-muted-foreground max-w-md mx-auto">
                  Analyze the resume PDF stored on your profile or upload a new
                  draft to score document structure, skill coverage, and drive
                  match fit.
                </p>
                <div className="flex justify-center gap-2.5 pt-1">
                  <Button onClick={() => fileInputRef.current?.click()}>
                    <IconUpload className="h-4 w-4" />
                    Upload PDF
                  </Button>
                  <Button variant="outline" onClick={() => submitAts()}>
                    Analyze stored PDF
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-5">
                  <div>
                    <h2 className="text-[20px] font-semibold tracking-tight">
                      ATS diagnostic — {analysis.domain.label}
                    </h2>
                    <p className="mt-1 text-[13px] text-muted-foreground">
                      Reviewed {formatDate(analysis.meta.generatedAt)} ·{" "}
                      {analysis.source.pageCount} page
                      {analysis.source.pageCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <Badge variant="secondary">{analysis.domain.label}</Badge>
                </div>

                {/* Score Pair */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-[7px] border border-border bg-muted/35 p-5 space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[13px] text-muted-foreground">
                        Document quality
                      </span>
                      <span className="font-mono text-[30px] font-semibold leading-none tabular-nums">
                        {analysis.documentQuality.score}
                        <span className="text-[14px] font-normal text-muted-foreground">
                          /100
                        </span>
                      </span>
                    </div>
                    <Progress value={analysis.documentQuality.score} />
                  </div>

                  <div className="rounded-[7px] border border-border bg-muted/35 p-5 space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[13px] text-muted-foreground">
                        Target role fit
                      </span>
                      <span className="font-mono text-[30px] font-semibold leading-none tabular-nums text-primary">
                        {analysis.roleFit.score}
                        <span className="text-[14px] font-normal text-muted-foreground">
                          %
                        </span>
                      </span>
                    </div>
                    <Progress value={analysis.roleFit.score} />
                  </div>
                </div>

                <p className="max-w-[70ch] text-[14.5px] leading-[1.65] text-foreground/90">
                  {analysis.summary}
                </p>

                <Tabs defaultValue="breakdown" className="w-full">
                  <TabsList variant="segmented">
                    <TabsTrigger value="breakdown">Score rubric</TabsTrigger>
                    <TabsTrigger value="skills">
                      Skills ({analysis.skills.matched.length}/
                      {analysis.skills.matched.length +
                        analysis.skills.missing.length}
                      )
                    </TabsTrigger>
                    <TabsTrigger value="plan">Priority fixes</TabsTrigger>
                  </TabsList>

                  <TabsContent value="breakdown" className="grid grid-cols-1 gap-8 lg:grid-cols-12 pt-2">
                    <div className="lg:col-span-7">
                      <RubricBarList
                        items={[
                          ...analysis.documentQuality.breakdown,
                          ...analysis.roleFit.breakdown,
                        ]}
                      />
                    </div>

                    <div className="lg:col-span-5 space-y-3">
                      <div className="text-[13px] font-semibold text-foreground">
                        Structural checks
                      </div>
                      <div className="space-y-2.5">
                        {analysis.checks.map((check) => (
                          <div
                            key={check.id}
                            className="flex items-start gap-2.5 text-[13px]"
                          >
                            {check.passed ? (
                              <IconCheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            ) : (
                              <IconCancelCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            )}
                            <div>
                              <span className="font-medium text-foreground">
                                {check.label}
                              </span>
                              {check.detail && (
                                <span className="block text-[12px] text-muted-foreground mt-0.5">
                                  {check.detail}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="skills" className="space-y-6 pt-2">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <div>
                        <div className="text-[13px] font-semibold text-foreground mb-2.5">
                          Matched skills ({analysis.skills.matched.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {analysis.skills.matched.map((s) => (
                            <Badge key={s.name} variant="secondary">
                              {s.name}
                            </Badge>
                          ))}
                          {analysis.skills.matched.length === 0 && (
                            <span className="text-[13px] text-muted-foreground">
                              No domain skills matched yet.
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="text-[13px] font-semibold text-foreground mb-2.5">
                          Missing core skills
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {analysis.skills.missing
                            .filter((s) => s.tier === "core")
                            .map((s) => (
                              <Badge
                                key={s.name}
                                variant="outline"
                                className="border-amber-700/25 bg-amber-50/90 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                              >
                                {s.name}
                              </Badge>
                            ))}
                          {analysis.skills.missing.filter(
                            (s) => s.tier === "core",
                          ).length === 0 && (
                            <span className="text-[13px] text-primary font-medium">
                              All core domain skills covered.
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {analysis.skillSuggestions.length > 0 && (
                      <div className="divide-y divide-border border-y border-border">
                        {analysis.skillSuggestions.slice(0, 6).map((item) => (
                          <div key={item.skill} className="py-3 space-y-1">
                            <div className="text-[13.5px] font-semibold text-foreground">
                              {item.skill}
                            </div>
                            <p className="text-[13px] text-muted-foreground leading-[1.55] max-w-[68ch]">
                              {item.learnIfNot}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="plan" className="grid grid-cols-1 gap-8 lg:grid-cols-2 pt-2">
                    {analysis.strengths.length > 0 && (
                      <div className="space-y-3">
                        <div className="text-[13px] font-semibold text-foreground">
                          Verified strengths
                        </div>
                        <div className="divide-y divide-border border-y border-border">
                          {analysis.strengths.slice(0, 5).map((s, idx) => (
                            <div key={idx} className="py-3 space-y-1">
                              <div className="text-[13.5px] font-medium text-foreground">
                                {s.title}
                              </div>
                              <p className="text-[12.5px] text-muted-foreground leading-relaxed">
                                {s.evidence}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {analysis.documentSuggestions.length > 0 && (
                      <div className="space-y-3">
                        <div className="text-[13px] font-semibold text-foreground">
                          Priority revisions
                        </div>
                        <ol className="list-decimal pl-5 space-y-2.5 text-[13.5px] text-foreground/90">
                          {analysis.documentSuggestions
                            .slice(0, 6)
                            .map((s, idx) => (
                              <li key={idx} className="leading-[1.6]">
                                {s.action}
                              </li>
                            ))}
                        </ol>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            )}
          </div>
        </TabsContent>

        {/* TAB 2: DAILY PRACTICE QUIZ */}
        <TabsContent value="practice">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5 dossier-surface p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="text-[19px] font-semibold tracking-tight">
                  Daily technical screening
                </h2>
                <p className="text-[13.5px] text-muted-foreground">
                  Five resume-tailored multiple choice questions. One attempt
                  every 24 hours to build steady placement momentum.
                </p>
              </div>

              {loadingHistory ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (
                <>
                  {countdown.isLocked && (
                    <AssessmentCooldownBanner countdown={countdown} compact />
                  )}

                  <div className="space-y-2.5">
                    {countdown.isLocked ? (
                      <Button className="w-full" size="lg" disabled>
                        <IconClock className="h-4 w-4" />
                        Next assessment in {countdown.formatted}
                      </Button>
                    ) : (
                      <Button
                        className="w-full"
                        size="lg"
                        onClick={() => router.push("/student/ai/practice")}
                      >
                        {history?.hasInProgress
                          ? "Resume practice assessment"
                          : "Start practice assessment"}
                        <IconArrowRight className="h-4 w-4" />
                      </Button>
                    )}

                    {history && history.assessments.length > 0 && (
                      <Button
                        variant={countdown.isLocked ? "default" : "outline"}
                        className="w-full"
                        onClick={() =>
                          openAssessmentReport(
                            history.latestAssessmentId ?? "latest",
                          )
                        }
                      >
                        <IconFile className="h-4 w-4" />
                        Inspect last assessment report
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="lg:col-span-7 dossier-surface overflow-hidden">
              <div className="border-b border-border px-6 py-4 flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">Recent attempts</h3>
                <span className="text-[12.5px] text-muted-foreground">
                  Select an attempt for question-by-question explanations
                </span>
              </div>

              {loadingHistory ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : history && history.assessments.length > 0 ? (
                <div className="divide-y divide-border">
                  {history.assessments.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openAssessmentReport(item.id)}
                      className="group flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-muted/45"
                    >
                      <div className="min-w-0">
                        <div className="text-[14.5px] font-medium text-foreground">
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                          Completed {formatDate(item.completedAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 tabular-nums">
                        <span className="font-mono text-[14px] font-medium text-foreground">
                          {item.score}/{item.maxScore}
                        </span>
                        <ScoreValue value={item.percent} />
                        <IconArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="px-6 py-14 text-center text-[13.5px] text-muted-foreground">
                  No completed assessments yet. Take your first daily quiz to
                  unlock performance history and personal coaching.
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* TAB 3: COACHING & RESOURCES */}
        <TabsContent value="coach">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 dossier-surface p-6 sm:p-7 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="text-[19px] font-semibold tracking-tight">
                    Personal coaching brief
                  </h2>
                  <p className="mt-0.5 text-[13.5px] text-muted-foreground">
                    Synthesized from your ATS diagnostic and recent practice
                    quiz performance.
                  </p>
                </div>
                {improvisor?.report && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={refreshingImprovisor}
                    onClick={handleRefreshImprovisor}
                  >
                    <IconRefresh
                      className={`h-4 w-4 ${refreshingImprovisor ? "animate-spin" : ""}`}
                    />
                    Refresh brief
                  </Button>
                )}
              </div>

              {loadingImprovisor ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-11/12" />
                  <Skeleton className="h-5 w-4/5" />
                </div>
              ) : improvisor?.report ? (
                <p className="max-w-[68ch] text-[14.5px] leading-[1.7] text-foreground/90 whitespace-pre-line">
                  {improvisor.report}
                </p>
              ) : (
                <div className="py-6 space-y-3">
                  <p className="text-[14px] text-muted-foreground">
                    Complete at least one daily practice assessment to generate
                    your personalized coaching roadmap.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => setStudioTab("practice")}
                  >
                    Go to daily practice
                  </Button>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 dossier-surface overflow-hidden">
              <div className="border-b border-border px-6 py-4">
                <h3 className="text-[15px] font-semibold">
                  Recommended study resources
                </h3>
              </div>
              {analysis?.resources && analysis.resources.length > 0 ? (
                <div className="divide-y divide-border">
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
                        className="flex items-center justify-between gap-3 px-6 py-3.5 text-[13.5px] transition-colors hover:bg-muted/45"
                      >
                        <span className="truncate font-medium text-foreground">
                          {res.title}
                        </span>
                        <span className="inline-flex items-center gap-1.5 shrink-0 text-[12px] text-primary font-medium">
                          {res.type}
                          <IconArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </a>
                    );
                  })}
                </div>
              ) : (
                <div className="px-6 py-10 text-[13.5px] text-muted-foreground">
                  Run a resume diagnostic first to receive targeted study
                  resources for your missing skills.
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <AssessmentReportDialog
        open={reportDialogOpen}
        onOpenChange={setReportDialogOpen}
        target={reportTarget}
      />
    </div>
  );
}
