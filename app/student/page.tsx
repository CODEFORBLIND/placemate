"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/feedback";
import { StatusBadge, ScoreValue, formatDate } from "@/components/status-badges";
import { apiData, apiRequest, ApiError } from "@/lib/client-api";

type StudentJob = {
  id: number;
  title: string;
  description: string;
  job_type: "REMOTE" | "ONSITE" | "HYBRID";
  employment_type: "FULL_TIME" | "INTERNSHIP";
  ctc: string | null;
  location: string | null;
  preferred_courses: ("MCA" | "MSC")[] | null;
  min_cgpa: number | null;
  max_backlogs: number | null;
  application_deadline: string | null;
  company: {
    id: number;
    name: string;
    industry: string | null;
    location: string | null;
  } | null;
  eligible: boolean;
  ineligibilityReasons: string[];
  hasApplied: boolean;
  applicationStatus: string | null;
  matchScore: number | null;
};

export default function StudentJobsPage() {
  const [jobs, setJobs] = useState<StudentJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"match" | "recent">("match");

  const [applyingId, setApplyingId] = useState<number | null>(null);
  const [syncingEmbeddings, setSyncingEmbeddings] = useState(false);

  // Job detail + AI explanation dialog
  const [selectedJob, setSelectedJob] = useState<StudentJob | null>(null);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("sortBy", sortBy);
      params.set("limit", "50");
      if (eligibleOnly) params.set("eligible", "true");
      if (employmentType) params.set("employmentType", employmentType);
      if (search.trim()) params.set("search", search.trim());

      const data = await apiData<StudentJob[]>(`/api/jobs?${params.toString()}`);
      setJobs(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load placement drives.",
      );
    } finally {
      setLoading(false);
    }
  }, [sortBy, eligibleOnly, employmentType, search]);

  useEffect(() => {
    const timer = setTimeout(fetchJobs, 200);
    return () => clearTimeout(timer);
  }, [fetchJobs]);

  const handleApply = async (jobId: number) => {
    setError(null);
    setNotice(null);
    setApplyingId(jobId);
    try {
      await apiRequest("/api/applications", {
        method: "POST",
        body: JSON.stringify({ jobId }),
      });
      setNotice("Application submitted.");
      await fetchJobs();
      if (selectedJob?.id === jobId) {
        setSelectedJob((prev) =>
          prev ? { ...prev, hasApplied: true, applicationStatus: "APPLIED" } : null,
        );
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not submit application.",
      );
    } finally {
      setApplyingId(null);
    }
  };

  const handleSyncMatches = async () => {
    setSyncingEmbeddings(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest("/api/agents/matcher", { method: "POST", body: "{}" });
      await fetchJobs();
      setNotice("AI job match scores refreshed from your profile & resume.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not refresh AI match scores.",
      );
    } finally {
      setSyncingEmbeddings(false);
    }
  };

  const handleOpenJob = (job: StudentJob) => {
    setSelectedJob(job);
    setAiExplanation(null);
    setExplainError(null);
  };

  const handleExplainFit = async (jobId: number) => {
    setLoadingExplain(true);
    setExplainError(null);
    try {
      const res = await apiData<{ explanation: string }>(
        `/api/agents/matcher?jobId=${jobId}&explain=true`,
      );
      setAiExplanation(res.explanation);
    } catch (err) {
      setExplainError(
        err instanceof ApiError
          ? err.message
          : "Could not generate AI match analysis.",
      );
    } finally {
      setLoadingExplain(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Placement Drives
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Active opportunities ranked by pgvector resume similarity and your
            academic eligibility.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleSyncMatches}
          disabled={syncingEmbeddings}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${syncingEmbeddings ? "animate-spin" : ""}`}
          />
          Refresh AI matches
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search role or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-background"
          />
        </div>

        <div className="w-40">
          <NativeSelect
            aria-label="Employment type"
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value)}
          >
            <option value="">All types</option>
            <option value="FULL_TIME">Full-time</option>
            <option value="INTERNSHIP">Internship</option>
          </NativeSelect>
        </div>

        <div className="w-44">
          <NativeSelect
            aria-label="Sort drives"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "match" | "recent")}
          >
            <option value="match">Sort by AI match</option>
            <option value="recent">Sort by newest</option>
          </NativeSelect>
        </div>

        <div className="flex items-center gap-2 pl-1">
          <Switch
            id="eligible-only"
            checked={eligibleOnly}
            onCheckedChange={setEligibleOnly}
          />
          <Label htmlFor="eligible-only" className="text-xs cursor-pointer">
            Eligible only
          </Label>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Jobs Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-56 w-full rounded-xl" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <Briefcase className="h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-sm font-medium">No matching placement drives</p>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
              Try clearing your search or turning off the eligible-only filter
              to inspect all active drives.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {jobs.map((job) => (
            <Card
              key={job.id}
              className="border-border bg-card shadow-none flex flex-col justify-between transition-colors hover:border-border/80"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-base truncate">
                      {job.title}
                    </CardTitle>
                    <CardDescription className="mt-0.5">
                      {job.company?.name ?? "Campus Partner"}
                      {job.company?.industry ? ` — ${job.company.industry}` : ""}
                    </CardDescription>
                  </div>

                  {job.matchScore !== null && (
                    <Badge
                      variant="outline"
                      className="shrink-0 border-primary/30 bg-primary/10 text-primary font-mono tabular-nums"
                    >
                      <Sparkles className="mr-1 h-3 w-3" />
                      {job.matchScore}% match
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <StatusBadge status={job.employment_type} />
                  <StatusBadge status={job.job_type} />
                  {job.hasApplied && job.applicationStatus && (
                    <StatusBadge status={job.applicationStatus} />
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <p className="line-clamp-2 text-sm text-muted-foreground leading-relaxed">
                  {job.description}
                </p>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {job.location || "TBD"}
                  </span>
                  {job.ctc && (
                    <span className="font-mono text-foreground font-medium">
                      ₹ {job.ctc}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Due {formatDate(job.application_deadline)}
                  </span>
                </div>

                {!job.eligible && job.ineligibilityReasons.length > 0 && (
                  <p className="rounded-md border border-rose-500/20 bg-rose-500/5 px-2.5 py-1.5 text-xs text-rose-300">
                    Ineligible: {job.ineligibilityReasons[0]}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-border pt-3.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenJob(job)}
                  >
                    Details &amp; AI fit
                  </Button>

                  {job.hasApplied ? (
                    <Button size="sm" variant="secondary" disabled>
                      Applied
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={!job.eligible || applyingId === job.id}
                      onClick={() => handleApply(job.id)}
                    >
                      {applyingId === job.id && (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      )}
                      {job.eligible ? "Apply now" : "Not eligible"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Job Detail & AI Fit Dialog */}
      <Dialog
        open={Boolean(selectedJob)}
        onOpenChange={(open) => {
          if (!open) setSelectedJob(null);
        }}
      >
        {selectedJob && (
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{selectedJob.title}</DialogTitle>
              <DialogDescription>
                {selectedJob.company?.name ?? "Campus Partner"} •{" "}
                {selectedJob.location || "Location TBD"}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 space-y-5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selectedJob.employment_type} />
                <StatusBadge status={selectedJob.job_type} />
                {selectedJob.ctc && (
                  <Badge variant="secondary" className="font-mono">
                    ₹ {selectedJob.ctc}
                  </Badge>
                )}
                {selectedJob.matchScore !== null && (
                  <Badge
                    variant="outline"
                    className="border-primary/30 bg-primary/10 text-primary font-mono"
                  >
                    <Sparkles className="mr-1 h-3 w-3" />
                    <ScoreValue
                      value={selectedJob.matchScore}
                      className="text-primary"
                    />{" "}
                    vector match
                  </Badge>
                )}
              </div>

              <div>
                <h3 className="text-xs font-medium text-muted-foreground mb-1.5">
                  Role description
                </h3>
                <p className="leading-relaxed text-foreground whitespace-pre-line">
                  {selectedJob.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-background/60 p-3.5 text-xs">
                <div>
                  <span className="text-muted-foreground">Min CGPA: </span>
                  <span className="font-mono text-foreground">
                    {selectedJob.min_cgpa ?? "No minimum"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Max active backlogs: </span>
                  <span className="font-mono text-foreground">
                    {selectedJob.max_backlogs ?? "No limit"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Eligible courses: </span>
                  <span className="text-foreground">
                    {selectedJob.preferred_courses?.join(", ") || "All"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Deadline: </span>
                  <span className="font-mono text-foreground">
                    {formatDate(selectedJob.application_deadline)}
                  </span>
                </div>
              </div>

              {/* AI Match Explanation Box */}
              <div className="rounded-lg border border-primary/25 bg-primary/5 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Match Advisor
                  </span>
                  {!aiExplanation && (
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={loadingExplain}
                      onClick={() => handleExplainFit(selectedJob.id)}
                    >
                      {loadingExplain ? (
                        <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                      ) : null}
                      Explain my fit
                    </Button>
                  )}
                </div>

                {explainError && (
                  <p className="text-xs text-destructive">{explainError}</p>
                )}

                {aiExplanation ? (
                  <p className="text-sm leading-relaxed text-foreground">
                    {aiExplanation}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Ask the Job-Resume Matcher to compare your parsed resume
                    against this role and highlight what to prepare.
                  </p>
                )}
              </div>

              {!selectedJob.eligible && selectedJob.ineligibilityReasons.length > 0 && (
                <div className="rounded-md border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-1">
                  <div className="font-medium">Why you are not eligible:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {selectedJob.ineligibilityReasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setSelectedJob(null)}>
                Close
              </Button>
              {selectedJob.hasApplied ? (
                <Button variant="secondary" disabled>
                  Already applied
                </Button>
              ) : (
                <Button
                  disabled={!selectedJob.eligible || applyingId === selectedJob.id}
                  onClick={() => handleApply(selectedJob.id)}
                >
                  {applyingId === selectedJob.id && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Apply for this role
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
