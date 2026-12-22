"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, FileCheck2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/feedback";
import { StatusBadge, formatDate } from "@/components/status-badges";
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
  const [withdrawingId, setWithdrawingId] = useState<number | null>(null);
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

  const handleWithdraw = async (id: number) => {
    if (!window.confirm("Withdraw this application? This cannot be undone.")) {
      return;
    }
    setWithdrawingId(id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/applications/${id}/withdraw`, { method: "POST" });
      setNotice("Application withdrawn.");
      await fetchApplications();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not withdraw application.",
      );
    } finally {
      setWithdrawingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            My Applications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track status updates from the Placement Cell across every drive you
            applied to.
          </p>
        </div>
        <Link href="/student">
          <Button variant="outline" size="sm">
            Browse more drives
          </Button>
        </Link>
      </div>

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

      <Card className="border-border bg-card shadow-none overflow-hidden">
        {loading ? (
          <CardContent className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        ) : applications.length === 0 ? (
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <FileCheck2 className="h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-sm font-medium">No applications yet</p>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
              Explore active placement drives ranked by your resume match and
              apply directly.
            </p>
            <Link href="/student" className="mt-4">
              <Button size="sm">Explore drives</Button>
            </Link>
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role &amp; Company</TableHead>
                <TableHead>Compensation</TableHead>
                <TableHead>Applied On</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Remark</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applications.map((app) => (
                <TableRow key={app.id}>
                  <TableCell>
                    <div className="font-medium text-foreground">
                      {app.job?.title ?? "Placement Drive"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {app.job?.company?.name ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {app.job?.ctc ? `₹ ${app.job.ctc}` : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {formatDate(app.applied_on)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={app.status} />
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                    {app.remark || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {app.status === "APPLIED" ? (
                      <Button
                        size="xs"
                        variant="destructive"
                        disabled={withdrawingId === app.id}
                        onClick={() => handleWithdraw(app.id)}
                      >
                        {withdrawingId === app.id && (
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                        )}
                        Withdraw
                      </Button>
                    ) : app.status === "OFFERED" ? (
                      <Link href="/student/offers">
                        <Button size="xs" variant="outline">
                          View offer
                        </Button>
                      </Link>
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
