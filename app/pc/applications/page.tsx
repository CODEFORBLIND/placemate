"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  IconAward,
  IconCalendar,
  IconCancel,
  IconFile,
  IconLoader,
  IconSearch,
  IconUserCheck,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { NativeSelect } from "@/components/ui/select";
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
import {
  FieldError,
  FieldHint,
  FormAlert,
  fieldErrorClass,
} from "@/components/ui/form-feedback";
import { InlineDataBar } from "@/components/data-viz";
import {
  StatusBadge,
  formatDate,
  statusLabel,
} from "@/components/status-badges";
import {
  apiData,
  apiRequest,
  ApiError,
  openStudentResume,
} from "@/lib/client-api";
import {
  extractApiErrors,
  parseOptionalNumberInput,
  validateForm,
  type FieldErrors,
} from "@/lib/form-validation";
import { createOfferSchema } from "@/schemas/offer.schema";
import { cn } from "@/lib/utils";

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

type DriveOption = {
  id: number;
  title: string;
  company: { name: string } | null;
};

const BOARD_COLUMNS = [
  { key: "APPLIED", title: "Applied" },
  { key: "SHORTLISTED", title: "Shortlisted" },
  { key: "INTERVIEWING", title: "Interview" },
  { key: "OFFERED", title: "Offer Issued" },
] as const;

