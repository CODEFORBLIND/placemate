"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { IconFile, IconSearch } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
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
import { InlineDataBar } from "@/components/data-viz";
import { StatusBadge } from "@/components/status-badges";
import { apiData, ApiError, openStudentResume } from "@/lib/client-api";

type StudentRow = {
  id: number;
  full_name: string;
  email: string | null;
  roll_no: string;
  course_name: string;
  cgpa: number | null;
  active_backlogs: number;
  resume_storage_path: string | null;
  atsScore: number | null;
  category: string;
  placementStatus: string;
};

export default function TpoStudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [search, setSearch] = useState("");
  const [course, setCourse] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (search.trim()) params.set("search", search.trim());
      if (course) params.set("courseName", course);
      const data = await apiData<StudentRow[]>(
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
  }, [search, course]);

  useEffect(() => {
    const timer = setTimeout(fetchStudents, 200);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  const summary = useMemo(() => {
    const placed = students.filter((s) => s.placementStatus === "Placed").length;
    const scored = students.filter((s) => s.atsScore !== null);
    const avgAts =
      scored.length > 0
        ? Math.round(
            scored.reduce((acc, s) => acc + (s.atsScore ?? 0), 0) /
              scored.length,
          )
        : null;
    const bestTier = students.filter((s) => s.category === "Best").length;
    return { total: students.length, placed, avgAts, bestTier };
  }, [students]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
          Student readiness
        </h1>
        <p className="mt-1 text-[14px] text-muted-foreground">
          Monitor ATS scores, practice readiness tiers, and placement outcomes
          across MCA and MSc students.
        </p>
      </div>

      <div className="dossier-surface grid grid-cols-2 divide-y divide-border overflow-hidden sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="text-[12px] text-muted-foreground">In view</div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums">
            {loading ? "—" : summary.total}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[12px] text-muted-foreground">Placed</div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums text-primary">
            {loading ? "—" : summary.placed}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[12px] text-muted-foreground">
            Average ATS score
          </div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums">
            {loading
              ? "—"
              : summary.avgAts !== null
                ? `${summary.avgAts}%`
                : "—"}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[12px] text-muted-foreground">
            Top readiness tier
          </div>
          <div className="mt-1 font-mono text-[24px] font-semibold leading-none tabular-nums">
            {loading ? "—" : summary.bestTier}
          </div>
        </div>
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
        <div className="w-44">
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
      </div>

      {error && <FormAlert type="error" message={error} />}

      <div className="dossier-surface overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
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
                <TableHead className="text-right">Resume</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="text-[14.5px] font-semibold">
                      {s.full_name}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                      {s.email ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-[13.5px] font-medium">
                      {s.course_name}
                    </div>
                    <div className="mt-0.5 font-mono text-[12px] text-muted-foreground">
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
                  <TableCell className="text-right">
                    {s.resume_storage_path ? (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => openStudentResume(s.id)}
                      >
                        <IconFile className="h-3.5 w-3.5" />
                        Open PDF
                      </Button>
                    ) : (
                      <span className="text-[13px] text-muted-foreground">
                        —
                      </span>
                    )}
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
