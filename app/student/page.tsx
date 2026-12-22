"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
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

type OfferSummary = { id: number; status: "PENDING" | "ACCEPTED" | "REJECTED" };

export default function StudentJobsPage() {
  const [jobs, setJobs] = useState<StudentJob[]>([]);
  const [pendingOffersCount, setPendingOffersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"match" | "recent">("match");

  const [applyingId, setApplyingId] = useState<number | null>(null);
  const [syncingEmbeddings, setSyncingEmbeddings] = useState(false);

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
      params.set("limit", "100");
      if (eligibleOnly) params.set("eligible", "true");
      if (employmentType) params.set("employmentType", employmentType);

      const [jobsData, offersData] = await Promise.all([
        apiData<StudentJob[]>(`/api/jobs?${params.toString()}`),
        apiData<OfferSummary[]>("/api/offers?limit=50").catch(() => []),
      ]);
      setJobs(jobsData);
      setPendingOffersCount(
        offersData.filter((o) => o.status === "PENDING").length,
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load placement drives.",
      );
    } finally {
      setLoading(false);
    }
  }, [sortBy, eligibleOnly, employmentType]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  // Client-side search across role title, company name, industry, location, and description
  const visibleJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((job) => {
      return (
        job.title.toLowerCase().includes(q) ||
        job.description.toLowerCase().includes(q) ||
        (job.company?.name.toLowerCase().includes(q) ?? false) ||
        (job.company?.industry?.toLowerCase().includes(q) ?? false) ||
        (job.location?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [jobs, search]);

  const eligibleCount = useMemo(
    () => jobs.filter((j) => j.eligible).length,
    [jobs],
  );
  const appliedCount = useMemo(
    () => jobs.filter((j) => j.hasApplied).length,
    [jobs],
  );
  const hasAnyMatchScore = useMemo(
    () => jobs.some((j) => j.matchScore !== null),
    [jobs],
  );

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
          prev
            ? { ...prev, hasApplied: true, applicationStatus: "APPLIED" }
            : null,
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
      setNotice("AI match scores refreshed from your profile and resume.");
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
            Active campus roles ranked by pgvector resume similarity and
            eligibility.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleSyncMatches}
          disabled={syncingEmbeddings}
        >
          <RefreshCw
            className={`mr-1.5 h-3.5 w-3.5 ${syncingEmbeddings ? "animate-spin" : ""}`}
          />
          Refresh AI matches
        </Button>
      </div>

      {/* Pending Offer Banner */}
      {pendingOffersCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5 text-emerald-200">
            <Award className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              You have{" "}
              <strong className="font-semibold text-white">
                {pendingOffersCount} pending placement offer
                {pendingOffersCount > 1 ? "s" : ""}
              </strong>{" "}
              waiting for your decision.
            </span>
          </div>
          <Link href="/student/offers">
            <Button size="xs" variant="secondary">
              Review offers
              <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
          </Link>
        </div>
      )}

      {/* Unified Hairline Metric Strip */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <div className="text-xs text-muted-foreground">Active drives</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {loading ? "—" : jobs.length}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-muted-foreground">Eligible for you</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {loading ? "—" : eligibleCount}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-muted-foreground">Applied</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-blue-400">
            {loading ? "—" : appliedCount}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs text-muted-foreground">Pending offers</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {loading ? "—" : pendingOffersCount}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search role, company, location, or skill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-card"
          />
        </div>

        <div className="w-36">
          <NativeSelect
            aria-label="Employment type"
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value)}
            className="bg-card"
          >
            <option value="">All types</option>
            <option value="FULL_TIME">Full-time</option>
            <option value="INTERNSHIP">Internship</option>
          </NativeSelect>
        </div>

        <div className="w-40">
          <NativeSelect
            aria-label="Sort drives"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "match" | "recent")}
            className="bg-card"
          >
            <option value="match">Sort: AI match</option>
            <option value="recent">Sort: Newest</option>
          </NativeSelect>
        </div>

        <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 h-9">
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

      {!loading && jobs.length > 0 && !hasAnyMatchScore && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
          <span>
            Vector match scores are not computed yet for your profile or active
            drives.
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={syncingEmbeddings}
            onClick={handleSyncMatches}
          >
            Compute match scores
          </Button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Structured Drive Feed */}
      {loading ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card divide-y divide-border">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-5 space-y-2.5">
              <Skeleton className="h-5 w-64" />
              <Skeleton className="h-4 w-96" />
            </div>
          ))}
        </div>
      ) : visibleJobs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card py-14 text-center px-4">
          <Briefcase className="h-8 w-8 text-muted-foreground mb-3" />
          <p className="text-sm font-medium">No matching placement drives</p>
          <p className="mt-1 text-xs text-muted-foreground max-w-sm">
            Clear your search or turn off the eligible-only filter to view all
            open drives.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card divide-y divide-border">
          {visibleJobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-col gap-4 p-5 transition-colors hover:bg-muted/25 md:flex-row md:items-center md:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedJob(job);
                      setAiExplanation(null);
                      setExplainError(null);
                    }}
                    className="text-left text-base font-semibold tracking-tight text-foreground hover:text-blue-400 transition-colors"
                  >
                    {job.title}
                  </button>
                  <StatusBadge status={job.employment_type} />
                  <StatusBadge status={job.job_type} />
                  {job.hasApplied && job.applicationStatus && (
                    <StatusBadge status={job.applicationStatus} />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground/85">
                    {job.company?.name ?? "Campus Partner"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {job.location || "TBD"}
                  </span>
                  {job.ctc && (
                    <span className="font-mono font-medium text-foreground">
                      ₹ {job.ctc}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Due {formatDate(job.application_deadline)}
                  </span>
                </div>

                <p className="line-clamp-1 text-sm text-muted-foreground max-w-2xl">
                  {job.description}
                </p>

                {!job.eligible && job.ineligibilityReasons.length > 0 && (
                  <p className="text-xs text-rose-400">
                    Ineligible: {job.ineligibilityReasons[0]}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0 md:flex-col md:items-end">
                {job.matchScore !== null && (
                  <Badge
                    variant="outline"
                    className="border-blue-500/30 bg-blue-500/10 text-blue-300 font-mono tabular-nums"
                  >
                    <Sparkles className="mr-1 h-3 w-3" />
                    {job.matchScore}% match
                  </Badge>
                )}

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedJob(job);
                      setAiExplanation(null);
                      setExplainError(null);
                    }}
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
                      {job.eligible ? "Apply" : "Not eligible"}
                    </Button>
                  )}
                </div>
              </div>
            </div>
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
                {selectedJob.company?.name ?? "Campus Partner"} ·{" "}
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
                    className="border-blue-500/30 bg-blue-500/10 text-blue-300 font-mono"
                  >
                    <Sparkles className="mr-1 h-3 w-3" />
                    <ScoreValue
                      value={selectedJob.matchScore}
                      className="text-blue-300"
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
                  <span className="text-muted-foreground">Max backlogs: </span>
                  <span className="font-mono text-foreground">
                    {selectedJob.max_backlogs ?? "No limit"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Courses: </span>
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

              {/* AI Match Explanation */}
              <div className="rounded-lg border border-blue-500/25 bg-blue-500/5 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-blue-300">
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
                      {loadingExplain && (
                        <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                      )}
                      Explain my fit
                    </Button>
                  )}
                </div>

                {explainError && (
                  <p className="text-xs text-rose-400">{explainError}</p>
                )}

                {aiExplanation ? (
                  <p className="text-sm leading-relaxed text-foreground">
                    {aiExplanation}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Compare your parsed resume against this role to see matching
                    strengths and preparation gaps.
                  </p>
                )}
              </div>

              {!selectedJob.eligible &&
                selectedJob.ineligibilityReasons.length > 0 && (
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
                  disabled={
                    !selectedJob.eligible || applyingId === selectedJob.id
                  }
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
