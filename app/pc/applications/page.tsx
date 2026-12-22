"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  FileText,
  Loader2,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { InlineDataBar } from "@/components/data-viz";
import { StatusBadge, formatDate } from "@/components/status-badges";
import {
  apiData,
  apiRequest,
  ApiError,
  openStudentResume,
} from "@/lib/client-api";

type ApplicationRow = {
  id: number;
  student_id: number;
  job_id: number;
  applied_on: string;
  status: "APPLIED" | "SHORTLISTED" | "INTERVIEWING" | "OFFERED" | "REJECTED";
  remark: string | null;
  atsScore: number | null;
  student: {
    id: number;
    full_name: string;
    roll_no: string;
    course_name: string;
    cgpa: number | null;
    resume_storage_path: string | null;
  } | null;
  job: {
    id: number;
    title: string;
    ctc: string | null;
    company: { id: number; name: string } | null;
  } | null;
};

export default function PcApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Issue Offer dialog
  const [offerApp, setOfferApp] = useState<ApplicationRow | null>(null);
  const [roleOffered, setRoleOffered] = useState("");
  const [stipend, setStipend] = useState("");
  const [isPpo, setIsPpo] = useState(false);
  const [duration, setDuration] = useState("");
  const [joiningDate, setJoiningDate] = useState("");
  const [issuingOffer, setIssuingOffer] = useState(false);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());
      const data = await apiData<ApplicationRow[]>(
        `/api/applications?${params.toString()}`,
      );
      setApplications(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load applications.",
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(fetchApplications, 200);
    return () => clearTimeout(timer);
  }, [fetchApplications]);

  const handleTransition = async (
    appId: number,
    status: "SHORTLISTED" | "INTERVIEWING" | "REJECTED",
  ) => {
    setUpdatingId(appId);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/applications/${appId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(`Application marked ${status.toLowerCase()}.`);
      await fetchApplications();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not update application status.",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const openOfferDialog = (app: ApplicationRow) => {
    setOfferApp(app);
    setRoleOffered(app.job?.title ?? "");
    setStipend("");
    setIsPpo(false);
    setDuration("");
    setJoiningDate("");
  };

  const handleIssueOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerApp) return;
    setIssuingOffer(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest("/api/offers", {
        method: "POST",
        body: JSON.stringify({
          applicationId: offerApp.id,
          roleOffered: roleOffered.trim(),
          stipend: stipend.trim() ? Number(stipend) : null,
          isPpo,
          internshipDuration: duration.trim() ? Number(duration) : null,
          joiningDate: joiningDate || null,
        }),
      });
      setNotice(
        `Offer issued to ${offerApp.student?.full_name ?? "student"}.`,
      );
      setOfferApp(null);
      await fetchApplications();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not issue offer.",
      );
    } finally {
      setIssuingOffer(false);
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight">
          Applications
        </h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Advance candidates through interview stages and issue placement
          offers.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="ALL">All</TabsTrigger>
            <TabsTrigger value="APPLIED">Applied</TabsTrigger>
            <TabsTrigger value="SHORTLISTED">Shortlisted</TabsTrigger>
            <TabsTrigger value="INTERVIEWING">Interviewing</TabsTrigger>
            <TabsTrigger value="OFFERED">Offered</TabsTrigger>
            <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search student, roll, role, company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-card"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {loading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : applications.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No applications match the current filter.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Applicant</TableHead>
                <TableHead>Drive</TableHead>
                <TableHead className="text-right">ATS</TableHead>
                <TableHead className="text-right">Applied</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applications.map((app) => (
                <TableRow key={app.id}>
                  <TableCell>
                    <div className="text-[15px] font-medium text-foreground">
                      {app.student?.full_name ?? "—"}
                    </div>
                    <div className="mt-0.5 font-mono text-[13px] text-muted-foreground">
                      {app.student?.roll_no ?? "—"} · {app.student?.course_name}{" "}
                      {app.student?.cgpa ? `· ${app.student.cgpa} CGPA` : ""}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-[15px] text-foreground">
                      {app.job?.title ?? "—"}
                    </div>
                    <div className="mt-0.5 text-[13px] text-muted-foreground">
                      {app.job?.company?.name ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <InlineDataBar value={app.atsScore} />
                  </TableCell>
                  <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                    {formatDate(app.applied_on)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={app.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      {app.student?.resume_storage_path && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Open PDF resume"
                          onClick={() => openStudentResume(app.student!.id)}
                        >
                          <FileText className="h-4 w-4" />
                        </Button>
                      )}

                      {app.status === "APPLIED" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updatingId === app.id}
                            onClick={() =>
                              handleTransition(app.id, "SHORTLISTED")
                            }
                          >
                            Shortlist
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={updatingId === app.id}
                            onClick={() => handleTransition(app.id, "REJECTED")}
                          >
                            Reject
                          </Button>
                        </>
                      )}

                      {app.status === "SHORTLISTED" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updatingId === app.id}
                            onClick={() =>
                              handleTransition(app.id, "INTERVIEWING")
                            }
                          >
                            Interview
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => openOfferDialog(app)}
                          >
                            <Award className="mr-1.5 h-3.5 w-3.5" />
                            Issue offer
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={updatingId === app.id}
                            onClick={() => handleTransition(app.id, "REJECTED")}
                          >
                            Reject
                          </Button>
                        </>
                      )}

                      {app.status === "INTERVIEWING" && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => openOfferDialog(app)}
                          >
                            <Award className="mr-1.5 h-3.5 w-3.5" />
                            Issue offer
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={updatingId === app.id}
                            onClick={() => handleTransition(app.id, "REJECTED")}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Issue Offer Dialog */}
      <Dialog
        open={Boolean(offerApp)}
        onOpenChange={(open) => {
          if (!open) setOfferApp(null);
        }}
      >
        {offerApp && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Issue placement offer</DialogTitle>
              <DialogDescription>
                {offerApp.student?.full_name} ({offerApp.student?.roll_no}) —{" "}
                {offerApp.job?.company?.name}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleIssueOffer} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="o-role">Role offered</Label>
                <Input
                  id="o-role"
                  value={roleOffered}
                  onChange={(e) => setRoleOffered(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="o-stipend">Monthly stipend / pay (₹)</Label>
                  <Input
                    id="o-stipend"
                    type="number"
                    min={0}
                    placeholder="50000"
                    value={stipend}
                    onChange={(e) => setStipend(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="o-dur">Internship duration (months)</Label>
                  <Input
                    id="o-dur"
                    type="number"
                    min={1}
                    placeholder="Optional"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="o-join">Joining date</Label>
                  <Input
                    id="o-join"
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2 pb-2">
                  <Switch
                    id="o-ppo"
                    checked={isPpo}
                    onCheckedChange={setIsPpo}
                  />
                  <Label htmlFor="o-ppo" className="cursor-pointer">
                    Includes PPO
                  </Label>
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOfferApp(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={issuingOffer}>
                  {issuingOffer && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Record offer
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
