"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Search, Sparkles } from "lucide-react";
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
import { InlineDataBar } from "@/components/data-viz";
import { StatusBadge, ScoreValue, formatDate, formatJobMode } from "@/components/status-badges";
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
    <div className="space-y-7">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight">
          Placement drives
        </h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Read-only record of campus drives, eligibility criteria, and partner
          companies. Click any drive to see the best-matching students.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Filter by role or company..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-card"
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Tabs defaultValue="drives" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="drives">Drives ({filteredJobs.length})</TabsTrigger>
          <TabsTrigger value="companies">
            Companies ({companies.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="drives">
          <div className="overflow-hidden rounded-lg border border-border bg-card">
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
                    <TableHead className="text-right">CTC / Stipend</TableHead>
                    <TableHead className="text-right">Criteria</TableHead>
                    <TableHead className="text-right">Deadline</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Matches</TableHead>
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
                        <div className="text-[15px] font-medium">
                          {job.title}
                        </div>
                        <div className="mt-0.5 text-[13px] text-muted-foreground">
                          {job.company?.name ?? "—"} · {job.location || "TBD"}
                        </div>
                      </TableCell>
                      <TableCell className="text-[14px] text-muted-foreground">
                        {formatJobMode(job.employment_type, job.job_type)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-[14px] tabular-nums">
                        {job.ctc ? `₹ ${job.ctc}` : "—"}
                      </TableCell>
                      <TableCell className="text-right font-mono text-[13px] tabular-nums text-muted-foreground">
                        {job.min_cgpa !== null ? `≥${job.min_cgpa}` : "Any"} /{" "}
                        {job.max_backlogs !== null
                          ? `≤${job.max_backlogs} BL`
                          : "Any"}
                      </TableCell>
                      <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                        {formatDate(job.application_deadline)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={job.is_active ? "Active" : "Draft"}
                        />
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleInspectMatches(job)}
                        >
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
          <div className="overflow-hidden rounded-lg border border-border bg-card">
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
                        <div className="text-[15px] font-medium">{c.name}</div>
                        <div className="mt-0.5 text-[13px] text-muted-foreground">
                          {c.contact_email || "—"}
                        </div>
                      </TableCell>
                      <TableCell className="text-[14px] text-muted-foreground">
                        {c.industry || "—"}
                      </TableCell>
                      <TableCell className="text-[14px] text-muted-foreground">
                        {c.location || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant="outline"
                          className={
                            c.is_hiring
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : "border-border bg-secondary text-muted-foreground"
                          }
                        >
                          {c.is_hiring ? "Hiring" : "Paused"}
                        </Badge>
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
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Top Matching Students — {matchJob.title}</DialogTitle>
              <DialogDescription>
                Approved students ranked by how closely their resume matches
                this placement drive.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4">
              {loadingMatches ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : candidates.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No match scores calculated for this drive yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Course</TableHead>
                      <TableHead>CGPA</TableHead>
                      <TableHead>ATS</TableHead>
                      <TableHead className="text-right">Match</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {candidates.map((c) => (
                      <TableRow key={c.studentId}>
                        <TableCell>
                          <div className="font-medium">{c.fullName}</div>
                          <div className="font-mono text-xs text-muted-foreground">
                            {c.rollNo}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">{c.courseName}</TableCell>
                        <TableCell className="font-mono text-xs">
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
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
