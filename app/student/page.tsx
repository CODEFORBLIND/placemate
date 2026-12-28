"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconArrowUpRight,
  IconAward,
  IconCancelCircle,
  IconCheckCircle,
  IconLoader,
  IconRefresh,
  IconSearch,
  IconSend,
  IconSparkles,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/feedback";
import { FormAlert } from "@/components/ui/form-feedback";
import { InlineDataBar } from "@/components/data-viz";
import {
  StatusBadge,
  formatDate,
  formatJobMode,
} from "@/components/status-badges";
import { useAuth } from "@/components/auth-provider";
import { apiData, apiRequest, ApiError } from "@/lib/client-api";
import { cn } from "@/lib/utils";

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
  const { session } = useAuth();
  const student = session?.student ?? null;

  const [jobs, setJobs] = useState<StudentJob[]>([]);
  const [pendingOffersCount, setPendingOffersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"match" | "recent">("match");

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [applyingId, setApplyingId] = useState<number | null>(null);
  const [syncingEmbeddings, setSyncingEmbeddings] = useState(false);

  const [aiExplanations, setAiExplanations] = useState<Record<number, string>>(
    {},
  );
  const [loadingExplainId, setLoadingExplainId] = useState<number | null>(null);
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

  const selectedJob = useMemo(() => {
    if (visibleJobs.length === 0) return null;
    return visibleJobs.find((j) => j.id === selectedId) ?? visibleJobs[0];
  }, [visibleJobs, selectedId]);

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

  const handleApply = async (job: StudentJob) => {
    setError(null);
    setNotice(null);
    setApplyingId(job.id);
    try {
      await apiRequest("/api/applications", {
        method: "POST",
        body: JSON.stringify({ jobId: job.id }),
      });
      setNotice(
        `Applied to ${job.title} at ${job.company?.name ?? "Campus Partner"}. You will receive email updates as your application progresses.`,
      );
      await fetchJobs();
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
      setNotice("Resume fit scores refreshed using your latest profile.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not refresh match scores.",
      );
    } finally {
      setSyncingEmbeddings(false);
    }
  };

  const handleExplainFit = async (jobId: number) => {
    setLoadingExplainId(jobId);
    setExplainError(null);
    try {
      const res = await apiData<{ explanation: string }>(
        `/api/agents/matcher?jobId=${jobId}&explain=true`,
      );
      setAiExplanations((prev) => ({ ...prev, [jobId]: res.explanation }));
    } catch (err) {
      setExplainError(
        err instanceof ApiError
          ? err.message
          : "Could not generate fit summary.",
      );
    } finally {
      setLoadingExplainId(null);
    }
  };

  const renderDossier = (job: StudentJob) => {
    const cgpaPass =
      job.min_cgpa === null ||
      (student?.cgpa !== null &&
        student?.cgpa !== undefined &&
        student.cgpa >= job.min_cgpa);
    const backlogPass =
      job.max_backlogs === null ||
      (student?.active_backlogs ?? 0) <= job.max_backlogs;
    const coursePass =
      !job.preferred_courses ||
      job.preferred_courses.length === 0 ||
      (student ? job.preferred_courses.includes(student.course_name) : true);

    const explanation = aiExplanations[job.id];
    const explaining = loadingExplainId === job.id;

    return (
      <div className="space-y-6">
        {/* Header + Primary Action */}
        <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13.5px] font-semibold text-primary">
                {job.company?.name ?? "Campus Partner"}
              </span>
              {job.company?.industry && (
                <span className="text-[13px] text-muted-foreground">
                  · {job.company.industry}
                </span>
              )}
            </div>
            <h2 className="text-[22px] font-semibold tracking-[-0.02em] leading-snug text-foreground">
              {job.title}
            </h2>
            <p className="text-[13.5px] text-muted-foreground">
              {formatJobMode(job.employment_type, job.job_type)} ·{" "}
              {job.location || "Remote / TBD"}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {job.hasApplied ? (
              <Link href="/student/applications">
                <Button variant="positive">
                  <IconCheckCircle className="h-4 w-4" />
                  Applied · Track stage
                </Button>
              </Link>
            ) : (
              <Button
                size="lg"
                disabled={!job.eligible || applyingId === job.id}
                onClick={() => handleApply(job)}
              >
                {applyingId === job.id ? (
                  <IconLoader className="h-4 w-4 animate-spin" />
                ) : (
                  <IconSend className="h-4 w-4" />
                )}
                {job.eligible ? "Apply to drive" : "Not eligible"}
              </Button>
            )}
          </div>
        </div>

        {/* Key Terms Strip */}
        <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-[7px] border border-border bg-muted/35 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3">
            <div className="text-[11.5px] text-muted-foreground">Package</div>
            <div className="mt-1 font-mono text-[14.5px] font-semibold tabular-nums">
              {job.ctc ? `₹ ${job.ctc}` : "Not disclosed"}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11.5px] text-muted-foreground">Deadline</div>
            <div className="mt-1 font-mono text-[14px] font-medium tabular-nums">
              {formatDate(job.application_deadline)}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11.5px] text-muted-foreground">
              Resume fit
            </div>
            <div className="mt-1 font-mono text-[14.5px] font-semibold tabular-nums text-primary">
              {job.matchScore !== null ? `${job.matchScore}%` : "Not scored"}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11.5px] text-muted-foreground">Status</div>
            <div className="mt-1">
              {job.hasApplied && job.applicationStatus ? (
                <StatusBadge status={job.applicationStatus} />
              ) : job.eligible ? (
                <StatusBadge status="APPROVED" labelOverride="Eligible" />
              ) : (
                <StatusBadge status="REJECTED" labelOverride="Ineligible" />
              )}
            </div>
          </div>
        </div>

        {/* Live Eligibility Check against Student's Profile */}
        <div className="space-y-2.5">
          <h3 className="text-[13.5px] font-semibold text-foreground">
            Eligibility against your profile
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div
              className={cn(
                "flex items-center justify-between rounded-[7px] border px-3.5 py-2.5 text-[13px]",
                cgpaPass
                  ? "border-emerald-700/20 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200"
                  : "border-rose-700/25 bg-rose-50/80 text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200",
              )}
            >
              <div>
                <div className="text-[11.5px] opacity-80">Min CGPA</div>
                <div className="font-mono font-semibold">
                  {job.min_cgpa !== null ? `≥ ${job.min_cgpa}` : "No cutoff"}
                </div>
              </div>
              {cgpaPass ? (
                <IconCheckCircle className="h-4 w-4 shrink-0" />
              ) : (
                <IconCancelCircle className="h-4 w-4 shrink-0" />
              )}
            </div>

            <div
              className={cn(
                "flex items-center justify-between rounded-[7px] border px-3.5 py-2.5 text-[13px]",
                backlogPass
                  ? "border-emerald-700/20 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200"
                  : "border-rose-700/25 bg-rose-50/80 text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200",
              )}
            >
              <div>
                <div className="text-[11.5px] opacity-80">Max backlogs</div>
                <div className="font-mono font-semibold">
                  {job.max_backlogs !== null
                    ? `≤ ${job.max_backlogs}`
                    : "No limit"}
                </div>
              </div>
              {backlogPass ? (
                <IconCheckCircle className="h-4 w-4 shrink-0" />
              ) : (
                <IconCancelCircle className="h-4 w-4 shrink-0" />
              )}
            </div>

            <div
              className={cn(
                "flex items-center justify-between rounded-[7px] border px-3.5 py-2.5 text-[13px]",
                coursePass
                  ? "border-emerald-700/20 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200"
                  : "border-rose-700/25 bg-rose-50/80 text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200",
              )}
            >
              <div>
                <div className="text-[11.5px] opacity-80">Programs</div>
                <div className="font-mono font-semibold">
                  {job.preferred_courses?.length
                    ? job.preferred_courses.join(", ")
                    : "MCA, MSC"}
                </div>
              </div>
              {coursePass ? (
                <IconCheckCircle className="h-4 w-4 shrink-0" />
              ) : (
                <IconCancelCircle className="h-4 w-4 shrink-0" />
              )}
            </div>
          </div>

          {!job.eligible && job.ineligibilityReasons.length > 0 && (
            <FormAlert
              type="error"
              message="You do not currently meet all requirements for this drive:"
              details={job.ineligibilityReasons}
            />
          )}
        </div>

        {/* AI Fit Analysis */}
        <div className="rounded-[7px] border border-border bg-muted/35 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[13.5px] font-semibold text-foreground">
              <IconSparkles className="h-4 w-4 text-primary" />
              Resume fit breakdown
            </div>
            {!explanation && (
              <Button
                size="xs"
                variant="outline"
                disabled={explaining}
                onClick={() => handleExplainFit(job.id)}
              >
                {explaining ? (
                  <IconLoader className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <IconSparkles className="h-3.5 w-3.5" />
                )}
                Explain my fit
              </Button>
            )}
          </div>
          {explainError && (
            <p className="text-[12.5px] text-destructive">{explainError}</p>
          )}
          {explanation ? (
            <p className="text-[14px] leading-[1.65] text-foreground/90 max-w-[68ch]">
              {explanation}
            </p>
          ) : (
            <p className="text-[13px] text-muted-foreground">
              Compare your uploaded resume skills against this role’s
              requirements and get tailored revision tips before applying.
            </p>
          )}
        </div>

        {/* Role Description */}
        <div className="space-y-2">
          <h3 className="text-[13.5px] font-semibold text-foreground">
            Role brief
          </h3>
          <p className="max-w-[68ch] text-[14px] leading-[1.7] text-muted-foreground whitespace-pre-line">
            {job.description}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Urgent Pending Offer Action Bar */}
      {pendingOffersCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-emerald-700/25 bg-emerald-50/90 px-5 py-3.5 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-100">
          <div className="flex items-center gap-3">
            <IconAward className="h-5 w-5 text-primary shrink-0" />
            <div className="text-[14px]">
              <strong className="font-semibold">
                You have {pendingOffersCount} placement offer
                {pendingOffersCount > 1 ? "s" : ""} awaiting your decision.
              </strong>{" "}
              <span className="opacity-85">
                Review compensation and joining details before responding.
              </span>
            </div>
          </div>
          <Link href="/student/offers">
            <Button size="sm">
              Review offer
              <IconArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      )}

      {/* Page Header + Compact Season Strip */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] leading-tight">
            Placement drives
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Select a drive to verify your eligibility, inspect AI resume fit,
            and apply in one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSyncMatches}
            disabled={syncingEmbeddings}
          >
            <IconRefresh
              className={`h-4 w-4 ${syncingEmbeddings ? "animate-spin" : ""}`}
            />
            Refresh fit scores
          </Button>
          <Link href="/student/applications">
            <Button variant="outline" size="sm">
              My applications ({appliedCount})
              <IconArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Inline Metric Ledger */}
      <div className="dossier-surface grid grid-cols-2 divide-y divide-border overflow-hidden sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <button
          type="button"
          onClick={() => {
            setEligibleOnly(false);
            setEmploymentType("");
            setSearch("");
          }}
          className="px-5 py-3.5 text-left transition-colors hover:bg-muted/45"
        >
          <div className="text-[12px] text-muted-foreground">Open drives</div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums">
            {loading ? "—" : jobs.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setEligibleOnly((v) => !v)}
          className={cn(
            "px-5 py-3.5 text-left transition-colors hover:bg-muted/45",
            eligibleOnly && "bg-primary/8",
          )}
        >
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span>Eligible for you</span>
            {eligibleOnly && (
              <span className="font-medium text-primary">Filtered</span>
            )}
          </div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums text-primary">
            {loading ? "—" : eligibleCount}
          </div>
        </button>

        <Link
          href="/student/applications"
          className="group px-5 py-3.5 text-left transition-colors hover:bg-muted/45"
        >
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span>Applied</span>
            <IconArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
          </div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums">
            {loading ? "—" : appliedCount}
          </div>
        </Link>

        <Link
          href="/student/offers"
          className="group px-5 py-3.5 text-left transition-colors hover:bg-muted/45"
        >
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            <span>Pending offers</span>
            <IconArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
          </div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums">
            {loading ? "—" : pendingOffersCount}
          </div>
        </Link>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <IconSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search role, company, location, or skill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={eligibleOnly ? "default" : "outline"}
            onClick={() => setEligibleOnly((v) => !v)}
          >
            Eligible only
          </Button>
          <Button
            type="button"
            size="sm"
            variant={employmentType === "FULL_TIME" ? "ink" : "outline"}
            onClick={() =>
              setEmploymentType((prev) =>
                prev === "FULL_TIME" ? "" : "FULL_TIME",
              )
            }
          >
            Full-time
          </Button>
          <Button
            type="button"
            size="sm"
            variant={employmentType === "INTERNSHIP" ? "ink" : "outline"}
            onClick={() =>
              setEmploymentType((prev) =>
                prev === "INTERNSHIP" ? "" : "INTERNSHIP",
              )
            }
          >
            Internship
          </Button>

          <div className="w-40">
            <NativeSelect
              aria-label="Sort drives"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "match" | "recent")}
              className="h-8 text-[13px]"
            >
              <option value="match">Sort: Best fit</option>
              <option value="recent">Sort: Newest</option>
            </NativeSelect>
          </div>
        </div>
      </div>

      {!loading && jobs.length > 0 && !hasAnyMatchScore && (
        <div className="dossier-surface flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13.5px] text-muted-foreground">
          <span>
            Resume fit scores haven&apos;t been generated for these drives yet.
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={syncingEmbeddings}
            onClick={handleSyncMatches}
          >
            <IconSparkles className="h-3.5 w-3.5" />
            Calculate fit scores
          </Button>
        </div>
      )}

      {error && <FormAlert type="error" message={error} />}
      {notice && <FormAlert type="success" message={notice} />}

      {/* Master-Detail Split Workspace */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <div className="hidden lg:block lg:col-span-7">
            <Skeleton className="h-[480px] w-full" />
          </div>
        </div>
      ) : visibleJobs.length === 0 ? (
        <div className="dossier-surface py-16 text-center px-5 space-y-2.5">
          <p className="text-[16px] font-semibold text-foreground">
            No placement drives match these filters
          </p>
          <p className="text-[13.5px] text-muted-foreground">
            Clear your search or turn off filters to inspect all open campus
            drives.
          </p>
          {(search || eligibleOnly || employmentType) && (
            <div className="pt-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setEligibleOnly(false);
                  setEmploymentType("");
                }}
              >
                Show all drives
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left Master List */}
          <div className="lg:col-span-5 dossier-surface overflow-hidden divide-y divide-border lg:max-h-[calc(100vh-220px)] lg:overflow-y-auto">
            {visibleJobs.map((job) => {
              const active = selectedJob?.id === job.id;
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(job.id);
                    setExplainError(null);
                    if (window.innerWidth < 1024) {
                      setMobileDrawerOpen(true);
                    }
                  }}
                  className={cn(
                    "relative w-full px-5 py-4 text-left transition-colors focus-visible:outline-none focus-visible:bg-muted/60",
                    active ? "bg-primary/6" : "hover:bg-muted/45",
                  )}
                >
                  {active && (
                    <span className="hidden lg:block absolute inset-y-0 left-0 w-[3px] bg-primary" />
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium text-muted-foreground">
                        {job.company?.name ?? "Campus Partner"}
                      </div>
                      <div className="mt-0.5 text-[15px] font-semibold text-foreground leading-snug">
                        {job.title}
                      </div>
                      <div className="mt-1 text-[12.5px] text-muted-foreground">
                        {formatJobMode(job.employment_type, job.job_type)} ·{" "}
                        {job.location || "Remote / TBD"}
                      </div>
                    </div>
                    <InlineDataBar value={job.matchScore} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 font-mono text-[12.5px] tabular-nums">
                      <span className="font-semibold text-foreground">
                        {job.ctc ? `₹ ${job.ctc}` : "CTC TBD"}
                      </span>
                      <span className="text-muted-foreground">
                        Due {formatDate(job.application_deadline)}
                      </span>
                    </div>

                    {job.hasApplied && job.applicationStatus ? (
                      <StatusBadge status={job.applicationStatus} />
                    ) : job.eligible ? (
                      <StatusBadge status="APPROVED" labelOverride="Eligible" />
                    ) : (
                      <StatusBadge
                        status="REJECTED"
                        labelOverride="Ineligible"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Persistent Reading & Action Dossier (Desktop) */}
          <div className="hidden lg:block lg:col-span-7 dossier-surface p-7 sticky top-[76px] max-h-[calc(100vh-100px)] overflow-y-auto">
            {selectedJob && renderDossier(selectedJob)}
          </div>
        </div>
      )}

      {/* Mobile Detail Drawer */}
      <Dialog open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
        {selectedJob && (
          <DialogContent variant="drawer" className="lg:hidden">
            <DialogHeader className="sr-only">
              <DialogTitle>{selectedJob.title}</DialogTitle>
            </DialogHeader>
            {renderDossier(selectedJob)}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
