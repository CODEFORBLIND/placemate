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
import { NativeSelect } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress, Skeleton } from "@/components/ui/feedback";
import { ScoreValue, formatDate } from "@/components/status-badges";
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

  const [domainOverride, setDomainOverride] = useState("");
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

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            AI Career Studio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Resume review, targeted MCQ screenings, and personalized coaching.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-48">
            <NativeSelect
              aria-label="Target domain"
              value={domainOverride}
              onChange={(e) => setDomainOverride(e.target.value)}
              className="bg-card h-8 text-xs"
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
            size="sm"
            disabled={isRunning}
            onClick={() => submitAts()}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${isRunning ? "animate-spin" : ""}`}
            />
            Analyze stored PDF
          </Button>
          <Button
            size="sm"
            disabled={isRunning}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            Upload PDF
          </Button>
        </div>
      </div>

      {atsError && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
          <span>{atsError}</span>
        </div>
      )}

      {isRunning && (
        <div className="flex items-center gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-blue-400 shrink-0" />
          <span>
            ATS Agent is evaluating your PDF resume and updating your pgvector
            job-match embedding. Usually completes in 10–20 seconds.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT 7 COLS: ATS AGENT */}
        <div className="lg:col-span-7 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-blue-400" />
                  <CardTitle>ATS Resume Review</CardTitle>
                </div>
                {analysis && (
                  <Badge variant="secondary" className="text-xs">
                    {analysis.domain.label}
                  </Badge>
                )}
              </div>
              <CardDescription>
                {analysis
                  ? `Analyzed ${formatDate(analysis.meta.generatedAt)} · ${analysis.source.pageCount} page${analysis.source.pageCount === 1 ? "" : "s"}`
                  : "Upload a PDF or analyze your stored profile resume to generate a rubric report."}
              </CardDescription>
            </CardHeader>

            <CardContent>
              {loadingAts ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-40 w-full" />
                </div>
              ) : !analysis ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12 px-4 text-center">
                  <FileText className="h-8 w-8 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium">No resume analyzed yet</p>
                  <p className="mt-1 text-xs text-muted-foreground max-w-sm">
                    Run ATS analysis on your resume to unlock Document Quality,
                    Role Fit, skill coverage, and pgvector job matching.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="mr-1.5 h-3.5 w-3.5" />
                      Upload PDF
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => submitAts()}
                    >
                      Analyze stored PDF
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Unified Score Header */}
                  <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-background/60 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                    <div className="p-4 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-muted-foreground">
                          Document quality
                        </span>
                        <ScoreValue
                          value={analysis.documentQuality.score}
                          className="text-2xl"
                        />
                      </div>
                      <Progress value={analysis.documentQuality.score} />
                    </div>

                    <div className="p-4 space-y-2">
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

                  <p className="text-sm leading-relaxed text-foreground">
                    {analysis.summary}
                  </p>

                  {/* Clean Tabbed Deep-Dive */}
                  <Tabs defaultValue="overview" className="w-full">
                    <TabsList className="mb-4">
                      <TabsTrigger value="overview">Rubric &amp; Checks</TabsTrigger>
                      <TabsTrigger value="skills">
                        Skills ({analysis.skills.matched.length}/
                        {analysis.skills.matched.length +
                          analysis.skills.missing.length}
                        )
                      </TabsTrigger>
                      <TabsTrigger value="advice">Action Plan</TabsTrigger>
                    </TabsList>

                    <TabsContent value="overview" className="space-y-5">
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
                                <span className="font-medium text-foreground">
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

                      <div className="space-y-2">
                        <h3 className="text-xs font-medium text-muted-foreground">
                          ATS verification checks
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
                                <span className="text-foreground">
                                  {check.label}
                                </span>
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
                    </TabsContent>

                    <TabsContent value="skills" className="space-y-5">
                      <div className="space-y-2">
                        <h3 className="text-xs font-medium text-muted-foreground">
                          Matched skills ({analysis.skills.matched.length})
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {analysis.skills.matched.map((s) => (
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
                              No domain skills matched yet.
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xs font-medium text-muted-foreground">
                          Missing core skills
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {analysis.skills.missing
                            .filter((s) => s.tier === "core")
                            .map((s) => (
                              <Badge
                                key={s.name}
                                variant="outline"
                                className="border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs"
                              >
                                {s.name}
                              </Badge>
                            ))}
                          {analysis.skills.missing.filter(
                            (s) => s.tier === "core",
                          ).length === 0 && (
                            <span className="text-xs text-emerald-300">
                              All core skills for {analysis.domain.label} are
                              covered.
                            </span>
                          )}
                        </div>
                      </div>

                      {analysis.skillSuggestions.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-xs font-medium text-muted-foreground">
                            How to close skill gaps
                          </h3>
                          <div className="divide-y divide-border rounded-lg border border-border bg-background/40">
                            {analysis.skillSuggestions
                              .slice(0, 5)
                              .map((item) => (
                                <div key={item.skill} className="p-3 space-y-1">
                                  <div className="text-xs font-semibold text-foreground">
                                    {item.skill}
                                  </div>
                                  <p className="text-xs text-muted-foreground leading-relaxed">
                                    {item.learnIfNot}
                                  </p>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="advice" className="space-y-5">
                      {analysis.strengths.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-xs font-medium text-muted-foreground">
                            Verified strengths
                          </h3>
                          <div className="space-y-2">
                            {analysis.strengths.slice(0, 4).map((s, idx) => (
                              <div
                                key={idx}
                                className="rounded-md border border-border bg-background/40 p-3 space-y-0.5"
                              >
                                <div className="text-xs font-semibold text-emerald-300">
                                  {s.title}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  {s.evidence}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {analysis.documentSuggestions.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-xs font-medium text-muted-foreground">
                            Resume improvements
                          </h3>
                          <ul className="space-y-2">
                            {analysis.documentSuggestions
                              .slice(0, 5)
                              .map((s, idx) => (
                                <li
                                  key={idx}
                                  className="rounded-md border border-border bg-background/40 px-3 py-2.5 text-sm text-foreground"
                                >
                                  {s.action}
                                </li>
                              ))}
                          </ul>
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT 5 COLS: TUTOR + IMPROVISOR + RESOURCES */}
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-blue-400" />
                    <CardTitle>Tutor Practice Agent</CardTitle>
                  </div>
                  <CardDescription className="mt-1">
                    5 scenario MCQs built from your strongest resume skills.
                  </CardDescription>
                </div>
                {history?.demoMode && (
                  <Badge
                    variant="outline"
                    className="border-blue-500/30 bg-blue-500/10 text-blue-300 text-[11px]"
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
                <Skeleton className="h-20 w-full" />
              ) : history && history.assessments.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-muted-foreground">
                    Recent attempts
                  </h3>
                  <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background/40">
                    {history.assessments.slice(0, 5).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between px-3 py-2.5 text-xs"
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
                  Complete one practice screening to benchmark your technical
                  depth and unlock the Improvisor trajectory report.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-blue-400" />
                  <CardTitle>Improvisor Coach</CardTitle>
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
                Combines resume baseline and test history into your next focus.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingImprovisor ? (
                <Skeleton className="h-20 w-full" />
              ) : improvisor?.report ? (
                <div className="rounded-lg border border-blue-500/25 bg-blue-500/5 p-4 text-sm leading-relaxed text-foreground">
                  {improvisor.report}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
                  Complete at least one Tutor practice assessment to generate
                  your coaching trajectory report.
                </div>
              )}
            </CardContent>
          </Card>

          {analysis?.resources && analysis.resources.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Recommended resources</CardTitle>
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
                      className="flex items-center justify-between rounded-md border border-border bg-background/40 px-3.5 py-2.5 text-sm transition-colors hover:border-blue-500/40 hover:bg-muted/40"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="truncate font-medium text-foreground">
                          {res.title}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[11px] shrink-0"
                        >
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
