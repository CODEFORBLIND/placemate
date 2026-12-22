"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import { StatusBadge, formatDate } from "@/components/status-badges";
import { apiData, ApiError } from "@/lib/client-api";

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
        `Vector sync complete: ${res.jobsEmbedded} drive(s) and ${res.studentsEmbedded} student(s) embedded.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not synchronize embeddings.",
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Placement Cell Operations
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Verify student profiles, publish drives, manage applicants, and
            issue offers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            disabled={syncing}
            onClick={handleBackfillEmbeddings}
          >
            {syncing ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="mr-1.5 h-3.5 w-3.5 text-blue-400" />
            )}
            Sync AI vectors
          </Button>
          <Link href="/pc/drives">
            <Button size="sm">
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Post placement drive
            </Button>
          </Link>
        </div>
      </div>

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

      {/* Unified Hairline KPI Strip */}
      {loading || !stats ? (
        <Skeleton className="h-24 w-full rounded-xl" />
      ) : (
        <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <div className="p-5">
            <div className="text-xs text-muted-foreground">
              Pending approvals
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-300">
              {stats.pendingApprovals}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {stats.approvedStudents} of {stats.totalStudents} approved
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs text-muted-foreground">
              Active placement drives
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {stats.activeJobs}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              Across {stats.totalCompanies} partner companies
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs text-muted-foreground">
              Total applications
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {stats.totalApplications}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {stats.pendingOffers} pending offer response(s)
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs text-muted-foreground">Students placed</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
              {stats.studentsPlaced}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {stats.approvedStudents > 0
                ? `${Math.round((stats.studentsPlaced / stats.approvedStudents) * 100)}% of approved cohort`
                : "No approved students yet"}
            </div>
          </div>
        </div>
      )}

      {/* Live Operational Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending Approvals Preview */}
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h2 className="text-sm font-semibold">Pending approvals</h2>
            <Link
              href="/pc/approvals"
              className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline"
            >
              Open queue <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {loading ? (
            <div className="p-5 space-y-2.5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : pending.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-muted-foreground">
              No student profiles awaiting verification.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {pending.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between px-5 py-3 text-sm"
                >
                  <div>
                    <div className="font-medium text-foreground">
                      {s.full_name}
                    </div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {s.roll_no} · {s.course_name} ·{" "}
                      {s.cgpa !== null ? `${s.cgpa} CGPA` : "No CGPA"}
                    </div>
                  </div>
                  <Link href="/pc/approvals">
                    <Button size="xs" variant="outline">
                      Review
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Applications Preview */}
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h2 className="text-sm font-semibold">Recent applications</h2>
            <Link
              href="/pc/applications"
              className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline"
            >
              Manage pipeline <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {loading ? (
            <div className="p-5 space-y-2.5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : recentApps.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-muted-foreground">
              No applications submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentApps.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">
                      {app.student?.full_name ?? "—"}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {app.job?.title ?? "—"} · {app.job?.company?.name ?? "—"} ·{" "}
                      {formatDate(app.applied_on)}
                    </div>
                  </div>
                  <StatusBadge status={app.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
