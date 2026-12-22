"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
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
          "/api/students?profileStatus=PENDING_APPROVAL&limit=5",
        ),
        apiData<RecentApp[]>("/api/applications?limit=5"),
      ]);
      setStats(statsData);
      setPending(pendingData);
      setRecentApps(appsData);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load dashboard overview.",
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
      setNotice(`Approved ${student.full_name} (${student.roll_no}).`);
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
    <div className="space-y-8">
      {/* Page Title & Primary Job Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight leading-tight">
            Operations
          </h1>
          <p className="mt-1.5 text-[15px] text-muted-foreground">
            {stats
              ? `${stats.pendingApprovals} profile${stats.pendingApprovals === 1 ? "" : "s"} waiting for review · ${stats.activeJobs} active drives · ${stats.studentsPlaced} placed (${placementPct}%)`
              : "Loading placement cell metrics..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="default"
            disabled={syncing}
            onClick={handleBackfillEmbeddings}
          >
            <RefreshCw
              className={`mr-1.5 h-4 w-4 ${syncing ? "animate-spin" : ""}`}
            />
            Update match scores
          </Button>
          <Link href="/pc/drives">
            <Button size="default">
              <Plus className="mr-1.5 h-4 w-4" />
              Post drive
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-[#4c202c] bg-[#261218] px-4 py-3 text-[14px] text-[#f47b92]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-md border border-[#193c28] bg-[#102419] px-4 py-3 text-[14px] text-[#45c47c]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Clickable Hairline KPI Strip */}
      {loading || !stats ? (
        <Skeleton className="h-[116px] w-full rounded-lg" />
      ) : (
        <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <Link
            href="/pc/approvals"
            className="group p-6 transition-colors hover:bg-[#16161a]"
          >
            <div className="flex items-center justify-between text-[13px] text-muted-foreground">
              <span>Pending approvals</span>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </div>
            <div
              className={`mt-2 text-[34px] font-semibold leading-none tabular-nums ${stats.pendingApprovals > 0 ? "text-[#e5a835]" : "text-foreground"}`}
            >
              {stats.pendingApprovals}
            </div>
            <div className="mt-2 text-[13px] text-muted-foreground tabular-nums">
              {stats.approvedStudents} of {stats.totalStudents} approved
            </div>
          </Link>

          <Link
            href="/pc/drives"
            className="group p-6 transition-colors hover:bg-[#16161a]"
          >
            <div className="flex items-center justify-between text-[13px] text-muted-foreground">
              <span>Active drives</span>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </div>
            <div className="mt-2 text-[34px] font-semibold leading-none tabular-nums text-foreground">
              {stats.activeJobs}
            </div>
            <div className="mt-2 text-[13px] text-muted-foreground tabular-nums">
              {stats.totalCompanies} partner companies
            </div>
          </Link>

          <Link
            href="/pc/applications"
            className="group p-6 transition-colors hover:bg-[#16161a]"
          >
            <div className="flex items-center justify-between text-[13px] text-muted-foreground">
              <span>Applications</span>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </div>
            <div className="mt-2 text-[34px] font-semibold leading-none tabular-nums">
              {stats.totalApplications}
            </div>
            <div className="mt-2 text-[13px] text-muted-foreground tabular-nums">
              {stats.pendingOffers} pending offer response
            </div>
          </Link>

          <Link
            href="/pc/offers"
            className="group p-6 transition-colors hover:bg-[#16161a]"
          >
            <div className="flex items-center justify-between text-[13px] text-muted-foreground">
              <span>Students placed</span>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </div>
            <div className="mt-2 text-[34px] font-semibold leading-none tabular-nums text-[#45c47c]">
              {stats.studentsPlaced}
            </div>
            <div className="mt-2 text-[13px] text-muted-foreground tabular-nums">
              {placementPct}% of eligible students
            </div>
          </Link>
        </div>
      )}

      {/* Actionable Two-Column Workbench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
        {/* Pending Approvals */}
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-[16px] font-semibold">Approval queue</h2>
            <Link
              href="/pc/approvals"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Open queue
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : pending.length === 0 ? (
            <div className="px-6 py-12 text-center text-[14px] text-muted-foreground">
              All submitted student profiles have been verified.
            </div>
          ) : (
            <div className="divide-y divide-[#1c1c23]">
              {pending.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-4 px-6 py-4 text-[14px] transition-colors hover:bg-[#161822]"
                >
                  <Link href="/pc/approvals" className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium text-foreground">
                      {s.full_name}
                    </div>
                    <div className="font-mono text-[13px] text-muted-foreground tabular-nums">
                      {s.roll_no} · {s.course_name} ·{" "}
                      {s.cgpa !== null ? `${s.cgpa} CGPA` : "No CGPA"}
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 shrink-0">
                    {s.resume_storage_path && (
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Open PDF resume"
                        onClick={() => openStudentResume(s.id)}
                      >
                        <FileText className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={actingId === `approve-${s.id}`}
                      onClick={() => handleQuickApprove(s)}
                    >
                      {actingId === `approve-${s.id}` ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="mr-1.5 h-3.5 w-3.5" />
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
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-[16px] font-semibold">Recent applications</h2>
            <Link
              href="/pc/applications"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Manage pipeline
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : recentApps.length === 0 ? (
            <div className="px-6 py-12 text-center text-[14px] text-muted-foreground">
              No student applications submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-[#1c1c23]">
              {recentApps.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-4 px-6 py-4 text-[14px] transition-colors hover:bg-[#161822]"
                >
                  <Link href="/pc/applications" className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium text-foreground">
                      {app.student?.full_name ?? "—"}
                    </div>
                    <div className="truncate text-[13px] text-muted-foreground">
                      {app.job?.title ?? "—"} · {app.job?.company?.name ?? "—"}{" "}
                      · {formatDate(app.applied_on)}
                    </div>
                  </Link>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={app.status} />
                    {app.status === "APPLIED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={actingId === `shortlist-${app.id}`}
                        onClick={() => handleQuickShortlist(app)}
                      >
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
