"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Upload,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress, Skeleton } from "@/components/ui/feedback";
import { RubricBarList } from "@/components/data-viz";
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
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight leading-tight">
            AI Career Studio
          </h1>
          <p className="mt-1.5 text-[15px] text-muted-foreground">
            Resume rubric evaluation, technical MCQ screening, and trajectory
            coaching.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-56">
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
            size="default"
            disabled={isRunning}
            onClick={() => submitAts()}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${isRunning ? "animate-spin" : ""}`}
            />
            Analyze stored PDF
          </Button>
          <Button
            size="default"
            disabled={isRunning}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-1.5 h-4 w-4" />
            Upload PDF
          </Button>
        </div>
      </div>

      {atsError && (
        <div className="flex items-center gap-2 rounded-md border border-[#442029] bg-[#241216] px-3.5 py-2.5 text-[13px] text-[#f2788e]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{atsError}</span>
        </div>
      )}

      {isRunning && (
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-4 py-3 text-[13px] text-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-[#3b82f6] shrink-0" />
          <span>
            Analyzing resume PDF and updating pgvector job-match embedding...
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* LEFT 7 COLS: ATS REPORT */}
        <div className="lg:col-span-7 rounded-lg border border-border border-t-2 border-t-[#3b82f6] bg-card">
          <div className="flex items-center justify-between border-b border-border px-6 py-5">
            <div>
              <h2 className="text-[18px] font-semibold">ATS Resume Audit</h2>
              <p className="text-[13px] text-muted-foreground mt-0.5">
                {analysis
                  ? `${analysis.domain.label} · Analyzed ${formatDate(analysis.meta.generatedAt)} · ${analysis.source.pageCount} page${analysis.source.pageCount === 1 ? "" : "s"}`
                  : "Upload a PDF or run analysis on your profile resume."}
              </p>
            </div>
            {analysis && (
              <Badge variant="secondary">{analysis.domain.label}</Badge>
            )}
          </div>

          <div className="p-6">
            {loadingAts ? (
              <div className="space-y-4">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-44 w-full" />
              </div>
            ) : !analysis ? (
              <div className="rounded-md border border-dashed border-border py-12 px-4 text-center">
                <p className="text-[14px] font-medium">No resume analyzed yet</p>
                <p className="mt-1 text-[12px] text-muted-foreground max-w-sm mx-auto">
                  Analyze your resume PDF to compute Document Quality, Role Fit,
                  missing core skills, and pgvector drive match scores.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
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
                {/* 2-Column Headline Score Strip */}
                <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-md border border-border bg-[#0d0d11] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[13px] text-muted-foreground">
                        Document quality
                      </span>
                      <span className="text-[32px] font-semibold tabular-nums leading-none">
                        {analysis.documentQuality.score}
                        <span className="text-[15px] font-normal text-muted-foreground">
                          /100
                        </span>
                      </span>
                    </div>
                    <Progress value={analysis.documentQuality.score} />
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[13px] text-muted-foreground">
                        Role fit
                      </span>
                      <span className="text-[32px] font-semibold tabular-nums leading-none">
                        {analysis.roleFit.score}
                        <span className="text-[15px] font-normal text-muted-foreground">
                          %
                        </span>
                      </span>
                    </div>
                    <Progress
                      value={analysis.roleFit.score}
                      barClassName="bg-[#3fc07a]"
                    />
                  </div>
                </div>

                <p className="text-[15px] leading-[1.6] text-[#d8d8e2]">
                  {analysis.summary}
                </p>

                <Tabs defaultValue="breakdown" className="w-full">
                  <TabsList>
                    <TabsTrigger value="breakdown">Rubric &amp; Checks</TabsTrigger>
                    <TabsTrigger value="skills">
                      Skills ({analysis.skills.matched.length}/
                      {analysis.skills.matched.length +
                        analysis.skills.missing.length}
                      )
                    </TabsTrigger>
                    <TabsTrigger value="plan">Action plan</TabsTrigger>
                  </TabsList>

                  <TabsContent value="breakdown" className="space-y-5">
                    <RubricBarList
                      items={[
                        ...analysis.documentQuality.breakdown,
                        ...analysis.roleFit.breakdown,
                      ]}
                    />

                    <div className="space-y-2">
                      <div className="text-[12px] font-medium text-muted-foreground">
                        Document checks
                      </div>
                      <div className="space-y-1.5">
                        {analysis.checks.map((check) => (
                          <div
                            key={check.id}
                            className="flex items-start gap-2 text-[13px]"
                          >
                            {check.passed ? (
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#45c47c]" />
                            ) : (
                              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e5a835]" />
                            )}
                            <div>
                              <span className="text-foreground">
                                {check.label}
                              </span>
                              {check.detail && (
                                <span className="block text-[12px] text-muted-foreground">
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
                    <div>
                      <div className="text-[12px] font-medium text-muted-foreground mb-2">
                        Matched skills ({analysis.skills.matched.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.skills.matched.map((s) => (
                          <Badge key={s.name} variant="secondary">
                            {s.name}
                          </Badge>
                        ))}
                        {analysis.skills.matched.length === 0 && (
                          <span className="text-[12px] text-muted-foreground">
                            No domain skills matched.
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-[12px] font-medium text-muted-foreground mb-2">
                        Missing core skills
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.skills.missing
                          .filter((s) => s.tier === "core")
                          .map((s) => (
                            <Badge
                              key={s.name}
                              variant="outline"
                              className="border-[#3a2d15] bg-[#211a0d] text-[#e5a835]"
                            >
                              {s.name}
                            </Badge>
                          ))}
                        {analysis.skills.missing.filter(
                          (s) => s.tier === "core",
                        ).length === 0 && (
                          <span className="text-[12px] text-[#45c47c]">
                            All core skills covered.
                          </span>
                        )}
                      </div>
                    </div>

                    {analysis.skillSuggestions.length > 0 && (
                      <div className="divide-y divide-[#1a1a1e] border-y border-border">
                        {analysis.skillSuggestions.slice(0, 5).map((item) => (
                          <div key={item.skill} className="py-2.5 space-y-0.5">
                            <div className="text-[13px] font-medium text-foreground">
                              {item.skill}
                            </div>
                            <p className="text-[12px] text-muted-foreground leading-[1.5]">
                              {item.learnIfNot}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="plan" className="space-y-5">
                    {analysis.strengths.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[12px] font-medium text-muted-foreground">
                          Verified strengths
                        </div>
                        <div className="divide-y divide-[#1a1a1e] border-y border-border">
                          {analysis.strengths.slice(0, 4).map((s, idx) => (
                            <div key={idx} className="py-2.5 space-y-0.5">
                              <div className="text-[13px] font-medium text-foreground">
                                {s.title}
                              </div>
                              <p className="text-[12px] text-muted-foreground">
                                {s.evidence}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {analysis.documentSuggestions.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[12px] font-medium text-muted-foreground">
                          Priority revisions
                        </div>
                        <ol className="list-decimal pl-4 space-y-2 text-[13px] text-[#d4d4dc]">
                          {analysis.documentSuggestions
                            .slice(0, 5)
                            .map((s, idx) => (
                              <li key={idx} className="leading-[1.55]">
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
        </div>

        {/* RIGHT 5 COLS: TUTOR + IMPROVISOR + RESOURCES */}
        <div className="lg:col-span-5 space-y-6">
          {/* Tutor Practice Panel */}
          <div className="rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold">
                  Technical screening
                </h2>
                <p className="text-[12px] text-muted-foreground mt-0.5">
                  5 scenario MCQs built from your claimed skills.
                </p>
              </div>
              {history?.demoMode && (
                <Badge variant="outline">Demo mode</Badge>
              )}
            </div>

            <div className="p-5 space-y-4">
              <Button
                className="w-full"
                onClick={() => router.push("/student/ai/practice")}
              >
                Start practice assessment
              </Button>

              {loadingHistory ? (
                <Skeleton className="h-20 w-full" />
              ) : history && history.assessments.length > 0 ? (
                <div>
                  <div className="text-[12px] text-muted-foreground mb-2">
                    Recent attempts
                  </div>
                  <div className="divide-y divide-[#1a1a1e] border-y border-border">
                    {history.assessments.slice(0, 5).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between py-2.5 text-[12px]"
                      >
                        <div>
                          <div className="font-medium text-foreground">
                            {item.title}
                          </div>
                          <div className="text-muted-foreground">
                            {formatDate(item.completedAt)}
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="font-medium text-foreground">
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
                <p className="text-[12px] text-muted-foreground">
                  Complete one screening to establish your assessment baseline
                  and unlock the trajectory report below.
                </p>
              )}
            </div>
          </div>

          {/* Improvisor Coach Panel */}
          <div className="rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold">
                  Trajectory coaching
                </h2>
                <p className="text-[12px] text-muted-foreground mt-0.5">
                  Resume baseline combined with recent test scores.
                </p>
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
            <div className="p-5">
              {loadingImprovisor ? (
                <Skeleton className="h-16 w-full" />
              ) : improvisor?.report ? (
                <p className="text-[13px] leading-[1.6] text-[#d4d4dc]">
                  {improvisor.report}
                </p>
              ) : (
                <p className="text-[12px] text-muted-foreground">
                  No coaching report yet. Finish one practice assessment above
                  to generate recommendations.
                </p>
              )}
            </div>
          </div>

          {/* Resources */}
          {analysis?.resources && analysis.resources.length > 0 && (
            <div className="rounded-lg border border-border bg-card">
              <div className="border-b border-border px-5 py-3.5">
                <h2 className="text-[14px] font-semibold">
                  Recommended study resources
                </h2>
              </div>
              <div className="divide-y divide-[#1a1a1e]">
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
                      className="flex items-center justify-between gap-3 px-5 py-3 text-[13px] transition-colors hover:bg-[#151518]"
                    >
                      <span className="truncate text-foreground">
                        {res.title}
                      </span>
                      <span className="inline-flex items-center gap-2 shrink-0 text-[12px] text-muted-foreground">
                        {res.type}
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
