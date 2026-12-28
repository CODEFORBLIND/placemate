"use client";

import React, { useCallback, useEffect, useState } from "react";
import { IconEye, IconFile, IconSearch } from "@/components/icons";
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
import { FormAlert } from "@/components/ui/form-feedback";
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
        <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
          Student directory
        </h1>
        <p className="mt-1 text-[14px] text-muted-foreground">
          Inspect MCA and MSc profiles, ATS diagnostics, practice performance,
          and stored resumes.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <IconSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by student name or roll number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="w-40">
          <NativeSelect
            aria-label="Course"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
          >
            <option value="">All programs</option>
            <option value="MCA">MCA</option>
            <option value="MSC">MSc</option>
          </NativeSelect>
        </div>
        <div className="w-44">
          <NativeSelect
            aria-label="Profile status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="APPROVED">Verified</option>
            <option value="PENDING_APPROVAL">Under review</option>
            <option value="DRAFT">Draft</option>
          </NativeSelect>
        </div>
      </div>

      {error && <FormAlert type="error" message={error} />}

      <div className="dossier-surface overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : students.length === 0 ? (
          <div className="py-14 text-center text-[14px] text-muted-foreground">
            No students match the selected filters.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Program &amp; Roll</TableHead>
                <TableHead className="text-right">CGPA / BL</TableHead>
                <TableHead className="text-right">ATS score</TableHead>
                <TableHead>Practice</TableHead>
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
                    <div className="text-[14.5px] font-semibold text-foreground">
                      {s.full_name}
                    </div>
                    <div className="text-[12.5px] text-muted-foreground">
                      {s.email ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-[13.5px] font-medium">
                      {s.course_name}
                    </div>
                    <div className="font-mono text-[12px] text-muted-foreground">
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
                        size="xs"
                        variant="outline"
                        onClick={() => handleInspect(s)}
                      >
                        <IconEye className="h-3.5 w-3.5" />
                        Dossier
                      </Button>
                      {s.resume_storage_path && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => openStudentResume(s.id)}
                        >
                          <IconFile className="h-3.5 w-3.5" />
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

      {/* Inspect Student Slide-Over Drawer */}
      <Dialog
        open={Boolean(inspected)}
        onOpenChange={(open) => {
          if (!open) setInspected(null);
        }}
      >
        {inspected && (
          <DialogContent variant="drawer">
            <DialogHeader>
              <DialogTitle>{inspected.full_name}</DialogTitle>
              <DialogDescription>
                {inspected.email ?? "—"} · {inspected.roll_no} ·{" "}
                {inspected.course_name} ({inspected.enrollment_year}–
                {inspected.graduation_year})
              </DialogDescription>
            </DialogHeader>

            <div className="mt-6 space-y-5 text-[14px]">
              <div className="flex items-center gap-2">
                <StatusBadge status={inspected.placementStatus} />
                <StatusBadge status={inspected.category} />
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-[7px] border border-border bg-muted/35 p-4 text-[13px]">
                <div>
                  <span className="text-muted-foreground block text-[11.5px]">
                    CGPA
                  </span>
                  <span className="font-mono text-[15px] font-semibold">
                    {inspected.cgpa ?? "—"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11.5px]">
                    Backlogs
                  </span>
                  <span className="font-mono text-[14px]">
                    {inspected.active_backlogs} active / {inspected.backlogs}{" "}
                    total
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11.5px]">
                    ATS score
                  </span>
                  <ScoreValue
                    value={inspected.atsScore}
                    className="text-[15px]"
                  />
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11.5px]">
                    Role fit
                  </span>
                  <ScoreValue
                    value={inspected.roleFitScore}
                    className="text-[15px]"
                  />
                </div>
              </div>

              {inspected.preferred_roles &&
                inspected.preferred_roles.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[12.5px] font-medium text-muted-foreground">
                      Preferred roles
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {inspected.preferred_roles.map((r) => (
                        <Badge key={r} variant="secondary">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

              <div className="rounded-[7px] border border-border bg-muted/35 p-4 space-y-2 text-[13px]">
                <div className="font-semibold text-foreground">
                  Practice assessment performance
                </div>
                {loadingPerf ? (
                  <Skeleton className="h-5 w-48" />
                ) : perf && perf.total > 0 ? (
                  <div className="flex flex-wrap gap-5 text-muted-foreground">
                    <span>
                      Completed:{" "}
                      <strong className="font-mono text-foreground">
                        {perf.total}
                      </strong>
                    </span>
                    <span>
                      Average: <ScoreValue value={perf.averagePercent} />
                    </span>
                    <span>
                      Highest: <ScoreValue value={perf.highestPercent} />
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
                  variant="outline"
                  className="w-full"
                  onClick={() => openStudentResume(inspected.id)}
                >
                  <IconFile className="h-4 w-4" />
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
