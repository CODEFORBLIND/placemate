"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, FileText, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/feedback";
import { StatusBadge, ScoreValue } from "@/components/status-badges";
import { apiData, ApiError, openStudentResume } from "@/lib/client-api";

type StudentDirectoryRow = {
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

export default function PcStudentsPage() {
  const [students, setStudents] = useState<StudentDirectoryRow[]>([]);
  const [search, setSearch] = useState("");
  const [course, setCourse] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Student Directory
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Monitor student readiness, ATS resume scores, assessment categories,
          and placement outcomes.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name or roll number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-background"
          />
        </div>
        <div className="w-36">
          <NativeSelect
            aria-label="Course"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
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
          >
            <option value="">All statuses</option>
            <option value="APPROVED">Approved</option>
            <option value="PENDING_APPROVAL">Pending approval</option>
            <option value="DRAFT">Draft</option>
          </NativeSelect>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Card className="border-border bg-card shadow-none overflow-hidden">
        {loading ? (
          <CardContent className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        ) : students.length === 0 ? (
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No students match the selected filters.
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Course &amp; Roll</TableHead>
                <TableHead>CGPA / BL</TableHead>
                <TableHead>ATS Score</TableHead>
                <TableHead>Assessment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Resume</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium text-foreground">
                      {s.full_name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {s.email ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{s.course_name}</div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {s.roll_no}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {s.cgpa ?? "—"} / {s.active_backlogs}
                  </TableCell>
                  <TableCell>
                    <ScoreValue value={s.atsScore} />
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
                        variant="ghost"
                        className="text-primary"
                        onClick={() => openStudentResume(s.id)}
                      >
                        <FileText className="mr-1 h-3.5 w-3.5" />
                        PDF
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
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