export default function PcApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [drives, setDrives] = useState<DriveOption[]>([]);
  const [driveFilter, setDriveFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState<"board" | "table">("board");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Quick-inspect candidate drawer
  const [inspectedApp, setInspectedApp] = useState<ApplicationRow | null>(null);

  // Issue Offer dialog
  const [offerApp, setOfferApp] = useState<ApplicationRow | null>(null);
  const [roleOffered, setRoleOffered] = useState("");
  const [stipend, setStipend] = useState("");
  const [isPpo, setIsPpo] = useState(false);
  const [duration, setDuration] = useState("");
  const [joiningDate, setJoiningDate] = useState("");
  const [offerError, setOfferError] = useState<string | null>(null);
  const [offerFieldErrors, setOfferFieldErrors] = useState<FieldErrors>({});
  const [issuingOffer, setIssuingOffer] = useState(false);

  useEffect(() => {
    apiData<DriveOption[]>("/api/jobs?limit=100")
      .then(setDrives)
      .catch(() => {});
  }, []);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (viewMode === "table" && statusFilter !== "ALL") {
        params.set("status", statusFilter);
      }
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
  }, [statusFilter, search, viewMode]);

  useEffect(() => {
    const timer = setTimeout(fetchApplications, 200);
    return () => clearTimeout(timer);
  }, [fetchApplications]);

  const visibleApplications = useMemo(() => {
    if (driveFilter === "ALL") return applications;
    const id = Number(driveFilter);
    return applications.filter((a) => a.job_id === id || a.job?.id === id);
  }, [applications, driveFilter]);

  const handleTransition = async (
    app: ApplicationRow,
    status: "SHORTLISTED" | "INTERVIEWING" | "REJECTED",
  ) => {
    setUpdatingId(app.id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/applications/${app.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(
        `${app.student?.full_name ?? "Applicant"} moved to "${statusLabel(status)}" — email notification sent.`,
      );
      if (inspectedApp?.id === app.id) {
        setInspectedApp((prev) => (prev ? { ...prev, status } : null));
      }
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
    setOfferError(null);
    setOfferFieldErrors({});
  };

  const clearOfferError = (field: string) => {
    setOfferFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleIssueOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerApp) return;
    setOfferError(null);
    setNotice(null);

    const payload = {
      applicationId: offerApp.id,
      roleOffered: roleOffered.trim(),
      stipend: parseOptionalNumberInput(stipend),
      isPpo,
      internshipDuration: parseOptionalNumberInput(duration),
      joiningDate: joiningDate.trim() || null,
    };

    const check = validateForm(createOfferSchema, payload);
    if (!check.ok) {
      setOfferFieldErrors(check.errors);
      setOfferError(check.message);
      return;
    }

    setOfferFieldErrors({});
    setIssuingOffer(true);
    try {
      await apiRequest("/api/offers", {
        method: "POST",
        body: JSON.stringify(check.data),
      });
      setNotice(
        `Offer issued to ${offerApp.student?.full_name ?? "student"} — offer email sent.`,
      );
      setOfferApp(null);
      setInspectedApp(null);
      await fetchApplications();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setOfferFieldErrors(parsed.fieldErrors);
      setOfferError(parsed.message);
    } finally {
      setIssuingOffer(false);
    }
  };

  const rejectedCount = useMemo(
    () => visibleApplications.filter((a) => a.status === "REJECTED").length,
    [visibleApplications],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
            Application pipeline
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Filter by drive, move candidates cleanly across interview stages,
            and issue offers.
          </p>
        </div>

        {/* View Toggle: Board vs Ledger Table */}
        <div className="inline-flex items-center rounded-[7px] border border-border bg-muted/75 p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode("board")}
            className={cn(
              "rounded-[5px] px-3 py-1.5 text-[13px] font-medium transition-colors",
              viewMode === "board"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Stage board
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={cn(
              "rounded-[5px] px-3 py-1.5 text-[13px] font-medium transition-colors",
              viewMode === "table"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Ledger table
          </button>
        </div>
      </div>

      {/* Drive Filter + Search Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="w-full sm:w-72">
            <NativeSelect
              aria-label="Filter by placement drive"
              value={driveFilter}
              onChange={(e) => setDriveFilter(e.target.value)}
            >
              <option value="ALL">All placement drives</option>
              {drives.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.title} — {d.company?.name ?? "Partner"}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-md">
            <IconSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search student, roll no, role, company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {viewMode === "board" && rejectedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter("REJECTED");
              setViewMode("table");
            }}
            className="text-[13px] font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline self-start md:self-auto"
          >
            View {rejectedCount} not selected in ledger
          </button>
        )}
      </div>

      {viewMode === "table" && (
        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList>
            <TabsTrigger value="ALL">All</TabsTrigger>
            <TabsTrigger value="APPLIED">Applied</TabsTrigger>
            <TabsTrigger value="SHORTLISTED">Shortlisted</TabsTrigger>
            <TabsTrigger value="INTERVIEWING">Interview</TabsTrigger>
            <TabsTrigger value="OFFERED">Offer Issued</TabsTrigger>
            <TabsTrigger value="REJECTED">Not Selected</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {error && <FormAlert type="error" message={error} />}
      {notice && <FormAlert type="success" message={notice} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-80 w-full" />
          ))}
        </div>
      ) : viewMode === "board" ? (
        /* 4-COLUMN KANBAN STAGE BOARD */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 items-start">
          {BOARD_COLUMNS.map((col) => {
            const items = visibleApplications.filter(
              (a) => a.status === col.key,
            );
            return (
              <div
                key={col.key}
                className="rounded-[8px] border border-border bg-muted/40 flex flex-col"
              >
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <span className="text-[13.5px] font-semibold text-foreground">
                    {col.title}
                  </span>
                  <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono text-[11.5px] font-semibold text-muted-foreground tabular-nums">
                    {items.length}
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5 min-h-[200px]">
                  {items.length === 0 ? (
                    <div className="py-10 text-center text-[12.5px] text-muted-foreground">
                      No candidates in {col.title.toLowerCase()}
                    </div>
                  ) : (
                    items.map((app) => {
                      const busy = updatingId === app.id;
                      return (
                        <div
                          key={app.id}
                          onClick={() => setInspectedApp(app)}
                          className="cursor-pointer rounded-[7px] border border-border bg-card p-3.5 space-y-3 transition-colors hover:border-primary/45"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-[14px] font-semibold text-foreground">
                                {app.student?.full_name ?? "—"}
                              </div>
                              <div className="font-mono text-[11.5px] text-muted-foreground">
                                {app.student?.roll_no ?? "—"} ·{" "}
                                {app.student?.course_name} ·{" "}
                                {app.student?.cgpa ?? "—"} CGPA
                              </div>
                            </div>
                            {app.atsScore !== null && (
                              <span className="font-mono text-[11.5px] font-semibold text-primary shrink-0">
                                ATS {app.atsScore}
                              </span>
                            )}
                          </div>

                          <div className="text-[12.5px] text-muted-foreground truncate">
                            <span className="font-medium text-foreground">
                              {app.job?.title ?? "—"}
                            </span>{" "}
                            · {app.job?.company?.name ?? "—"}
                          </div>

                          <div
                            className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/70"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {app.status === "APPLIED" && (
                              <Button
                                size="xs"
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  handleTransition(app, "SHORTLISTED")
                                }
                              >
                                {busy ? (
                                  <IconLoader className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <IconUserCheck className="h-3.5 w-3.5" />
                                )}
                                Shortlist
                              </Button>
                            )}

                            {app.status === "SHORTLISTED" && (
                              <Button
                                size="xs"
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  handleTransition(app, "INTERVIEWING")
                                }
                              >
                                {busy ? (
                                  <IconLoader className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <IconCalendar className="h-3.5 w-3.5" />
                                )}
                                Interview
                              </Button>
                            )}

                            {(app.status === "SHORTLISTED" ||
                              app.status === "INTERVIEWING") && (
                              <Button
                                size="xs"
                                variant="positive"
                                disabled={busy}
                                onClick={() => openOfferDialog(app)}
                              >
                                <IconAward className="h-3.5 w-3.5" />
                                Issue offer
                              </Button>
                            )}

                            {app.student?.resume_storage_path && (
                              <Button
                                size="xs"
                                variant="ghost"
                                onClick={() =>
                                  app.student &&
                                  openStudentResume(app.student.id)
                                }
                              >
                                <IconFile className="h-3.5 w-3.5" />
                                PDF
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* DENSE LEDGER TABLE VIEW */
        <div className="dossier-surface overflow-hidden">
          {visibleApplications.length === 0 ? (
            <div className="py-14 text-center text-[14px] text-muted-foreground">
              No applications match the selected drive, stage, or search term.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Drive</TableHead>
                  <TableHead className="text-right">ATS</TableHead>
                  <TableHead className="text-right">Applied</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead className="text-right">Next actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleApplications.map((app) => {
                  const busy = updatingId === app.id;
                  return (
                    <TableRow
                      key={app.id}
                      className="cursor-pointer"
                      onClick={() => setInspectedApp(app)}
                    >
                      <TableCell>
                        <div className="text-[14.5px] font-semibold text-foreground">
                          {app.student?.full_name ?? "—"}
                        </div>
                        <div className="font-mono text-[12px] text-muted-foreground">
                          {app.student?.roll_no ?? "—"} ·{" "}
                          {app.student?.course_name} ·{" "}
                          {app.student?.cgpa ?? "—"} CGPA
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-[14px] font-medium text-foreground">
                          {app.job?.title ?? "—"}
                        </div>
                        <div className="text-[12.5px] text-muted-foreground">
                          {app.job?.company?.name ?? "—"}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <InlineDataBar value={app.atsScore} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-[13px] tabular-nums text-muted-foreground">
                        {formatDate(app.applied_on)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={app.status} />
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          {app.student?.resume_storage_path && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                app.student && openStudentResume(app.student.id)
                              }
                            >
                              <IconFile className="h-3.5 w-3.5" />
                              PDF
                            </Button>
                          )}

                          {app.status === "APPLIED" && (
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                handleTransition(app, "SHORTLISTED")
                              }
                            >
                              {busy ? (
                                <IconLoader className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <IconUserCheck className="h-3.5 w-3.5" />
                              )}
                              Shortlist
                            </Button>
                          )}

                          {(app.status === "APPLIED" ||
                            app.status === "SHORTLISTED") && (
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                handleTransition(app, "INTERVIEWING")
                              }
                            >
                              Interview
                            </Button>
                          )}

                          {(app.status === "SHORTLISTED" ||
                            app.status === "INTERVIEWING") && (
                            <Button
                              size="xs"
                              variant="positive"
                              disabled={busy}
                              onClick={() => openOfferDialog(app)}
                            >
                              Issue offer
                            </Button>
                          )}

                          {app.status !== "REJECTED" &&
                            app.status !== "OFFERED" && (
                              <Button
                                size="xs"
                                variant="destructive"
                                disabled={busy}
                                onClick={() =>
                                  handleTransition(app, "REJECTED")
                                }
                              >
                                Reject
                              </Button>
                            )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      )}

      {/* SLIDE-OVER CANDIDATE QUICK-INSPECT DRAWER */}
      <Dialog
        open={Boolean(inspectedApp)}
        onOpenChange={(open) => {
          if (!open) setInspectedApp(null);
        }}
      >
        {inspectedApp && (
          <DialogContent variant="drawer">
            <DialogHeader>
              <DialogTitle>
                {inspectedApp.student?.full_name ?? "Candidate"}
              </DialogTitle>
              <DialogDescription>
                {inspectedApp.job?.title ?? "Drive"} ·{" "}
                {inspectedApp.job?.company?.name ?? "Partner"}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-6 space-y-6 flex-1">
              <div className="flex items-center justify-between">
                <StatusBadge status={inspectedApp.status} />
                <span className="font-mono text-[12.5px] text-muted-foreground">
                  Applied {formatDate(inspectedApp.applied_on)}
                </span>
              </div>

              <div className="grid grid-cols-3 divide-x divide-border rounded-[7px] border border-border bg-muted/35">
                <div className="p-3.5">
                  <div className="text-[11.5px] text-muted-foreground">
                    Roll &amp; Course
                  </div>
                  <div className="mt-1 font-mono text-[13.5px] font-semibold">
                    {inspectedApp.student?.roll_no ?? "—"} (
                    {inspectedApp.student?.course_name ?? "—"})
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11.5px] text-muted-foreground">CGPA</div>
                  <div className="mt-1 font-mono text-[15px] font-semibold">
                    {inspectedApp.student?.cgpa ?? "—"}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11.5px] text-muted-foreground">
                    ATS score
                  </div>
                  <div className="mt-1 font-mono text-[15px] font-semibold text-primary">
                    {inspectedApp.atsScore !== null
                      ? `${inspectedApp.atsScore}%`
                      : "—"}
                  </div>
                </div>
              </div>

              {inspectedApp.student?.resume_storage_path && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    inspectedApp.student &&
                    openStudentResume(inspectedApp.student.id)
                  }
                >
                  <IconFile className="h-4 w-4" />
                  Open candidate resume PDF
                </Button>
              )}

              <div className="space-y-2.5 border-t border-border pt-5">
                <div className="text-[13px] font-semibold text-foreground">
                  Move candidate stage
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {inspectedApp.status === "APPLIED" && (
                    <Button
                      variant="outline"
                      disabled={updatingId === inspectedApp.id}
                      onClick={() =>
                        handleTransition(inspectedApp, "SHORTLISTED")
                      }
                    >
                      <IconUserCheck className="h-4 w-4" />
                      Shortlist
                    </Button>
                  )}

                  {(inspectedApp.status === "APPLIED" ||
                    inspectedApp.status === "SHORTLISTED") && (
                    <Button
                      variant="outline"
                      disabled={updatingId === inspectedApp.id}
                      onClick={() =>
                        handleTransition(inspectedApp, "INTERVIEWING")
                      }
                    >
                      <IconCalendar className="h-4 w-4" />
                      Schedule interview
                    </Button>
                  )}

                  {(inspectedApp.status === "SHORTLISTED" ||
                    inspectedApp.status === "INTERVIEWING") && (
                    <Button
                      className="col-span-2"
                      disabled={updatingId === inspectedApp.id}
                      onClick={() => openOfferDialog(inspectedApp)}
                    >
                      <IconAward className="h-4 w-4" />
                      Issue placement offer
                    </Button>
                  )}

                  {inspectedApp.status !== "REJECTED" &&
                    inspectedApp.status !== "OFFERED" && (
                      <Button
                        variant="destructive"
                        className="col-span-2"
                        disabled={updatingId === inspectedApp.id}
                        onClick={() =>
                          handleTransition(inspectedApp, "REJECTED")
                        }
                      >
                        <IconCancel className="h-4 w-4" />
                        Mark as not selected
                      </Button>
                    )}
                </div>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* ISSUE OFFER DIALOG */}
      <Dialog
        open={Boolean(offerApp)}
        onOpenChange={(open) => {
          if (!open) setOfferApp(null);
        }}
      >
        {offerApp && (
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Issue placement offer</DialogTitle>
              <DialogDescription>
                Recording an offer for{" "}
                <span className="font-medium text-foreground">
                  {offerApp.student?.full_name}
                </span>{" "}
                ({offerApp.job?.company?.name ?? "Partner"}). The student will
                be notified by email immediately.
              </DialogDescription>
            </DialogHeader>

            <form
              onSubmit={handleIssueOffer}
              noValidate
              className="mt-4 space-y-4"
            >
              {offerError && <FormAlert type="error" message={offerError} />}

              <div>
                <Label htmlFor="offer-role">Role offered *</Label>
                <Input
                  id="offer-role"
                  placeholder="e.g., Software Development Engineer"
                  value={roleOffered}
                  onChange={(e) => {
                    setRoleOffered(e.target.value);
                    clearOfferError("roleOffered");
                  }}
                  aria-invalid={Boolean(offerFieldErrors.roleOffered)}
                  className={`mt-1.5 ${fieldErrorClass(offerFieldErrors.roleOffered)}`}
                />
                <FieldError message={offerFieldErrors.roleOffered} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="offer-stipend">
                    Monthly pay / stipend (₹)
                  </Label>
                  <Input
                    id="offer-stipend"
                    type="text"
                    inputMode="numeric"
                    placeholder="e.g., 45000"
                    value={stipend}
                    onChange={(e) => {
                      setStipend(e.target.value);
                      clearOfferError("stipend");
                    }}
                    aria-invalid={Boolean(offerFieldErrors.stipend)}
                    className={`mt-1.5 font-mono ${fieldErrorClass(offerFieldErrors.stipend)}`}
                  />
                  <FieldError message={offerFieldErrors.stipend} />
                  <FieldHint hidden={Boolean(offerFieldErrors.stipend)}>
                    Whole number in INR (₹1,000+).
                  </FieldHint>
                </div>

                <div>
                  <Label htmlFor="offer-duration">
                    Internship duration (months)
                  </Label>
                  <Input
                    id="offer-duration"
                    type="text"
                    inputMode="numeric"
                    placeholder="e.g., 6 (blank if full-time)"
                    value={duration}
                    onChange={(e) => {
                      setDuration(e.target.value);
                      clearOfferError("internshipDuration");
                    }}
                    aria-invalid={Boolean(offerFieldErrors.internshipDuration)}
                    className={`mt-1.5 font-mono ${fieldErrorClass(offerFieldErrors.internshipDuration)}`}
                  />
                  <FieldError message={offerFieldErrors.internshipDuration} />
                </div>
              </div>

              <div>
                <Label htmlFor="offer-joining">Expected joining date</Label>
                <Input
                  id="offer-joining"
                  type="date"
                  value={joiningDate}
                  onChange={(e) => {
                    setJoiningDate(e.target.value);
                    clearOfferError("joiningDate");
                  }}
                  aria-invalid={Boolean(offerFieldErrors.joiningDate)}
                  className={`mt-1.5 ${fieldErrorClass(offerFieldErrors.joiningDate)}`}
                />
                <FieldError message={offerFieldErrors.joiningDate} />
              </div>

              <div className="flex items-center justify-between rounded-[7px] border border-border bg-muted/40 px-3.5 py-3">
                <div>
                  <Label htmlFor="offer-ppo" className="cursor-pointer">
                    Includes Pre-Placement Offer (PPO)
                  </Label>
                  <p className="text-[12px] text-muted-foreground">
                    Enable if this internship converts to full-time employment.
                  </p>
                </div>
                <Switch
                  id="offer-ppo"
                  checked={isPpo}
                  onCheckedChange={setIsPpo}
                />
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
                    <IconLoader className="h-4 w-4 animate-spin" />
                  )}
                  Issue offer &amp; notify student
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
