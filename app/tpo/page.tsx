"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress, Skeleton } from "@/components/ui/feedback";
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

type DrivePreview = {
  id: number;
  title: string;
  employment_type: string;
  ctc: string | null;
  application_deadline: string | null;
  company: { id: number; name: string } | null;
};

type OfferPreview = {
  id: number;
  role_offered: string;
  stipend: number | null;
  status: string;
  student: { full_name: string; roll_no: string; course_name: string } | null;
  job: { company: { name: string } | null } | null;
};

export default function TpoOverviewPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [drives, setDrives] = useState<DrivePreview[]>([]);
  const [offers, setOffers] = useState<OfferPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [statsData, drivesData, offersData] = await Promise.all([
          apiData<DashboardStats>("/api/dashboard/stats"),
          apiData<DrivePreview[]>("/api/jobs?isActive=true&limit=6"),
          apiData<OfferPreview[]>("/api/offers?limit=5"),
        ]);
        setStats(statsData);
        setDrives(drivesData);
        setOffers(offersData);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load placement overview.",
        );
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const placementRate =
    stats && stats.approvedStudents > 0
      ? Math.round((stats.studentsPlaced / stats.approvedStudents) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Campus Placement Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Executive read-only summary of ongoing drives, student readiness,
            and placement outcomes.
          </p>
        </div>
        <Link href="/tpo/offers">
          <Button variant="outline" size="sm">
            View outcomes &amp; export CSV
            <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
          <span>{error}</span>
        </div>
      )}

      {/* Unified Hairline KPI Strip */}
      {loading || !stats ? (
        <Skeleton className="h-24 w-full rounded-xl" />
      ) : (
        <>
          <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            <div className="p-5">
              <div className="text-xs text-muted-foreground">
                Placement rate
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
                {placementRate}%
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {stats.studentsPlaced} of {stats.approvedStudents} eligible
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-muted-foreground">Active drives</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
                {stats.activeJobs}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {stats.totalCompanies} partner companies
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-muted-foreground">
                Student cohort
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
                {stats.totalStudents}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {stats.pendingApprovals} pending PC review
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-muted-foreground">
                Applications &amp; offers
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
                {stats.totalApplications}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {stats.pendingOffers} pending offer response(s)
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Cohort placement progress</span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {stats.studentsPlaced} / {stats.approvedStudents} approved
                students placed
              </span>
            </div>
            <Progress value={placementRate} className="h-2" />
          </div>
        </>
      )}

      {/* Active Drives Table */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold">Active placement drives</h2>
            <p className="text-xs text-muted-foreground">
              Open campus roles currently accepting student applications.
            </p>
          </div>
          <Link
            href="/tpo/drives"
            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline"
          >
            All drives <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : drives.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            No active drives at the moment.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role &amp; Company</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>CTC / Stipend</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {drives.map((drive) => (
                <TableRow key={drive.id}>
                  <TableCell>
                    <div className="font-medium">{drive.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {drive.company?.name ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={drive.employment_type} />
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {drive.ctc ? `₹ ${drive.ctc}` : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {formatDate(drive.application_deadline)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant="outline"
                      className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    >
                      Active
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Recent Offers Ledger */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold">Recent offers</h2>
            <p className="text-xs text-muted-foreground">
              Latest placement offers and acceptance statuses.
            </p>
          </div>
          <Link
            href="/tpo/offers"
            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline"
          >
            Full ledger <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        {loading ? (
          <div className="p-5 space-y-2.5">
            <Skeleton className="h-9 w-full" />
          </div>
        ) : offers.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No offers issued yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Company &amp; Role</TableHead>
                <TableHead>Monthly Pay</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offers.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <div className="font-medium">
                      {o.student?.full_name ?? "—"}
                    </div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {o.student?.roll_no ?? "—"} · {o.student?.course_name}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{o.role_offered}</div>
                    <div className="text-xs text-muted-foreground">
                      {o.job?.company?.name ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {o.stipend ? `₹ ${o.stipend.toLocaleString("en-IN")}` : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <StatusBadge status={o.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
