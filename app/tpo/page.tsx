"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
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
import { PlacementFunnelChart } from "@/components/data-viz";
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
  status: string;
  offered_on: string;
  student: { full_name: string; roll_no: string; course_name: string } | null;
  job: { company: { name: string } | null } | null;
};

export default function TpoOverviewPage() {
  const router = useRouter();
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
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight">
            Placement overview
          </h1>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {stats
              ? `${placementRate}% of approved students placed · ${stats.activeJobs} active drives across ${stats.totalCompanies} partner companies`
              : "Loading departmental placement report..."}
          </p>
        </div>
        <Link href="/tpo/offers">
          <Button variant="outline">Offers ledger &amp; CSV export</Button>
        </Link>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-[#442029] bg-[#241216] px-4 py-3 text-[14px] text-[#f2788e]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Unified Hairline KPI Strip — every cell navigates to its detail ledger */}
      {loading || !stats ? (
        <Skeleton className="h-[112px] w-full rounded-lg" />
      ) : (
        <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border border-t-2 border-t-[#3b82f6] bg-card lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <Link
            href="/tpo/offers"
            className="block p-6 transition-colors hover:bg-[#191d28]"
          >
            <div className="text-[13px] font-medium text-muted-foreground">
              Placement rate
            </div>
            <div className="mt-1.5 text-[34px] font-medium leading-tight tabular-nums text-[#45c47c]">
              {placementRate}%
            </div>
            <div className="mt-1.5 text-[13px] text-muted-foreground tabular-nums">
              {stats.studentsPlaced} of {stats.approvedStudents} eligible
            </div>
          </Link>

          <Link
            href="/tpo/drives"
            className="block p-6 transition-colors hover:bg-[#191d28]"
          >
            <div className="text-[13px] font-medium text-muted-foreground">
              Active drives
            </div>
            <div className="mt-1.5 text-[34px] font-medium leading-tight tabular-nums text-[#60a5fa]">
              {stats.activeJobs}
            </div>
            <div className="mt-1.5 text-[13px] text-muted-foreground tabular-nums">
              {stats.totalCompanies} participating companies
            </div>
          </Link>

          <Link
            href="/tpo/students"
            className="block p-6 transition-colors hover:bg-[#191d28]"
          >
            <div className="text-[13px] font-medium text-muted-foreground">
              Registered cohort
            </div>
            <div className="mt-1.5 text-[34px] font-medium leading-tight tabular-nums">
              {stats.totalStudents}
            </div>
            <div className="mt-1.5 text-[13px] text-muted-foreground tabular-nums">
              {stats.pendingApprovals} awaiting PC approval
            </div>
          </Link>

          <Link
            href="/tpo/offers"
            className="block p-6 transition-colors hover:bg-[#191d28]"
          >
            <div className="text-[13px] font-medium text-muted-foreground">
              Applications
            </div>
            <div className="mt-1.5 text-[34px] font-medium leading-tight tabular-nums">
              {stats.totalApplications}
            </div>
            <div className="mt-1.5 text-[13px] text-muted-foreground tabular-nums">
              {stats.pendingOffers} pending offer response
            </div>
          </Link>
        </div>
      )}

      {/* Executive Row: Placement Funnel + Active Drives */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 rounded-lg border border-border border-t-2 border-t-[#3b82f6] bg-card">
          <div className="border-b border-border px-6 py-4">
            <h2 className="text-[16px] font-semibold">Placement funnel</h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              Cohort conversion from registration to accepted offers.
            </p>
          </div>
          <div className="p-6">
            {loading || !stats ? (
              <div className="space-y-3">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : (
              <PlacementFunnelChart
                stages={[
                  { label: "Registered students", count: stats.totalStudents },
                  { label: "PC approved", count: stats.approvedStudents },
                  { label: "Applications submitted", count: stats.totalApplications },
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

        <div className="lg:col-span-7 overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <div>
              <h2 className="text-[16px] font-semibold">Active drives</h2>
              <p className="text-[13px] text-muted-foreground mt-0.5">
                Currently open campus roles. Click a row to view all drives.
              </p>
            </div>
            <Link
              href="/tpo/drives"
              className="text-[13px] font-medium text-[#60a5fa] hover:text-[#93c5fd] transition-colors"
            >
              View all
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
                  <TableHead className="text-right">CTC / Stipend</TableHead>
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
                      <div className="text-[15px] font-medium text-foreground">
                        {drive.title}
                      </div>
                      <div className="mt-0.5 text-[13px] text-muted-foreground">
                        {drive.company?.name ?? "—"} ·{" "}
                        {formatJobMode(drive.employment_type, drive.job_type)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-[14px] tabular-nums">
                      {drive.ctc ? `₹ ${drive.ctc}` : "—"}
                    </TableCell>
                    <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                      {formatDate(drive.application_deadline)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      {/* Recent Offers Ledger */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-[16px] font-semibold">Recent offers</h2>
          <Link
            href="/tpo/offers"
            className="text-[13px] font-medium text-[#60a5fa] hover:text-[#93c5fd] transition-colors"
          >
            Full ledger
          </Link>
        </div>

        {loading ? (
          <div className="p-5 space-y-2.5">
            <Skeleton className="h-10 w-full" />
          </div>
        ) : offers.length === 0 ? (
          <div className="py-10 text-center text-[14px] text-muted-foreground">
            No offers issued yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Company &amp; Role</TableHead>
                <TableHead className="text-right">Monthly pay</TableHead>
                <TableHead className="text-right">Offered on</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offers.map((o) => (
                <TableRow
                  key={o.id}
                  onClick={() => router.push("/tpo/offers")}
                  className="cursor-pointer"
                >
                  <TableCell>
                    <div className="text-[15px] font-medium">
                      {o.student?.full_name ?? "—"}
                    </div>
                    <div className="mt-0.5 font-mono text-[13px] text-muted-foreground">
                      {o.student?.roll_no ?? "—"} · {o.student?.course_name}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-[15px]">{o.role_offered}</div>
                    <div className="mt-0.5 text-[13px] text-muted-foreground">
                      {o.job?.company?.name ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-[14px] tabular-nums">
                    {o.stipend ? `₹ ${o.stipend.toLocaleString("en-IN")}` : "—"}
                  </TableCell>
                  <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                    {formatDate(o.offered_on)}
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
