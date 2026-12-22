"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  is_active: boolean;
  company: { id: number; name: string } | null;
};

export default function TpoOverviewPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [drives, setDrives] = useState<DrivePreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [statsData, drivesData] = await Promise.all([
          apiData<DashboardStats>("/api/dashboard/stats"),
          apiData<DrivePreview[]>("/api/jobs?isActive=true&limit=6"),
        ]);
        setStats(statsData);
        setDrives(drivesData);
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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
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
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        </Link>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading || !stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-border bg-card shadow-none">
              <CardHeader className="pb-2">
                <CardDescription>Placement rate</CardDescription>
                <CardTitle className="font-mono text-3xl tabular-nums text-emerald-400">
                  {placementRate}%
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {stats.studentsPlaced} placed out of {stats.approvedStudents}{" "}
                eligible students
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-none">
              <CardHeader className="pb-2">
                <CardDescription>Active drives</CardDescription>
                <CardTitle className="font-mono text-3xl tabular-nums">
                  {stats.activeJobs}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {stats.totalCompanies} participating companies
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-none">
              <CardHeader className="pb-2">
                <CardDescription>Student cohort</CardDescription>
                <CardTitle className="font-mono text-3xl tabular-nums">
                  {stats.totalStudents}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {stats.pendingApprovals} waiting in PC approval queue
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-none">
              <CardHeader className="pb-2">
                <CardDescription>Applications &amp; offers</CardDescription>
                <CardTitle className="font-mono text-3xl tabular-nums">
                  {stats.totalApplications}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {stats.pendingOffers} pending offer response(s)
              </CardContent>
            </Card>
          </div>

          <Card className="border-border bg-card shadow-none">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Cohort placement progress</span>
                <span className="font-mono text-muted-foreground">
                  {stats.studentsPlaced} / {stats.approvedStudents} students
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <Progress value={placementRate} className="h-2.5" />
            </CardContent>
          </Card>
        </>
      )}

      {/* Active Drives Snapshot */}
      <Card className="border-border bg-card shadow-none overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Active placement drives</CardTitle>
            <CardDescription>
              Currently open campus roles managed by the Placement Cell.
            </CardDescription>
          </div>
          <Link href="/tpo/drives">
            <Button variant="ghost" size="sm">
              See all drives
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>

        {loading ? (
          <CardContent className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        ) : drives.length === 0 ? (
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No active drives at the moment.
          </CardContent>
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
      </Card>
    </div>
  );
}
