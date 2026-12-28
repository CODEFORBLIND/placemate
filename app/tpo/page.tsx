"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconArrowUpRight, IconDownload } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/feedback";
import { FormAlert } from "@/components/ui/form-feedback";
import {
  CohortProgressRow,
  PlacementFunnelChart,
} from "@/components/data-viz";
import {
  StatusBadge,
  formatDate,
  formatJobMode,
} from "@/components/status-badges";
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
  job_type: string;
  employment_type: string;
  ctc: string | null;
  application_deadline: string | null;
  company: { id: number; name: string } | null;
};

type OfferPreview = {
  id: number;
  role_offered: string;
  stipend: number | null;
  is_ppo?: boolean;
  joining_date?: string | null;
  status: string;
  offered_on: string;
  student: { full_name: string; roll_no: string; course_name: string } | null;
  job: { company: { name: string } | null } | null;
};

type CohortStudent = {
  id: number;
  course_name: string;
  atsScore: number | null;
  category: string;
  placementStatus: string;
};

export default function TpoOverviewPage() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [drives, setDrives] = useState<DrivePreview[]>([]);
  const [offers, setOffers] = useState<OfferPreview[]>([]);
  const [students, setStudents] = useState<CohortStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [statsData, drivesData, offersData, studentsData] =
          await Promise.all([
            apiData<DashboardStats>("/api/dashboard/stats"),
            apiData<DrivePreview[]>("/api/jobs?isActive=true&limit=6"),
            apiData<OfferPreview[]>("/api/offers?limit=100"),
            apiData<CohortStudent[]>("/api/students?limit=100").catch(() => []),
          ]);
        setStats(statsData);
        setDrives(drivesData);
        setOffers(offersData);
        setStudents(studentsData);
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

  const cohortStats = useMemo(() => {
    const compute = (course: "MCA" | "MSC") => {
      const group = students.filter((s) => s.course_name === course);
      const placed = group.filter((s) => s.placementStatus === "Placed").length;
      const scored = group.filter((s) => s.atsScore !== null);
      const avgAts =
        scored.length > 0
          ? Math.round(
              scored.reduce((sum, s) => sum + (s.atsScore ?? 0), 0) /
                scored.length,
            )
          : null;
      return { total: group.length, placed, avgAts };
    };

    const readiness = {
      Best: students.filter((s) => s.category === "Best").length,
      Average: students.filter((s) => s.category === "Average").length,
      Poor: students.filter((s) => s.category === "Poor").length,
      Unassessed: students.filter((s) => s.category === "Not assessed").length,
    };

    const stipends = offers
      .map((o) => o.stipend)
      .filter((v): v is number => typeof v === "number" && v > 0);
    const avgStipend =
      stipends.length > 0
        ? Math.round(stipends.reduce((a, b) => a + b, 0) / stipends.length)
        : null;

    return {
      mca: compute("MCA"),
      msc: compute("MSC"),
      readiness,
      avgStipend,
    };
  }, [students, offers]);

  const exportCsv = () => {
    const header = [
      "Student",
      "Roll No",
      "Course",
      "Company",
      "Role Offered",
      "Monthly Pay (INR)",
      "PPO",
      "Offered On",
      "Joining Date",
      "Status",
    ];
    const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = offers.map((o) =>
      [
        o.student?.full_name ?? "",
        o.student?.roll_no ?? "",
        o.student?.course_name ?? "",
        o.job?.company?.name ?? "",
        o.role_offered,
        o.stipend ? String(o.stipend) : "",
        o.is_ppo ? "Yes" : "No",
        o.offered_on,
        o.joining_date ?? "",
        o.status,
      ]
        .map(escape)
        .join(","),
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `placemate-offers-${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
            Seasonal placement ledger
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground tabular-nums">
            {stats
              ? `${placementRate}% of verified students placed · ${stats.activeJobs} active drives · ${stats.totalCompanies} hiring partners`
              : "Loading department metrics..."}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={loading || offers.length === 0}
          onClick={exportCsv}
        >
          <IconDownload className="h-4 w-4" />
          Export offers CSV
        </Button>
      </div>

      {error && <FormAlert type="error" message={error} />}

      {/* Executive KPI Strip */}
      {loading || !stats ? (
        <Skeleton className="h-[104px] w-full" />
      ) : (
        <div className="dossier-surface grid grid-cols-2 divide-y divide-border overflow-hidden lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <Link
            href="/tpo/offers"
            className="group block px-5 py-4 transition-colors hover:bg-muted/45"
          >
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>Placement rate</span>
              <IconArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
            </div>
            <div className="mt-1.5 font-mono text-[28px] font-semibold leading-none tabular-nums text-primary">
              {placementRate}%
            </div>
            <div className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
              {stats.studentsPlaced} of {stats.approvedStudents} verified
            </div>
          </Link>

          <Link
            href="/tpo/drives"
            className="group block px-5 py-4 transition-colors hover:bg-muted/45"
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
            href="/tpo/students"
            className="group block px-5 py-4 transition-colors hover:bg-muted/45"
          >
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>Cohort size</span>
              <IconArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
            </div>
            <div className="mt-1.5 font-mono text-[28px] font-semibold leading-none tabular-nums">
              {stats.totalStudents}
            </div>
            <div className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
              {stats.pendingApprovals} awaiting PC review
            </div>
          </Link>

          <Link
            href="/tpo/offers"
            className="group block px-5 py-4 transition-colors hover:bg-muted/45"
          >
            <div className="flex items-center justify-between text-[12.5px] text-muted-foreground">
              <span>Avg monthly pay</span>
              <IconArrowUpRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
            </div>
            <div className="mt-1.5 font-mono text-[26px] font-semibold leading-none tabular-nums">
              {cohortStats.avgStipend
                ? `₹${cohortStats.avgStipend.toLocaleString("en-IN")}`
                : "—"}
            </div>
            <div className="mt-1.5 text-[12px] text-muted-foreground tabular-nums">
              {stats.pendingOffers} pending offer response
            </div>
          </Link>
        </div>
      )}

      {/* Analytical Row: Conversion Funnel + Live MCA vs MSc Cohort Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-6 dossier-surface overflow-hidden">
          <div className="border-b border-border px-6 py-4">
            <h2 className="text-[15.5px] font-semibold">
              Seasonal conversion funnel
            </h2>
            <p className="text-[12.5px] text-muted-foreground">
              Stage-to-stage progression from registration to accepted offers.
            </p>
          </div>
          <div className="p-6">
            {loading || !stats ? (
              <div className="space-y-3">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : (
              <PlacementFunnelChart
                stages={[
                  { label: "Registered students", count: stats.totalStudents },
                  { label: "Verified profiles", count: stats.approvedStudents },
                  {
                    label: "Applications submitted",
                    count: stats.totalApplications,
                  },
                  {
                    label: "Offers issued",
                    count: stats.studentsPlaced + stats.pendingOffers,
                  },
                  {
                    label: "Offers accepted (Placed)",
                    count: stats.studentsPlaced,
                    highlight: true,
                  },
                ]}
              />
            )}
          </div>
        </div>

        <div className="lg:col-span-6 dossier-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <div>
              <h2 className="text-[15.5px] font-semibold">
                Cohort breakdown (MCA vs MSc)
              </h2>
              <p className="text-[12.5px] text-muted-foreground">
                Placement progress and practice readiness across programs.
              </p>
            </div>
            <Link
              href="/tpo/students"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline"
            >
              Full roster
              <IconArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="p-6 space-y-6">
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  <CohortProgressRow
                    label="MCA Cohort"
                    placed={cohortStats.mca.placed}
                    total={cohortStats.mca.total}
                    meta={
                      cohortStats.mca.avgAts !== null
                        ? `Avg ATS ${cohortStats.mca.avgAts}%`
                        : undefined
                    }
                  />
                  <CohortProgressRow
                    label="MSc (CS) Cohort"
                    placed={cohortStats.msc.placed}
                    total={cohortStats.msc.total}
                    meta={
                      cohortStats.msc.avgAts !== null
                        ? `Avg ATS ${cohortStats.msc.avgAts}%`
                        : undefined
                    }
                  />
                </div>

                <div className="border-t border-border pt-5">
                  <div className="text-[12.5px] font-medium text-muted-foreground mb-3">
                    Practice readiness tiers
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-[6px] border border-border bg-muted/35 px-3 py-2.5">
                      <div className="text-[11.5px] text-muted-foreground">
                        Best
                      </div>
                      <div className="mt-0.5 font-mono text-[18px] font-semibold text-primary tabular-nums">
                        {cohortStats.readiness.Best}
                      </div>
                    </div>
                    <div className="rounded-[6px] border border-border bg-muted/35 px-3 py-2.5">
                      <div className="text-[11.5px] text-muted-foreground">
                        Average
                      </div>
                      <div className="mt-0.5 font-mono text-[18px] font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {cohortStats.readiness.Average}
                      </div>
                    </div>
                    <div className="rounded-[6px] border border-border bg-muted/35 px-3 py-2.5">
                      <div className="text-[11.5px] text-muted-foreground">
                        Needs prep
                      </div>
                      <div className="mt-0.5 font-mono text-[18px] font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
                        {cohortStats.readiness.Poor}
                      </div>
                    </div>
                    <div className="rounded-[6px] border border-border bg-muted/35 px-3 py-2.5">
                      <div className="text-[11.5px] text-muted-foreground">
                        Unassessed
                      </div>
                      <div className="mt-0.5 font-mono text-[18px] font-semibold text-muted-foreground tabular-nums">
                        {cohortStats.readiness.Unassessed}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Executive Tables: Active Drives & Recent Offers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-6 dossier-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-[15.5px] font-semibold">Open campus drives</h2>
            <Link
              href="/tpo/drives"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline"
            >
              View all
              <IconArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-5 space-y-2.5">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : drives.length === 0 ? (
            <div className="py-12 text-center text-[14px] text-muted-foreground">
              No active drives right now.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role &amp; Company</TableHead>
                  <TableHead className="text-right">Package</TableHead>
                  <TableHead className="text-right">Deadline</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {drives.map((drive) => (
                  <TableRow
                    key={drive.id}
                    onClick={() => router.push("/tpo/drives")}
                    className="cursor-pointer"
                  >
                    <TableCell>
                      <div className="text-[14px] font-semibold text-foreground">
                        {drive.title}
                      </div>
                      <div className="mt-0.5 text-[12px] text-muted-foreground">
                        {drive.company?.name ?? "—"} ·{" "}
                        {formatJobMode(drive.employment_type, drive.job_type)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-[13px] tabular-nums">
                      {drive.ctc ? `₹ ${drive.ctc}` : "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[12.5px] tabular-nums text-muted-foreground">
                      {formatDate(drive.application_deadline)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        <div className="lg:col-span-6 dossier-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-[15.5px] font-semibold">Recent offers</h2>
            <Link
              href="/tpo/offers"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline"
            >
              All offers
              <IconArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-5 space-y-2.5">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : offers.length === 0 ? (
            <div className="py-12 text-center text-[14px] text-muted-foreground">
              No offers issued yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Company &amp; Role</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {offers.slice(0, 6).map((o) => (
                  <TableRow
                    key={o.id}
                    onClick={() => router.push("/tpo/offers")}
                    className="cursor-pointer"
                  >
                    <TableCell>
                      <div className="text-[14px] font-semibold">
                        {o.student?.full_name ?? "—"}
                      </div>
                      <div className="mt-0.5 font-mono text-[12px] text-muted-foreground">
                        {o.student?.roll_no ?? "—"} · {o.student?.course_name}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-[14px]">{o.role_offered}</div>
                      <div className="mt-0.5 text-[12px] text-muted-foreground">
                        {o.job?.company?.name ?? "—"}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <StatusBadge
                        status={o.status}
                        labelOverride={
                          o.status === "REJECTED" ? "Declined" : undefined
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </div>
  );
}
