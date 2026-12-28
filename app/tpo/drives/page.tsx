"use client";

import React, { useEffect, useState } from "react";
import { IconSearch, IconSparkles } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import {
  StatusBadge,
  ScoreValue,
  formatDate,
  formatJobMode,
} from "@/components/status-badges";
import { apiData, ApiError } from "@/lib/client-api";

type JobRow = {
  id: number;
  title: string;
  job_type: string;
  employment_type: string;
  ctc: string | null;
  location: string | null;
  min_cgpa: number | null;
  max_backlogs: number | null;
  application_deadline: string | null;
  is_active: boolean;
  company: { id: number; name: string } | null;
};

type CompanyRow = {
  id: number;
  name: string;
  industry: string | null;
  location: string | null;
  contact_email: string | null;
  is_hiring: boolean;
};

type MatchedCandidate = {
  studentId: number;
  fullName: string;
  rollNo: string;
  courseName: string;
  cgpa: number | null;
  matchScore: number;
  atsScore: number | null;
};

export default function TpoDrivesPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [matchJob, setMatchJob] = useState<JobRow | null>(null);
  const [candidates, setCandidates] = useState<MatchedCandidate[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [jobsData, companiesData] = await Promise.all([
          apiData<JobRow[]>("/api/jobs?limit=100"),
          apiData<CompanyRow[]>("/api/companies?limit=100"),
        ]);
        setJobs(jobsData);
        setCompanies(companiesData);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : "Could not load drives.",
        );
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredJobs = jobs.filter((j) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      j.title.toLowerCase().includes(q) ||
      (j.company?.name.toLowerCase().includes(q) ?? false)
    );
  });

  const handleInspectMatches = async (job: JobRow) => {
    setMatchJob(job);
    setCandidates([]);
    setLoadingMatches(true);
    try {
      const data = await apiData<MatchedCandidate[]>(
        `/api/agents/matcher?jobId=${job.id}&limit=20`,
      );
      setCandidates(data);
    } finally {
      setLoadingMatches(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
            Campus drives
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Read-only registry of active drives, eligibility cutoffs, and AI
            candidate fit.
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <IconSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filter by role or company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {error && <FormAlert type="error" message={error} />}

      <Tabs defaultValue="drives" className="w-full">
        <TabsList>
          <TabsTrigger value="drives">Drives ({filteredJobs.length})</TabsTrigger>
          <TabsTrigger value="companies">
            Partner companies ({companies.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="drives">
          <div className="dossier-surface overflow-hidden">
            {loading ? (
              <div className="p-5 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-11 w-full" />
                ))}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Role &amp; Company</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead className="text-right">Package</TableHead>
                    <TableHead className="text-right">Cutoffs</TableHead>
                    <TableHead className="text-right">Deadline</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">AI Matches</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredJobs.map((job) => (
                    <TableRow
                      key={job.id}
                      onClick={() => handleInspectMatches(job)}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <div className="text-[14.5px] font-semibold">
                          {job.title}
                        </div>
                        <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                          {job.company?.name ?? "—"} · {job.location || "TBD"}
                        </div>
                      </TableCell>
                      <TableCell className="text-[13.5px] text-muted-foreground">
                        {formatJobMode(job.employment_type, job.job_type)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-[13.5px] tabular-nums">
                        {job.ctc ? `₹ ${job.ctc}` : "—"}
                      </TableCell>
                      <TableCell className="text-right font-mono text-[12.5px] tabular-nums text-muted-foreground">
                        {job.min_cgpa !== null ? `≥${job.min_cgpa}` : "Any"} /{" "}
                        {job.max_backlogs !== null
                          ? `≤${job.max_backlogs} BL`
                          : "Any"}
                      </TableCell>
                      <TableCell className="text-right font-mono text-[12.5px] tabular-nums text-muted-foreground">
                        {formatDate(job.application_deadline)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={job.is_active ? "APPROVED" : "DRAFT"}
                          labelOverride={job.is_active ? "Open" : "Paused"}
                        />
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => handleInspectMatches(job)}
                        >
                          <IconSparkles className="h-3.5 w-3.5 text-primary" />
                          Top matches
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        <TabsContent value="companies">
          <div className="dossier-surface overflow-hidden">
            {loading ? (
              <div className="p-5 space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-11 w-full" />
                ))}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Industry</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {companies.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <div className="text-[14.5px] font-semibold">
                          {c.name}
                        </div>
                        <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                          {c.contact_email || "—"}
                        </div>
                      </TableCell>
                      <TableCell className="text-[13.5px] text-muted-foreground">
                        {c.industry || "—"}
                      </TableCell>
                      <TableCell className="text-[13.5px] text-muted-foreground">
                        {c.location || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <StatusBadge
                          status={c.is_hiring ? "APPROVED" : "DRAFT"}
                          labelOverride={c.is_hiring ? "Hiring" : "Paused"}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(matchJob)}
        onOpenChange={(open) => {
          if (!open) setMatchJob(null);
        }}
      >
        {matchJob && (
          <DialogContent variant="drawer" className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                Top matching students — {matchJob.title}
              </DialogTitle>
              <DialogDescription>
                Verified students ranked by resume similarity to this drive.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5">
              {loadingMatches ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : candidates.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-muted-foreground">
                  No fit scores calculated for this drive yet.
                </p>
              ) : (
                <div className="dossier-surface overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Program</TableHead>
                        <TableHead>CGPA</TableHead>
                        <TableHead>ATS</TableHead>
                        <TableHead className="text-right">Fit score</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {candidates.map((c) => (
                        <TableRow key={c.studentId}>
                          <TableCell>
                            <div className="font-semibold">{c.fullName}</div>
                            <div className="font-mono text-[12px] text-muted-foreground">
                              {c.rollNo}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{c.courseName}</Badge>
                          </TableCell>
                          <TableCell className="font-mono text-[13px]">
                            {c.cgpa ?? "—"}
                          </TableCell>
                          <TableCell>
                            <ScoreValue value={c.atsScore} />
                          </TableCell>
                          <TableCell className="text-right">
                            <InlineDataBar value={c.matchScore} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
