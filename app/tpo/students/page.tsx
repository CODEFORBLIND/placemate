"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, FileText, Search } from "lucide-react";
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

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight">
          Student readiness
        </h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Read-only list of students with academic eligibility, resume scores,
          quiz performance, and placement status.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name or roll number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-card"
          />
        </div>
        <div className="w-44">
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
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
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
                <TableHead className="text-right">Resume</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="text-[15px] font-medium">{s.full_name}</div>
                    <div className="mt-0.5 text-[13px] text-muted-foreground">
                      {s.email ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-[14px]">{s.course_name}</div>
                    <div className="mt-0.5 font-mono text-[13px] text-muted-foreground">
                      {s.roll_no}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-[14px] tabular-nums">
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
                        size="sm"
                        variant="ghost"
                        onClick={() => openStudentResume(s.id)}
                      >
                        <FileText className="mr-1.5 h-4 w-4" />
                        PDF
                      </Button>
                    ) : (
                      <span className="text-[13px] text-muted-foreground">—</span>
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
