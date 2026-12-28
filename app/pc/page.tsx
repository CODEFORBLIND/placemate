"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  IconArrowUpRight,
  IconCheck,
  IconFile,
  IconLoader,
  IconPlus,
  IconRefresh,
  IconUserCheck,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import { FormAlert } from "@/components/ui/form-feedback";
import { StatusBadge, formatDate } from "@/components/status-badges";
import {
  apiData,
  apiRequest,
  ApiError,
  openStudentResume,
} from "@/lib/client-api";

type DashboardStats = {
  totalStudents: number;
  approvedStudents: number;
  pendingApprovals: number;
  activeJobs: number;
  totalCompanies: number;
  totalApplications: number;
  studentsPlaced: number;
  pendingOffers: number;
};

type PendingStudent = {
  id: number;
  full_name: string;
  roll_no: string;
  course_name: string;
  cgpa: number | null;
  resume_storage_path: string | null;
};

type RecentApp = {
  id: number;
  applied_on: string;
  status: string;
  student: { full_name: string; roll_no: string } | null;
  job: { title: string; company: { name: string } | null } | null;
};

export default function PcOverviewPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [pending, setPending] = useState<PendingStudent[]>([]);
  const [recentApps, setRecentApps] = useState<RecentApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsData, pendingData, appsData] = await Promise.all([
        apiData<DashboardStats>("/api/dashboard/stats"),
        apiData<PendingStudent[]>(
          "/api/students?profileStatus=PENDING_APPROVAL&limit=6",
        ),
        apiData<RecentApp[]>("/api/applications?limit=6"),
      ]);
      setStats(statsData);
      setPending(pendingData);
      setRecentApps(appsData);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load operations overview.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleQuickApprove = async (student: PendingStudent) => {
    setActingId(`approve-${student.id}`);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/students/${student.id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision: "APPROVED" }),
      });
      setNotice(
        `Verified ${student.full_name} (${student.roll_no}) and sent approval email.`,
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not approve student.",
      );
    } finally {
      setActingId(null);
    }
  };

  const handleQuickShortlist = async (app: RecentApp) => {
    setActingId(`shortlist-${app.id}`);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/applications/${app.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "SHORTLISTED" }),
      });
      setNotice(
        `Shortlisted ${app.student?.full_name ?? "applicant"} for ${app.job?.title ?? "drive"}.`,
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not update application.",
      );
    } finally {
      setActingId(null);
    }
  };

  const handleBackfillEmbeddings = async () => {
    setSyncing(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiData<{
        jobsEmbedded: number;
        studentsEmbedded: number;
      }>("/api/agents/matcher", {
        method: "POST",
        body: JSON.stringify({ backfill: true }),
      });
      setNotice(
        `Match scores refreshed for ${res.jobsEmbedded} drive(s) and ${res.studentsEmbedded} student(s).`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not refresh match scores.",
      );
    } finally {
      setSyncing(false);
    }
  };

  const placementPct =
    stats && stats.approvedStudents > 0
      ? Math.round((stats.studentsPlaced / stats.approvedStudents) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] leading-tight">
            Operations desk
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground tabular-nums">
            {stats
              ? `${stats.pendingApprovals} profile${stats.pendingApprovals === 1 ? "" : "s"} waiting for review · ${stats.activeJobs} active drives · ${stats.studentsPlaced} placed`
              : "Loading live placement metrics..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={syncing}
            onClick={handleBackfillEmbeddings}
          >
            <IconRefresh
              className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
            />
            Sync AI match scores
          </Button>
          <Link href="/pc/drives">
            <Button size="sm">
              <IconPlus className="h-4 w-4" />
              Post new drive
            </Button>
          </Link>
        </div>
      </div>

      {error && <FormAlert type="error" message={error} />}
      {notice && <FormAlert type="success" message={notice} />}

      {/* Seasonal Pulse Ledger */}
      {loading || !stats ? (
        <Skeleton className="h-[104px] w-full" />
      ) : (
        <div className="dossier-surface grid grid-cols-2 divide-y divide-border overflow-hidden lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <Link
            href="/pc/approvals"
            className="group px-5 py-4 transition-colors hover:bg-muted/45"
          >
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>Profiles to verify</span>
              <IconArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
            </div>
            <div className="mt-1.5 font-mono text-[28px] font-semibold leading-none tabular-nums text-amber-700 dark:text-amber-400">
              {stats.pendingApprovals}
            </div>
            <div className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
              {stats.approvedStudents} of {stats.totalStudents} verified
            </div>
          </Link>

          <Link
            href="/pc/drives"
            className="group px-5 py-4 transition-colors hover:bg-muted/45"
          >
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>Active drives</span>
              <IconArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
            </div>
            <div className="mt-1.5 font-mono text-[28px] font-semibold leading-none tabular-nums">
              {stats.activeJobs}
            </div>
            <div className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
              {stats.totalCompanies} partner companies
            </div>
          </Link>

          <Link
            href="/pc/applications"
            className="group px-5 py-4 transition-colors hover:bg-muted/45"
          >
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>Applications</span>
              <IconArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
            </div>
            <div className="mt-1.5 font-mono text-[28px] font-semibold leading-none tabular-nums">
              {stats.totalApplications}
            </div>
            <div className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
              {stats.pendingOffers} pending offer response
            </div>
          </Link>

          <Link
            href="/pc/offers"
            className="group px-5 py-4 transition-colors hover:bg-muted/45"
          >
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>Students placed</span>
              <IconArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
            </div>
            <div className="mt-1.5 font-mono text-[28px] font-semibold leading-none tabular-nums text-primary">
              {stats.studentsPlaced}
            </div>
            <div className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
              {placementPct}% of verified cohort
            </div>
          </Link>
        </div>
      )}

      {/* Two-Column Action Triage Desk */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
        {/* Pending Verifications */}
        <div className="dossier-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="text-[15.5px] font-semibold">
                Verification queue
              </h2>
              <p className="text-[12.5px] text-muted-foreground">
                Quick-verify profiles or open the full split verification desk.
              </p>
            </div>
            <Link
              href="/pc/approvals"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline shrink-0"
            >
              Open desk
              <IconArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : pending.length === 0 ? (
            <div className="px-6 py-14 text-center text-[14px] text-muted-foreground">
              All submitted student profiles are verified.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {pending.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/40"
                >
                  <Link href="/pc/approvals" className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-semibold text-foreground">
                      {s.full_name}
                    </div>
                    <div className="font-mono text-[12px] text-muted-foreground tabular-nums">
                      {s.roll_no} · {s.course_name} ·{" "}
                      {s.cgpa !== null ? `${s.cgpa} CGPA` : "No CGPA"}
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 shrink-0">
                    {s.resume_storage_path && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => openStudentResume(s.id)}
                      >
                        <IconFile className="h-3.5 w-3.5" />
                        Resume
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="positive"
                      disabled={actingId === `approve-${s.id}`}
                      onClick={() => handleQuickApprove(s)}
                    >
                      {actingId === `approve-${s.id}` ? (
                        <IconLoader className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <IconCheck className="h-3.5 w-3.5" />
                      )}
                      Approve
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Applications */}
        <div className="dossier-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="text-[15.5px] font-semibold">
                Incoming applications
              </h2>
              <p className="text-[12.5px] text-muted-foreground">
                Shortlist directly or manage by drive in the pipeline board.
              </p>
            </div>
            <Link
              href="/pc/applications"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline shrink-0"
            >
              Open pipeline
              <IconArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : recentApps.length === 0 ? (
            <div className="px-6 py-14 text-center text-[14px] text-muted-foreground">
              No student applications submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentApps.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/40"
                >
                  <Link href="/pc/applications" className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-semibold text-foreground">
                      {app.student?.full_name ?? "—"}
                    </div>
                    <div className="truncate text-[12.5px] text-muted-foreground">
                      {app.job?.title ?? "—"} · {app.job?.company?.name ?? "—"}{" "}
                      · {formatDate(app.applied_on)}
                    </div>
                  </Link>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={app.status} />
                    {app.status === "APPLIED" && (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={actingId === `shortlist-${app.id}`}
                        onClick={() => handleQuickShortlist(app)}
                      >
                        {actingId === `shortlist-${app.id}` ? (
                          <IconLoader className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <IconUserCheck className="h-3.5 w-3.5" />
                        )}
                        Shortlist
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
