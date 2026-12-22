"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Plus,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { apiData, apiRequest, ApiError } from "@/lib/client-api";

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

export default function PcOverviewPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiData<DashboardStats>("/api/dashboard/stats");
      setStats(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load dashboard stats.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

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
        `Vector sync complete: ${res.jobsEmbedded} job(s) and ${res.studentsEmbedded} student(s) embedded.`,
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
            Verify student profiles, publish drives, manage applications, and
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
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-1.5 h-4 w-4 text-primary" />
            )}
            Sync AI match vectors
          </Button>
          <Link href="/pc/drives">
            <Button size="sm">
              <Plus className="mr-1.5 h-4 w-4" />
              Post placement drive
            </Button>
          </Link>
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

      {/* KPI Grid */}
      {loading || !stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-border bg-card shadow-none">
            <CardHeader className="pb-2">
              <CardDescription>Pending approvals</CardDescription>
              <CardTitle className="font-mono text-3xl tabular-nums text-amber-300">
                {stats.pendingApprovals}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {stats.approvedStudents} of {stats.totalStudents} students approved
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-none">
            <CardHeader className="pb-2">
              <CardDescription>Active placement drives</CardDescription>
              <CardTitle className="font-mono text-3xl tabular-nums">
                {stats.activeJobs}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Across {stats.totalCompanies} partner companies
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-none">
            <CardHeader className="pb-2">
              <CardDescription>Total applications</CardDescription>
              <CardTitle className="font-mono text-3xl tabular-nums">
                {stats.totalApplications}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {stats.pendingOffers} offer(s) awaiting student response
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-none">
            <CardHeader className="pb-2">
              <CardDescription>Students placed</CardDescription>
              <CardTitle className="font-mono text-3xl tabular-nums text-emerald-400">
                {stats.studentsPlaced}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              {stats.approvedStudents > 0
                ? `${Math.round((stats.studentsPlaced / stats.approvedStudents) * 100)}% of approved cohort`
                : "No approved students yet"}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Action Shortcuts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link href="/pc/approvals" className="block">
          <Card className="h-full border-border bg-card shadow-none transition-colors hover:border-primary/40">
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-primary" />
                  Review Approval Queue
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </CardTitle>
              <CardDescription>
                Inspect newly submitted student profiles, open PDF resumes, and
                approve or request corrections.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/pc/drives" className="block">
          <Card className="h-full border-border bg-card shadow-none transition-colors hover:border-primary/40">
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>Manage Companies &amp; Drives</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </CardTitle>
              <CardDescription>
                Create new placement drives, toggle drive status, and inspect
                pgvector AI-matched candidate shortlists.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/pc/applications" className="block">
          <Card className="h-full border-border bg-card shadow-none transition-colors hover:border-primary/40">
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>Process Applications</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </CardTitle>
              <CardDescription>
                Shortlist applicants, advance candidates through interviews, and
                issue official offers.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </div>
  );
}
