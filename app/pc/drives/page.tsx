"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/select";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/feedback";
import { InlineDataBar } from "@/components/data-viz";
import { StatusBadge, ScoreValue, formatDate, formatJobMode } from "@/components/status-badges";
import { apiData, apiRequest, ApiError } from "@/lib/client-api";

type Company = {
  id: number;
  name: string;
  location: string | null;
  industry: string | null;
  website: string | null;
  contact_email: string | null;
  description: string | null;
  is_hiring: boolean;
};

type JobRow = {
  id: number;
  company_id: number;
  title: string;
  description: string;
  job_type: "REMOTE" | "ONSITE" | "HYBRID";
  employment_type: "FULL_TIME" | "INTERNSHIP";
  ctc: string | null;
  location: string | null;
  preferred_courses: ("MCA" | "MSC")[] | null;
  min_cgpa: number | null;
  max_backlogs: number | null;
  application_deadline: string | null;
  is_active: boolean;
  company: { id: number; name: string } | null;
};

type MatchedCandidate = {
  studentId: number;
  fullName: string;
  rollNo: string;
  courseName: string;
  cgpa: number | null;
  activeBacklogs: number;
  matchScore: number;
  atsScore: number | null;
};

export default function PcDrivesPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Company modal (Create or Edit)
  const [companyOpen, setCompanyOpen] = useState(false);
  const [editingCompanyId, setEditingCompanyId] = useState<number | null>(null);
  const [cName, setCName] = useState("");
  const [cIndustry, setCIndustry] = useState("");
  const [cLocation, setCLocation] = useState("");
  const [cWebsite, setCWebsite] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [savingCompany, setSavingCompany] = useState(false);

  // Drive modal (Create or Edit)
  const [jobOpen, setJobOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState<number | null>(null);
  const [jCompanyId, setJCompanyId] = useState("");
  const [jTitle, setJTitle] = useState("");
  const [jDesc, setJDesc] = useState("");
  const [jType, setJType] = useState<"REMOTE" | "ONSITE" | "HYBRID">("HYBRID");
  const [jEmpType, setJEmpType] = useState<"FULL_TIME" | "INTERNSHIP">(
    "FULL_TIME",
  );
  const [jCtc, setJCtc] = useState("");
  const [jLocation, setJLocation] = useState("");
  const [jMinCgpa, setJMinCgpa] = useState("");
  const [jMaxBacklogs, setJMaxBacklogs] = useState("0");
  const [jDeadline, setJDeadline] = useState("");
  const [jCourses, setJCourses] = useState<("MCA" | "MSC")[]>(["MCA", "MSC"]);
  const [savingJob, setSavingJob] = useState(false);

  // AI Matched Candidates modal
  const [matchJob, setMatchJob] = useState<JobRow | null>(null);
  const [candidates, setCandidates] = useState<MatchedCandidate[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [jobsData, companiesData] = await Promise.all([
        apiData<JobRow[]>("/api/jobs?limit=100"),
        apiData<Company[]>("/api/companies?limit=100"),
      ]);
      setJobs(jobsData);
      setCompanies(companiesData);
      if (!jCompanyId && companiesData.length > 0) {
        setJCompanyId(String(companiesData[0].id));
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load drives and companies.",
      );
    } finally {
      setLoading(false);
    }
  }, [jCompanyId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateCompany = () => {
    setEditingCompanyId(null);
    setCName("");
    setCIndustry("");
    setCLocation("");
    setCWebsite("");
    setCEmail("");
    setCDesc("");
    setCompanyOpen(true);
  };

  const openEditCompany = (c: Company) => {
    setEditingCompanyId(c.id);
    setCName(c.name);
    setCIndustry(c.industry ?? "");
    setCLocation(c.location ?? "");
    setCWebsite(c.website ?? "");
    setCEmail(c.contact_email ?? "");
    setCDesc(c.description ?? "");
    setCompanyOpen(true);
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCompany(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        name: cName.trim(),
        industry: cIndustry.trim() || null,
        location: cLocation.trim() || null,
        website: cWebsite.trim() || null,
        contactEmail: cEmail.trim() || null,
        description: cDesc.trim() || null,
      };
      if (editingCompanyId) {
        await apiRequest(`/api/companies/${editingCompanyId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice("Company updated.");
      } else {
        await apiRequest("/api/companies", {
          method: "POST",
          body: JSON.stringify({ ...payload, isHiring: true }),
        });
        setNotice("Company added.");
      }
      setCompanyOpen(false);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save company.",
      );
    } finally {
      setSavingCompany(false);
    }
  };

  const openCreateJob = () => {
    setEditingJobId(null);
    setJCompanyId(companies[0] ? String(companies[0].id) : "");
    setJTitle("");
    setJDesc("");
    setJType("HYBRID");
    setJEmpType("FULL_TIME");
    setJCtc("");
    setJLocation("");
    setJMinCgpa("");
    setJMaxBacklogs("0");
    setJDeadline("");
    setJCourses(["MCA", "MSC"]);
    setJobOpen(true);
  };

  const openEditJob = (job: JobRow) => {
    setEditingJobId(job.id);
    setJCompanyId(String(job.company_id));
    setJTitle(job.title);
    setJDesc(job.description);
    setJType(job.job_type);
    setJEmpType(job.employment_type);
    setJCtc(job.ctc ?? "");
    setJLocation(job.location ?? "");
    setJMinCgpa(job.min_cgpa !== null ? String(job.min_cgpa) : "");
    setJMaxBacklogs(job.max_backlogs !== null ? String(job.max_backlogs) : "");
    setJDeadline(job.application_deadline ?? "");
    setJCourses(job.preferred_courses ?? ["MCA", "MSC"]);
    setJobOpen(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingJob(true);
    setError(null);
    setNotice(null);
    try {
      const basePayload = {
        title: jTitle.trim(),
        description: jDesc.trim(),
        jobType: jType,
        employmentType: jEmpType,
        ctc: jCtc.trim() || null,
        location: jLocation.trim() || null,
        minCgpa: jMinCgpa.trim() ? Number(jMinCgpa) : null,
        maxBacklogs: jMaxBacklogs.trim() ? Number(jMaxBacklogs) : null,
        applicationDeadline: jDeadline || null,
        preferredCourses: jCourses.length ? jCourses : null,
      };
      if (editingJobId) {
        await apiRequest(`/api/jobs/${editingJobId}`, {
          method: "PATCH",
          body: JSON.stringify(basePayload),
        });
        setNotice("Placement drive updated and vector embedding refreshed.");
      } else {
        await apiRequest("/api/jobs", {
          method: "POST",
          body: JSON.stringify({
            ...basePayload,
            companyId: Number(jCompanyId),
            isActive: true,
          }),
        });
        setNotice("Placement drive published and indexed for AI matching.");
      }
      setJobOpen(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save drive.");
    } finally {
      setSavingJob(false);
    }
  };

  const handleToggleJob = async (job: JobRow) => {
    setError(null);
    try {
      await apiRequest(`/api/jobs/${job.id}/active`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !job.is_active }),
      });
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not update job status.",
      );
    }
  };

  const handleToggleCompany = async (company: Company) => {
    setError(null);
    try {
      await apiRequest(`/api/companies/${company.id}/hiring-status`, {
        method: "PATCH",
        body: JSON.stringify({ isHiring: !company.is_hiring }),
      });
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not update company status.",
      );
    }
  };

  const handleInspectMatches = async (job: JobRow) => {
    setMatchJob(job);
    setCandidates([]);
    setLoadingMatches(true);
    try {
      const data = await apiData<MatchedCandidate[]>(
        `/api/agents/matcher?jobId=${job.id}&limit=25`,
      );
      setCandidates(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load AI candidate matches.",
      );
    } finally {
      setLoadingMatches(false);
    }
  };

  const toggleCourse = (course: "MCA" | "MSC") => {
    setJCourses((prev) =>
      prev.includes(course)
        ? prev.filter((c) => c !== course)
        : [...prev, course],
    );
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight">
            Drives &amp; Companies
          </h1>
          <p className="mt-1 text-[15px] text-muted-foreground">
            Publish placement drives, manage partner companies, and click any
            drive to inspect AI-ranked candidates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" onClick={openCreateCompany}>
            <Building2 className="mr-2 h-4 w-4" />
            Add company
          </Button>
          <Button disabled={companies.length === 0} onClick={openCreateJob}>
            <Plus className="mr-2 h-4 w-4" />
            Create drive
          </Button>
        </div>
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

      <Tabs defaultValue="drives" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="drives">
            Placement Drives ({jobs.length})
          </TabsTrigger>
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
            ) : jobs.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No placement drives created yet. Add a company first, then post
                a drive.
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
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.map((job) => (
                    <TableRow
                      key={job.id}
                      onClick={() => handleInspectMatches(job)}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <div className="text-[15px] font-medium text-foreground">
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
                        {job.min_cgpa !== null
                          ? `≥${job.min_cgpa}`
                          : "Any"}{" "}
                        /{" "}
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
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleInspectMatches(job)}
                          >
                            Matches
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Edit drive"
                            onClick={() => openEditJob(job)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleToggleJob(job)}
                          >
                            {job.is_active ? "Close" : "Reopen"}
                          </Button>
                        </div>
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
                    <TableHead>Hiring</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {companies.map((c) => (
                    <TableRow
                      key={c.id}
                      onClick={() => openEditCompany(c)}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <div className="text-[15px] font-medium text-foreground">
                          {c.name}
                        </div>
                        <div className="mt-0.5 text-[13px] text-muted-foreground">
                          {c.contact_email || c.website || "—"}
                        </div>
                      </TableCell>
                      <TableCell className="text-[14px] text-muted-foreground">
                        {c.industry || "—"}
                      </TableCell>
                      <TableCell className="text-[14px] text-muted-foreground">
                        {c.location || "—"}
                      </TableCell>
                      <TableCell>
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
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Edit company"
                            onClick={() => openEditCompany(c)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleCompany(c)}
                          >
                            {c.is_hiring ? "Pause" : "Mark hiring"}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Add / Edit Company Dialog */}
      <Dialog open={companyOpen} onOpenChange={setCompanyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCompanyId ? "Edit company" : "Add partner company"}
            </DialogTitle>
            <DialogDescription>
              Partner companies can host multiple placement drives.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCompany} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="c-name">Company name</Label>
              <Input
                id="c-name"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-industry">Industry</Label>
                <Input
                  id="c-industry"
                  value={cIndustry}
                  onChange={(e) => setCIndustry(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-location">Location</Label>
                <Input
                  id="c-location"
                  value={cLocation}
                  onChange={(e) => setCLocation(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-email">Contact email</Label>
                <Input
                  id="c-email"
                  type="email"
                  value={cEmail}
                  onChange={(e) => setCEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-web">Website</Label>
                <Input
                  id="c-web"
                  type="url"
                  value={cWebsite}
                  onChange={(e) => setCWebsite(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-desc">Description</Label>
              <Textarea
                id="c-desc"
                rows={2}
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCompanyOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingCompany}>
                {savingCompany && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {editingCompanyId ? "Save changes" : "Add company"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Drive Dialog */}
      <Dialog open={jobOpen} onOpenChange={setJobOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingJobId ? "Edit placement drive" : "Create placement drive"}
            </DialogTitle>
            <DialogDescription>
              The pgvector embedding is synced automatically for student AI
              matching.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveJob} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {!editingJobId && (
                <div className="space-y-1.5">
                  <Label htmlFor="j-company">Company</Label>
                  <NativeSelect
                    id="j-company"
                    value={jCompanyId}
                    onChange={(e) => setJCompanyId(e.target.value)}
                    required
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )}
              <div
                className={
                  editingJobId ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"
                }
              >
                <Label htmlFor="j-title">Role title</Label>
                <Input
                  id="j-title"
                  value={jTitle}
                  onChange={(e) => setJTitle(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="j-desc">Role description &amp; tech stack</Label>
              <Textarea
                id="j-desc"
                rows={3}
                value={jDesc}
                onChange={(e) => setJDesc(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="j-emp">Employment</Label>
                <NativeSelect
                  id="j-emp"
                  value={jEmpType}
                  onChange={(e) =>
                    setJEmpType(e.target.value as "FULL_TIME" | "INTERNSHIP")
                  }
                >
                  <option value="FULL_TIME">Full-time</option>
                  <option value="INTERNSHIP">Internship</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="j-mode">Work mode</Label>
                <NativeSelect
                  id="j-mode"
                  value={jType}
                  onChange={(e) =>
                    setJType(e.target.value as "REMOTE" | "ONSITE" | "HYBRID")
                  }
                >
                  <option value="HYBRID">Hybrid</option>
                  <option value="ONSITE">On-site</option>
                  <option value="REMOTE">Remote</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label htmlFor="j-ctc">CTC / Stipend</Label>
                <Input
                  id="j-ctc"
                  value={jCtc}
                  onChange={(e) => setJCtc(e.target.value)}
                  placeholder="12.0 LPA"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label htmlFor="j-loc">Location</Label>
                <Input
                  id="j-loc"
                  value={jLocation}
                  onChange={(e) => setJLocation(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="j-cgpa">Min CGPA</Label>
                <Input
                  id="j-cgpa"
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={jMinCgpa}
                  onChange={(e) => setJMinCgpa(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="j-bl">Max backlogs</Label>
                <Input
                  id="j-bl"
                  type="number"
                  min={0}
                  value={jMaxBacklogs}
                  onChange={(e) => setJMaxBacklogs(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 col-span-2 sm:col-span-1">
                <Label htmlFor="j-due">Deadline</Label>
                <Input
                  id="j-due"
                  type="date"
                  value={jDeadline}
                  onChange={(e) => setJDeadline(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Eligible courses</Label>
              <div className="flex gap-2">
                {(["MCA", "MSC"] as const).map((course) => {
                  const active = jCourses.includes(course);
                  return (
                    <Button
                      key={course}
                      type="button"
                      size="xs"
                      variant={active ? "default" : "outline"}
                      onClick={() => toggleCourse(course)}
                    >
                      {course}
                    </Button>
                  );
                })}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setJobOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingJob}>
                {savingJob && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingJobId ? "Save changes" : "Publish drive"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* AI Matched Candidates Dialog */}
      <Dialog
        open={Boolean(matchJob)}
        onOpenChange={(open) => {
          if (!open) setMatchJob(null);
        }}
      >
        {matchJob && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-400" />
                AI-Matched Candidates — {matchJob.title}
              </DialogTitle>
              <DialogDescription>
                Approved students ranked by pgvector cosine similarity against
                this role description.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 overflow-hidden rounded-lg border border-border">
              {loadingMatches ? (
                <div className="p-4 space-y-2.5">
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ) : candidates.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground px-4">
                  No student vector embeddings found yet. Run &ldquo;Sync AI
                  vectors&rdquo; from Overview to embed profiles and drives.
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
