"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  IconArrowUpRight,
  IconCancel,
  IconCheck,
  IconCheckCircle,
  IconFile,
  IconLoader,
  IconSearch,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/feedback";
import {
  FieldError,
  FormAlert,
  fieldErrorClass,
} from "@/components/ui/form-feedback";
import { StatusBadge } from "@/components/status-badges";
import {
  apiData,
  apiRequest,
  ApiError,
  openStudentResume,
} from "@/lib/client-api";
import {
  extractApiErrors,
  validateForm,
  type FieldErrors,
} from "@/lib/form-validation";
import { reviewProfileSchema } from "@/schemas/student.schema";
import { cn } from "@/lib/utils";

type PendingStudent = {
  id: number;
  full_name: string;
  email: string | null;
  roll_no: string;
  contact_no?: string | null;
  course_name: string;
  enrollment_year: number;
  graduation_year: number;
  cgpa: number | null;
  backlogs: number;
  active_backlogs: number;
  preferred_roles?: string[] | null;
  resume_storage_path: string | null;
};

export default function PcApprovalsPage() {
  const [students, setStudents] = useState<PendingStudent[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [acting, setActing] = useState<"approve" | "draft" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [remark, setRemark] = useState("");
  const [remarkErrors, setRemarkErrors] = useState<FieldErrors>({});

  const fetchPending = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        profileStatus: "PENDING_APPROVAL",
        limit: "100",
      });
      if (search.trim()) params.set("search", search.trim());
      const data = await apiData<PendingStudent[]>(
        `/api/students?${params.toString()}`,
      );
      setStudents(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load approval queue.",
      );
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(fetchPending, 200);
    return () => clearTimeout(timer);
  }, [fetchPending]);

  const selectedStudent = useMemo(() => {
    if (students.length === 0) return null;
    return students.find((s) => s.id === selectedId) ?? students[0];
  }, [students, selectedId]);

  const selectedIndex = useMemo(() => {
    if (!selectedStudent) return -1;
    return students.findIndex((s) => s.id === selectedStudent.id);
  }, [students, selectedStudent]);

  // Keyboard navigation (J / ArrowDown for next, K / ArrowUp for previous)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (students.length === 0) return;

      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const nextIdx = Math.min(students.length - 1, selectedIndex + 1);
        setSelectedId(students[nextIdx].id);
        setRemark("");
        setRemarkErrors({});
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const prevIdx = Math.max(0, selectedIndex - 1);
        setSelectedId(students[prevIdx].id);
        setRemark("");
        setRemarkErrors({});
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [students, selectedIndex]);

  const handleApprove = async (student: PendingStudent) => {
    setActing("approve");
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/students/${student.id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision: "APPROVED" }),
      });
      setNotice(
        `Verified ${student.full_name} (${student.roll_no}) — confirmation email sent.`,
      );
      setRemark("");
      setRemarkErrors({});
      await fetchPending();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not approve student.",
      );
    } finally {
      setActing(null);
    }
  };

  const handleSendBack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    setError(null);
    setNotice(null);

    const check = validateForm(reviewProfileSchema, {
      decision: "DRAFT",
      remark: remark.trim(),
    });
    if (!check.ok) {
      setRemarkErrors(check.errors);
      return;
    }

    setRemarkErrors({});
    setActing("draft");
    try {
      await apiRequest(`/api/students/${selectedStudent.id}/review`, {
        method: "POST",
        body: JSON.stringify(check.data),
      });
      setNotice(
        `Returned ${selectedStudent.full_name} to draft with feedback email.`,
      );
      setRemark("");
      await fetchPending();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setRemarkErrors(parsed.fieldErrors);
      setError(parsed.message);
    } finally {
      setActing(null);
    }
  };

  const handleViewResume = async (studentId: number) => {
    setError(null);
    try {
      await openStudentResume(studentId);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not open student resume PDF.",
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
            Profile verification desk
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Inspect academic records, open resumes, and verify or request
            changes inline without leaving the queue.
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <IconSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filter by student name or roll no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {error && <FormAlert type="error" message={error} />}
      {notice && <FormAlert type="success" message={notice} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
          <div className="lg:col-span-7">
            <Skeleton className="h-[440px] w-full" />
          </div>
        </div>
      ) : students.length === 0 ? (
        <div className="dossier-surface flex flex-col items-center justify-center py-16 text-center px-5 space-y-2">
          <IconCheckCircle className="h-7 w-7 text-primary" />
          <p className="text-[16px] font-semibold">Verification queue is clear</p>
          <p className="text-[13.5px] text-muted-foreground">
            Every submitted student profile has been reviewed.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left Pending Queue */}
          <div className="lg:col-span-5 dossier-surface overflow-hidden flex flex-col">
            <div className="flex items-center justify-between border-b border-border bg-muted/45 px-4 py-3 text-[12.5px] text-muted-foreground">
              <span className="font-medium text-foreground">
                {students.length} pending review
              </span>
              <span className="hidden lg:inline font-mono text-[11.5px]">
                J / K to navigate
              </span>
            </div>

            <div className="divide-y divide-border max-h-[calc(100vh-260px)] overflow-y-auto">
              {students.map((s) => {
                const active = selectedStudent?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(s.id);
                      setRemark("");
                      setRemarkErrors({});
                    }}
                    className={cn(
                      "relative w-full px-5 py-4 text-left transition-colors",
                      active ? "bg-primary/6" : "hover:bg-muted/45",
                    )}
                  >
                    {active && (
                      <span className="absolute inset-y-0 left-0 w-[3px] bg-primary" />
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-[14.5px] font-semibold text-foreground">
                          {s.full_name}
                        </div>
                        <div className="mt-0.5 truncate text-[12.5px] text-muted-foreground">
                          {s.email ?? "—"}
                        </div>
                      </div>
                      <span className="font-mono text-[12.5px] font-semibold text-foreground shrink-0">
                        {s.cgpa !== null ? `${s.cgpa} CGPA` : "No CGPA"}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between font-mono text-[12px] text-muted-foreground">
                      <span>
                        {s.course_name} · {s.roll_no}
                      </span>
                      <span>
                        {s.active_backlogs} active / {s.backlogs} total BL
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Live Verification Dossier */}
          {selectedStudent && (
            <div className="lg:col-span-7 dossier-surface p-6 sm:p-7 space-y-6 lg:sticky lg:top-[76px]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-[22px] font-semibold tracking-tight">
                      {selectedStudent.full_name}
                    </h2>
                    <StatusBadge status="PENDING_APPROVAL" />
                  </div>
                  <p className="text-[13.5px] text-muted-foreground">
                    {selectedStudent.email ?? "No email"} ·{" "}
                    <span className="font-mono">{selectedStudent.roll_no}</span>
                  </p>
                </div>

                <Button
                  size="lg"
                  disabled={acting !== null}
                  onClick={() => handleApprove(selectedStudent)}
                >
                  {acting === "approve" ? (
                    <IconLoader className="h-4 w-4 animate-spin" />
                  ) : (
                    <IconCheck className="h-4 w-4" />
                  )}
                  Verify &amp; approve
                </Button>
              </div>

              {/* Academic Snapshot */}
              <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-[7px] border border-border bg-muted/35 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-4 py-3">
                  <div className="text-[11.5px] text-muted-foreground">
                    Program
                  </div>
                  <div className="mt-1 font-mono text-[14px] font-semibold">
                    {selectedStudent.course_name}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11.5px] text-muted-foreground">
                    Batch
                  </div>
                  <div className="mt-1 font-mono text-[14px] font-semibold">
                    {selectedStudent.enrollment_year}–
                    {selectedStudent.graduation_year}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11.5px] text-muted-foreground">
                    CGPA
                  </div>
                  <div className="mt-1 font-mono text-[15px] font-semibold text-primary">
                    {selectedStudent.cgpa ?? "—"}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-[11.5px] text-muted-foreground">
                    Backlogs
                  </div>
                  <div className="mt-1 font-mono text-[14px] font-semibold">
                    {selectedStudent.active_backlogs} active /{" "}
                    {selectedStudent.backlogs} total
                  </div>
                </div>
              </div>

              {/* Preferred roles if present */}
              {selectedStudent.preferred_roles &&
                selectedStudent.preferred_roles.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[12.5px] font-medium text-muted-foreground">
                      Preferred roles
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedStudent.preferred_roles.map((r) => (
                        <Badge key={r} variant="secondary">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

              {/* Resume inspection bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[7px] border border-border bg-muted/35 px-4 py-3.5">
                <div className="flex items-center gap-2.5 text-[14px]">
                  <IconFile className="h-4 w-4 text-primary" />
                  <span className="font-medium">
                    {selectedStudent.resume_storage_path
                      ? "Uploaded resume PDF ready for inspection"
                      : "No resume PDF uploaded"}
                  </span>
                </div>
                {selectedStudent.resume_storage_path && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleViewResume(selectedStudent.id)}
                  >
                    Open PDF
                    <IconArrowUpRight className="h-4 w-4" />
                  </Button>
                )}
              </div>

              {/* Inline Request Changes Composer (no modal popup needed!) */}
              <form
                onSubmit={handleSendBack}
                noValidate
                className="space-y-3 border-t border-border pt-5"
              >
                <div>
                  <Label htmlFor="inline-remark">
                    Need corrections? Send back to draft with a note
                  </Label>
                  <Textarea
                    id="inline-remark"
                    rows={3}
                    placeholder="Example: Please update your CGPA to match the semester 3 marksheet and re-upload your resume PDF."
                    value={remark}
                    onChange={(e) => {
                      setRemark(e.target.value);
                      setRemarkErrors({});
                    }}
                    aria-invalid={Boolean(remarkErrors.remark)}
                    className={`mt-1.5 ${fieldErrorClass(remarkErrors.remark)}`}
                  />
                  <FieldError message={remarkErrors.remark} />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] text-muted-foreground">
                    Student receives your note by email immediately.
                  </span>
                  <Button
                    type="submit"
                    variant="destructive"
                    size="sm"
                    disabled={acting !== null}
                  >
                    {acting === "draft" ? (
                      <IconLoader className="h-4 w-4 animate-spin" />
                    ) : (
                      <IconCancel className="h-4 w-4" />
                    )}
                    Request changes
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
