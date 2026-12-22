"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/feedback";
import {
  apiData,
  apiRequest,
  ApiError,
  openStudentResume,
} from "@/lib/client-api";

type PendingStudent = {
  id: number;
  full_name: string;
  email: string | null;
  roll_no: string;
  course_name: string;
  enrollment_year: number;
  graduation_year: number;
  cgpa: number | null;
  backlogs: number;
  active_backlogs: number;
  resume_storage_path: string | null;
};

export default function PcApprovalsPage() {
  const [students, setStudents] = useState<PendingStudent[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<PendingStudent | null>(null);
  const [remark, setRemark] = useState("");

  const fetchPending = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        profileStatus: "PENDING_APPROVAL",
        limit: "50",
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

  const handleApprove = async (student: PendingStudent) => {
    setActingId(student.id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/students/${student.id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision: "APPROVED" }),
      });
      setNotice(`Approved ${student.full_name} (${student.roll_no}).`);
      await fetchPending();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not approve student.",
      );
    } finally {
      setActingId(null);
    }
  };

  const handleSendBack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setActingId(rejectTarget.id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/students/${rejectTarget.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision: "DRAFT",
          remark:
            remark.trim() ||
            "Please verify your profile details and re-submit.",
        }),
      });
      setNotice(`Sent ${rejectTarget.full_name} back to draft with remark.`);
      setRejectTarget(null);
      setRemark("");
      await fetchPending();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not return profile to draft.",
      );
    } finally {
      setActingId(null);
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
    <div className="space-y-7">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight">
          Approval queue
        </h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Verify academic details and PDF resumes before granting students
          access to drives.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name or roll number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-card"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div
        className={`overflow-hidden rounded-lg border border-border bg-card ${
          students.length > 0 ? "border-t-2 border-t-[#3b82f6]" : ""
        }`}
      >
        {loading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : students.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <CheckCircle2 className="h-9 w-9 text-emerald-400 mb-3" />
            <p className="text-[16px] font-medium">Approval queue is clear</p>
            <p className="mt-1 text-[14px] text-muted-foreground">
              All submitted student profiles have been reviewed.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Course &amp; Roll</TableHead>
                <TableHead>CGPA / Backlogs</TableHead>
                <TableHead>Resume</TableHead>
                <TableHead className="text-right">Decision</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="text-[15px] font-medium text-foreground">
                      {s.full_name}
                    </div>
                    <div className="mt-0.5 text-[13px] text-muted-foreground">
                      {s.email ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-[14px]">
                      {s.course_name} ({s.enrollment_year}–{s.graduation_year})
                    </div>
                    <div className="mt-0.5 font-mono text-[13px] text-muted-foreground">
                      {s.roll_no}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-[14px] tabular-nums">
                    {s.cgpa ?? "—"} CGPA · {s.active_backlogs} active /{" "}
                    {s.backlogs} total
                  </TableCell>
                  <TableCell>
                    {s.resume_storage_path ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleViewResume(s.id)}
                      >
                        <FileText className="mr-1.5 h-4 w-4" />
                        Open PDF
                      </Button>
                    ) : (
                      <span className="text-[13px] text-muted-foreground">
                        Not uploaded
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        size="sm"
                        disabled={actingId === s.id}
                        onClick={() => handleApprove(s)}
                      >
                        {actingId === s.id ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={actingId === s.id}
                        onClick={() => {
                          setRejectTarget(s);
                          setRemark("");
                        }}
                      >
                        <X className="mr-1.5 h-3.5 w-3.5" />
                        Request changes
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        {rejectTarget && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request profile changes</DialogTitle>
              <DialogDescription>
                Return {rejectTarget.full_name} ({rejectTarget.roll_no}) to
                draft status with clear instructions.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSendBack} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="review-remark">Feedback for student</Label>
                <Textarea
                  id="review-remark"
                  rows={3}
                  placeholder="Example: Please upload an updated resume with your latest semester CGPA."
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  required
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRejectTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={actingId === rejectTarget.id}
                >
                  {actingId === rejectTarget.id && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Send back to draft
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
