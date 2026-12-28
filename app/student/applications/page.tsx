"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  IconAward,
  IconBriefcase,
  IconCancelCircle,
  IconFileCheck,
  IconInfo,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/feedback";
import { FormAlert } from "@/components/ui/form-feedback";
import {
  StageRail,
  StatusBadge,
  formatDate,
  formatJobMode,
} from "@/components/status-badges";
import { apiData, apiRequest, ApiError } from "@/lib/client-api";

type StudentApplication = {
  id: number;
  applied_on: string;
  status: "APPLIED" | "SHORTLISTED" | "INTERVIEWING" | "OFFERED" | "REJECTED";
  remark: string | null;
  job: {
    id: number;
    title: string;
    job_type: string;
    employment_type: string;
    ctc: string | null;
    location: string | null;
    company: { id: number; name: string } | null;
  } | null;
};

export default function StudentApplicationsPage() {
  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [withdrawTarget, setWithdrawTarget] =
    useState<StudentApplication | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query =
        statusFilter === "ALL"
          ? "?limit=50"
          : `?status=${statusFilter}&limit=50`;
      const data = await apiData<StudentApplication[]>(
        `/api/applications${query}`,
      );
      setApplications(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load your applications.",
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/applications/${withdrawTarget.id}/withdraw`, {
        method: "POST",
      });
      setNotice(
        `Withdrew application for ${withdrawTarget.job?.title ?? "drive"}.`,
      );
      setWithdrawTarget(null);
      await fetchApplications();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not withdraw application.",
      );
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
            My applications
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Track each drive from submission to offer. Stage changes also send
            an email alert.
          </p>
        </div>
        <Link href="/student">
          <Button variant="outline" size="sm">
            <IconBriefcase className="h-4 w-4" />
            Explore drives
          </Button>
        </Link>
      </div>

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

      {error && <FormAlert type="error" message={error} />}
      {notice && <FormAlert type="success" message={notice} />}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : applications.length === 0 ? (
        <div className="dossier-surface flex flex-col items-center justify-center py-16 text-center px-5 space-y-2.5">
          <IconFileCheck className="h-7 w-7 text-muted-foreground" />
          <p className="text-[15.5px] font-semibold">
            No applications in this stage
          </p>
          <p className="text-[13.5px] text-muted-foreground max-w-sm">
            Browse eligible campus drives and apply directly from the drive
            dossier.
          </p>
          <Link href="/student" className="pt-2">
            <Button size="sm">Browse drives</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-3.5">
          {applications.map((app) => (
            <div
              key={app.id}
              className="dossier-surface p-5 sm:p-6 space-y-4 transition-colors"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-primary">
                      {app.job?.company?.name ?? "Campus Partner"}
                    </span>
                    <span className="text-[12.5px] text-muted-foreground">
                      · Applied {formatDate(app.applied_on)}
                    </span>
                  </div>
                  <h2 className="text-[17.5px] font-semibold tracking-tight text-foreground">
                    {app.job?.title ?? "Placement Drive"}
                  </h2>
                  <div className="flex flex-wrap items-center gap-3 text-[13px] text-muted-foreground">
                    {app.job && (
                      <span>
                        {formatJobMode(
                          app.job.employment_type,
                          app.job.job_type,
                        )}
                      </span>
                    )}
                    {app.job?.ctc && (
                      <span className="font-mono font-medium text-foreground tabular-nums">
                        ₹ {app.job.ctc}
                      </span>
                    )}
                  </div>
                </div>

                {/* Visual 4-stage horizontal rail */}
                <div className="w-full lg:max-w-sm">
                  <StageRail status={app.status} />
                </div>

                {/* Clear labeled right-hand action */}
                <div className="flex items-center gap-2.5 shrink-0 lg:justify-end">
                  <StatusBadge
                    status={app.status}
                    labelOverride={
                      app.status === "OFFERED" ? "Offer Received" : undefined
                    }
                  />
                  {app.status === "APPLIED" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setWithdrawTarget(app)}
                    >
                      <IconCancelCircle className="h-4 w-4" />
                      Withdraw
                    </Button>
                  )}
                  {app.status === "OFFERED" && (
                    <Link href="/student/offers">
                      <Button size="sm">
                        <IconAward className="h-4 w-4" />
                        Review offer
                      </Button>
                    </Link>
                  )}
                </div>
              </div>

              {app.remark && (
                <div className="flex items-start gap-2.5 rounded-[6px] border border-border bg-muted/45 px-3.5 py-2.5 text-[13px] text-foreground/90">
                  <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <span className="font-semibold">Placement Cell note: </span>
                    <span className="text-muted-foreground">{app.remark}</span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        onOpenChange={(open) => {
          if (!open) setWithdrawTarget(null);
        }}
        title="Withdraw application?"
        description={`Withdraw your application for ${withdrawTarget?.job?.title ?? "this drive"} at ${withdrawTarget?.job?.company?.name ?? "this company"}? This cannot be undone.`}
        confirmLabel="Withdraw application"
        tone="destructive"
        loading={withdrawing}
        onConfirm={handleConfirmWithdraw}
      />
    </div>
  );
}
