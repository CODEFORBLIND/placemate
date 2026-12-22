"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, Eye, FileText, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/select";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/feedback";
import { InlineDataBar } from "@/components/data-viz";
import { StatusBadge, ScoreValue } from "@/components/status-badges";
import { apiData, ApiError, openStudentResume } from "@/lib/client-api";

type StudentDirectoryRow = {
  id: number;
  full_name: string;
  email: string | null;
  roll_no: string;
  contact_no: string | null;
  course_name: string;
  enrollment_year: number;
  graduation_year: number;
  cgpa: number | null;
  backlogs: number;
  active_backlogs: number;
  preferred_roles: string[] | null;
  resume_storage_path: string | null;
  atsScore: number | null;
  roleFitScore: number | null;
  category: string;
  placementStatus: string;
};

type PerformanceSummary = {
  total: number;
  averagePercent: number;
  highestPercent: number;
  latestPercent: number | null;
  level: string;
};

export default function PcStudentsPage() {
  const [students, setStudents] = useState<StudentDirectoryRow[]>([]);
  const [search, setSearch] = useState("");
  const [course, setCourse] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inspected, setInspected] = useState<StudentDirectoryRow | null>(null);
  const [perf, setPerf] = useState<PerformanceSummary | null>(null);
  const [loadingPerf, setLoadingPerf] = useState(false);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (course) params.set("courseName", course);
      if (status) params.set("profileStatus", status);
      const data = await apiData<StudentDirectoryRow[]>(
        `/api/students?${params.toString()}`,
      );
      setStudents(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load students.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, course, status]);

  useEffect(() => {
    const timer = setTimeout(fetchStudents, 200);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  const handleInspect = async (student: StudentDirectoryRow) => {
    setInspected(student);
    setPerf(null);
    setLoadingPerf(true);
    try {
      const data = await apiData<PerformanceSummary>(
        `/api/assessments/performance?studentId=${student.id}`,
      );
      setPerf(data);
    } catch {
      /* optional */
    } finally {
      setLoadingPerf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight leading-tight">
          Student directory
        </h1>
        <p className="mt-1.5 text-[15px] text-muted-foreground">
          Click any student row to inspect full profile details, ATS scores, and
          assessment readiness.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name or roll number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-card"
          />
        </div>
        <div className="w-36">
          <NativeSelect
            aria-label="Course"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            className="bg-card"
          >
            <option value="">All courses</option>
            <option value="MCA">MCA</option>
            <option value="MSC">MSc</option>
          </NativeSelect>
        </div>
        <div className="w-44">
          <NativeSelect
            aria-label="Profile status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="bg-card"
          >
            <option value="">All statuses</option>
            <option value="APPROVED">Approved</option>
            <option value="PENDING_APPROVAL">Pending approval</option>
            <option value="DRAFT">Draft</option>
          </NativeSelect>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
          <span>{error}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {loading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : students.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No students match the selected filters.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Course &amp; Roll</TableHead>
                <TableHead className="text-right">CGPA / BL</TableHead>
                <TableHead className="text-right">ATS Score</TableHead>
                <TableHead>Assessment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((s) => (
                <TableRow
                  key={s.id}
                  className="cursor-pointer"
                  onClick={() => handleInspect(s)}
                >
                  <TableCell>
                    <div className="text-[15px] font-medium text-foreground">
                      {s.full_name}
                    </div>
                    <div className="text-[13px] text-muted-foreground">
                      {s.email ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-[14px]">{s.course_name}</div>
                    <div className="font-mono text-[13px] text-muted-foreground">
                      {s.roll_no}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-[13px] tabular-nums">
                    {s.cgpa ?? "—"} / {s.active_backlogs}
                  </TableCell>
                  <TableCell className="text-right">
                    <InlineDataBar value={s.atsScore} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.category} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.placementStatus} />
                  </TableCell>
                  <TableCell
                    className="text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleInspect(s)}
                      >
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                        Inspect
                      </Button>
                      {s.resume_storage_path && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openStudentResume(s.id)}
                        >
                          <FileText className="mr-1.5 h-3.5 w-3.5" />
                          PDF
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

      {/* Inspect Student Dialog */}
      <Dialog
        open={Boolean(inspected)}
        onOpenChange={(open) => {
          if (!open) setInspected(null);
        }}
      >
        {inspected && (
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{inspected.full_name}</DialogTitle>
              <DialogDescription>
                {inspected.email ?? "—"} · {inspected.roll_no} ·{" "}
                {inspected.course_name} ({inspected.enrollment_year}–
                {inspected.graduation_year})
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-background/60 p-3.5 text-xs">
                <div>
                  <span className="text-muted-foreground block">CGPA</span>
                  <span className="font-mono text-sm font-medium">
                    {inspected.cgpa ?? "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Backlogs</span>
                  <span className="font-mono text-sm">
                    {inspected.active_backlogs} active / {inspected.backlogs}{" "}
                    total
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">ATS Score</span>
                  <ScoreValue value={inspected.atsScore} className="text-sm" />
                </div>
                <div>
                  <span className="text-muted-foreground block">Role Fit</span>
                  <ScoreValue
                    value={inspected.roleFitScore}
                    className="text-sm"
                  />
                </div>
              </div>

              {inspected.preferred_roles &&
                inspected.preferred_roles.length > 0 && (
                  <div>
                    <div className="text-xs text-muted-foreground mb-1.5">
                      Preferred roles
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {inspected.preferred_roles.map((r) => (
                        <Badge key={r} variant="secondary" className="text-xs">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

              <div className="rounded-lg border border-border bg-background/60 p-3.5 space-y-1.5 text-xs">
                <div className="font-medium text-foreground">
                  AI Tutor Assessment Summary
                </div>
                {loadingPerf ? (
                  <Skeleton className="h-5 w-48" />
                ) : perf && perf.total > 0 ? (
                  <div className="flex flex-wrap gap-4 text-muted-foreground">
                    <span>
                      Completed:{" "}
                      <strong className="font-mono text-foreground">
                        {perf.total}
                      </strong>
                    </span>
                    <span>
                      Average:{" "}
                      <ScoreValue value={perf.averagePercent} />
                    </span>
                    <span>
                      Highest:{" "}
                      <ScoreValue value={perf.highestPercent} />
                    </span>
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    No completed practice assessments yet.
                  </p>
                )}
              </div>

              {inspected.resume_storage_path && (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => openStudentResume(inspected.id)}
                >
                  <FileText className="mr-2 h-4 w-4" />
                  Open stored PDF resume
                </Button>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
