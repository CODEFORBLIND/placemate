"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/feedback";
import { InlineDataBar } from "@/components/data-viz";
import {
  StatusBadge,
  formatDate,
  formatJobMode,
} from "@/components/status-badges";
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
      setNotice("Vector match scores updated from your profile and resume.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not refresh vector match scores.",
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
          : "Could not generate match explanation.",
      );
    } finally {
      setLoadingExplain(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight leading-tight">
            Placement drives
          </h1>
          <p className="mt-1.5 text-[15px] text-muted-foreground">
            {loading
              ? "Loading active campus drives..."
              : `${eligibleCount} eligible of ${jobs.length} active drive${jobs.length === 1 ? "" : "s"}${pendingOffersCount > 0 ? ` · ${pendingOffersCount} pending offer awaiting response` : ""}`}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {pendingOffersCount > 0 && (
            <Link href="/student/offers">
              <Button size="default">Review pending offer</Button>
            </Link>
          )}
          <Button
            variant="outline"
            size="default"
            onClick={handleSyncMatches}
            disabled={syncingEmbeddings}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${syncingEmbeddings ? "animate-spin" : ""}`}
            />
            Sync vector matches
          </Button>
        </div>
      </div>

      {/* Interactive Hairline KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border border-t-2 border-t-[#3b82f6] bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <button
          type="button"
          onClick={() => {
            setEligibleOnly(false);
            setEmploymentType("");
            setSearch("");
          }}
          className="group p-6 text-left transition-colors hover:bg-[#161925]"
        >
          <div className="flex items-center justify-between text-[13px] text-muted-foreground">
            <span>Active drives</span>
            <span className="text-[11px] text-[#60a5fa] opacity-0 group-hover:opacity-100 transition-opacity">
              Show all
            </span>
          </div>
          <div className="mt-2 text-[32px] font-semibold leading-none tabular-nums">
            {loading ? "—" : jobs.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setEligibleOnly((v) => !v)}
          className={`group p-6 text-left transition-colors hover:bg-[#161925] ${eligibleOnly ? "bg-[#131a2c]" : ""}`}
        >
          <div className="flex items-center justify-between text-[13px] text-muted-foreground">
            <span>Eligible for you</span>
            <span className="text-[11px] text-[#60a5fa]">
              {eligibleOnly ? "Filtered" : "Filter"}
            </span>
          </div>
          <div className="mt-2 text-[32px] font-semibold leading-none tabular-nums text-[#45c47c]">
            {loading ? "—" : eligibleCount}
          </div>
        </button>

        <Link
          href="/student/applications"
          className="group p-6 text-left transition-colors hover:bg-[#161925]"
        >
          <div className="flex items-center justify-between text-[13px] text-muted-foreground">
            <span>Applied</span>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-[#60a5fa] transition-colors" />
          </div>
          <div className="mt-2 text-[32px] font-semibold leading-none tabular-nums text-[#60a5fa]">
            {loading ? "—" : appliedCount}
          </div>
        </Link>

        <Link
          href="/student/offers"
          className="group p-6 text-left transition-colors hover:bg-[#161925]"
        >
          <div className="flex items-center justify-between text-[13px] text-muted-foreground">
            <span>Pending offers</span>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-[#60a5fa] transition-colors" />
          </div>
          <div className="mt-2 text-[32px] font-semibold leading-none tabular-nums">
            {loading ? "—" : pendingOffersCount}
          </div>
        </Link>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filter by role, company, location, or skill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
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

        <div className="w-48">
          <NativeSelect
            aria-label="Sort drives"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "match" | "recent")}
          >
            <option value="match">Sort: Vector match</option>
            <option value="recent">Sort: Newest</option>
          </NativeSelect>
        </div>

        <div className="flex h-10 items-center gap-2.5 rounded-md border border-input bg-[#0d0d11] px-3.5">
          <Switch
            id="eligible-only"
            checked={eligibleOnly}
            onCheckedChange={setEligibleOnly}
          />
          <Label htmlFor="eligible-only" className="text-[13px] cursor-pointer">
            Eligible only
          </Label>
        </div>
      </div>

      {!loading && jobs.length > 0 && !hasAnyMatchScore && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2.5 text-[12px] text-muted-foreground">
          <span>
            Vector similarity scores are not computed yet for your profile or
            these drives.
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={syncingEmbeddings}
            onClick={handleSyncMatches}
          >
            Compute now
          </Button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-[#442029] bg-[#241216] px-3.5 py-2.5 text-[13px] text-[#f2788e]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-md border border-[#193c28] bg-[#102419] px-3.5 py-2.5 text-[13px] text-[#45c47c]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Enterprise Drives Table */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {loading ? (
          <div className="p-4 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : visibleJobs.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-muted-foreground px-4">
            No drives match your current filters. Clear search or disable
            &ldquo;Eligible only&rdquo; to inspect all active roles.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role &amp; Company</TableHead>
                <TableHead>Location &amp; Mode</TableHead>
                <TableHead className="text-right">CTC / Stipend</TableHead>
                <TableHead className="text-right">Deadline</TableHead>
                <TableHead className="text-right">Vector match</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleJobs.map((job) => (
                <TableRow
                  key={job.id}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedJob(job);
                    setAiExplanation(null);
                    setExplainError(null);
                  }}
                >
                  <TableCell>
                    <div className="text-[15px] font-medium text-foreground">
                      {job.title}
                    </div>
                    <div className="text-[13px] text-muted-foreground">
                      {job.company?.name ?? "Campus Partner"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-[14px] text-foreground">
                      {job.location || "TBD"}
                    </div>
                    <div className="text-[13px] text-muted-foreground">
                      {formatJobMode(job.employment_type, job.job_type)}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-[13px] tabular-nums">
                    {job.ctc ? `₹ ${job.ctc}` : "—"}
                  </TableCell>
                  <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                    {formatDate(job.application_deadline)}
                  </TableCell>
                  <TableCell className="text-right">
                    <InlineDataBar value={job.matchScore} />
                  </TableCell>
                  <TableCell>
                    {job.hasApplied && job.applicationStatus ? (
                      <StatusBadge status={job.applicationStatus} />
                    ) : job.eligible ? (
                      <span className="text-[13px] font-medium text-[#45c47c]">
                        Eligible
                      </span>
                    ) : (
                      <span
                        className="text-[13px] text-[#e86b82]"
                        title={job.ineligibilityReasons.join(" · ")}
                      >
                        Ineligible
                      </span>
                    )}
                  </TableCell>
                  <TableCell
                    className="text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedJob(job);
                          setAiExplanation(null);
                          setExplainError(null);
                        }}
                      >
                        Details
                      </Button>
                      {!job.hasApplied && (
                        <Button
                          size="sm"
                          disabled={!job.eligible || applyingId === job.id}
                          onClick={() => handleApply(job.id)}
                        >
                          {applyingId === job.id && (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          )}
                          Apply
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Role Details & AI Fit Dialog */}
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
                {formatJobMode(
                  selectedJob.employment_type,
                  selectedJob.job_type,
                )}{" "}
                · {selectedJob.location || "Location TBD"}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 space-y-5 text-[13px]">
              <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-md border border-border bg-[#0d0d0f] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-3">
                  <div className="text-[11px] text-muted-foreground">CTC</div>
                  <div className="mt-0.5 font-mono text-[13px] font-medium">
                    {selectedJob.ctc ? `₹ ${selectedJob.ctc}` : "—"}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-muted-foreground">
                    Min CGPA
                  </div>
                  <div className="mt-0.5 tabular-nums font-medium">
                    {selectedJob.min_cgpa ?? "None"}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-muted-foreground">
                    Max backlogs
                  </div>
                  <div className="mt-0.5 tabular-nums font-medium">
                    {selectedJob.max_backlogs ?? "None"}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-muted-foreground">
                    Vector match
                  </div>
                  <div className="mt-0.5 tabular-nums font-medium">
                    {selectedJob.matchScore !== null
                      ? `${selectedJob.matchScore}%`
                      : "—"}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-[12px] font-medium text-muted-foreground mb-1.5">
                  Role description
                </h3>
                <p className="leading-[1.6] text-foreground whitespace-pre-line">
                  {selectedJob.description}
                </p>
              </div>

              <div className="rounded-md border border-border bg-[#0d0d0f] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-foreground">
                    Match assessment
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
                      Analyze my fit
                    </Button>
                  )}
                </div>

                {explainError && (
                  <p className="text-[12px] text-[#e86b82]">{explainError}</p>
                )}

                {aiExplanation ? (
                  <p className="text-[13px] leading-[1.6] text-[#d4d4dc]">
                    {aiExplanation}
                  </p>
                ) : (
                  <p className="text-[12px] text-muted-foreground">
                    Compare your parsed resume against this role description to
                    highlight matching strengths and skills to revise before
                    interviews.
                  </p>
                )}
              </div>

              {!selectedJob.eligible &&
                selectedJob.ineligibilityReasons.length > 0 && (
                  <div className="rounded-md border border-[#442029] bg-[#241216] p-3 text-[12px] text-[#f2788e] space-y-1">
                    <div className="font-medium">Ineligible for this drive:</div>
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
                  Applied
                </Button>
              ) : (
                <Button
                  disabled={
                    !selectedJob.eligible || applyingId === selectedJob.id
                  }
                  onClick={() => handleApply(selectedJob.id)}
                >
                  {applyingId === selectedJob.id && (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  )}
                  Apply for role
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
