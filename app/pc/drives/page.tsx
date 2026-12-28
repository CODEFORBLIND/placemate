"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  IconArrowLeft,
  IconArrowRight,
  IconBuilding,
  IconEdit,
  IconLoader,
  IconPlay,
  IconPlus,
  IconSparkles,
  IconStop,
} from "@/components/icons";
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
import {
  FieldError,
  FieldHint,
  FormAlert,
  StepProgress,
  fieldErrorClass,
} from "@/components/ui/form-feedback";
import { InlineDataBar } from "@/components/data-viz";
import {
  StatusBadge,
  ScoreValue,
  formatDate,
  formatJobMode,
} from "@/components/status-badges";
import { apiData, apiRequest, ApiError } from "@/lib/client-api";
import {
  extractApiErrors,
  parseNumberInput,
  parseOptionalNumberInput,
  validateForm,
  type FieldErrors,
} from "@/lib/form-validation";
import {
  createCompanySchema,
  updateCompanySchema,
} from "@/schemas/company.schema";
import { createJobSchema, updateJobSchema } from "@/schemas/job.schema";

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

const DRIVE_STEPS = [
  { title: "Role & company" },
  { title: "Mode & package" },
  { title: "Eligibility" },
];

export default function PcDrivesPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [companyOpen, setCompanyOpen] = useState(false);
  const [editingCompanyId, setEditingCompanyId] = useState<number | null>(null);
  const [cName, setCName] = useState("");
  const [cIndustry, setCIndustry] = useState("");
  const [cLocation, setCLocation] = useState("");
  const [cWebsite, setCWebsite] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [cError, setCError] = useState<string | null>(null);
  const [cFieldErrors, setCFieldErrors] = useState<FieldErrors>({});
  const [savingCompany, setSavingCompany] = useState(false);

  const [jobOpen, setJobOpen] = useState(false);
  const [jobStep, setJobStep] = useState(0);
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
  const [jError, setJError] = useState<string | null>(null);
  const [jFieldErrors, setJFieldErrors] = useState<FieldErrors>({});
  const [savingJob, setSavingJob] = useState(false);
  const [togglingJobId, setTogglingJobId] = useState<number | null>(null);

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

  const clearCError = (field: string) => {
    setCFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const clearJError = (field: string) => {
    setJFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const openCreateCompany = () => {
    setEditingCompanyId(null);
    setCName("");
    setCIndustry("");
    setCLocation("");
    setCWebsite("");
    setCEmail("");
    setCDesc("");
    setCError(null);
    setCFieldErrors({});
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
    setCError(null);
    setCFieldErrors({});
    setCompanyOpen(true);
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setCError(null);
    setNotice(null);

    const payload = {
      name: cName.trim(),
      industry: cIndustry.trim() || null,
      location: cLocation.trim() || null,
      website: cWebsite.trim() || null,
      contactEmail: cEmail.trim() || null,
      description: cDesc.trim() || null,
    };

    const schema = editingCompanyId ? updateCompanySchema : createCompanySchema;
    const check = validateForm(schema, payload);
    if (!check.ok) {
      setCFieldErrors(check.errors);
      setCError(check.message);
      return;
    }

    setCFieldErrors({});
    setSavingCompany(true);
    try {
      if (editingCompanyId) {
        await apiRequest(`/api/companies/${editingCompanyId}`, {
          method: "PATCH",
          body: JSON.stringify(check.data),
        });
        setNotice(`Updated partner company "${cName.trim()}".`);
      } else {
        await apiRequest("/api/companies", {
          method: "POST",
          body: JSON.stringify({ ...check.data, isHiring: true }),
        });
        setNotice(`Added partner company "${cName.trim()}".`);
      }
      setCompanyOpen(false);
      await loadAll();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setCFieldErrors(parsed.fieldErrors);
      setCError(parsed.message);
    } finally {
      setSavingCompany(false);
    }
  };

  const openCreateJob = () => {
    setEditingJobId(null);
    setJobStep(0);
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
    setJError(null);
    setJFieldErrors({});
    setJobOpen(true);
  };

  const openEditJob = (job: JobRow) => {
    setEditingJobId(job.id);
    setJobStep(0);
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
    setJError(null);
    setJFieldErrors({});
    setJobOpen(true);
  };

  const buildJobPayload = () => ({
    companyId: parseNumberInput(jCompanyId),
    title: jTitle.trim(),
    description: jDesc.trim(),
    jobType: jType,
    employmentType: jEmpType,
    ctc: jCtc.trim() || null,
    location: jLocation.trim() || null,
    minCgpa: parseOptionalNumberInput(jMinCgpa),
    maxBacklogs: parseOptionalNumberInput(jMaxBacklogs),
    applicationDeadline: jDeadline.trim() || null,
    preferredCourses: jCourses,
  });

  const validateDriveStep = (targetStep: number): boolean => {
    const payload = buildJobPayload();
    const schema = editingJobId ? updateJobSchema : createJobSchema;
    const check = validateForm(schema, payload);
    const allErrors: FieldErrors = check.ok ? {} : { ...check.errors };

    const stepKeys: Record<number, string[]> = {
      0: ["companyId", "title", "description"],
      1: ["jobType", "employmentType", "location", "ctc", "applicationDeadline"],
      2: ["preferredCourses", "minCgpa", "maxBacklogs"],
    };

    const relevant =
      targetStep === -1
        ? [...stepKeys[0], ...stepKeys[1], ...stepKeys[2]]
        : stepKeys[targetStep];

    const filtered: FieldErrors = {};
    for (const k of relevant) {
      if (allErrors[k]) filtered[k] = allErrors[k];
    }

    if (Object.keys(filtered).length > 0) {
      setJFieldErrors(filtered);
      const count = Object.keys(filtered).length;
      setJError(
        count > 1
          ? `Please fix the ${count} highlighted fields before continuing.`
          : Object.values(filtered)[0],
      );
      if (targetStep === -1) {
        if (stepKeys[0].some((k) => filtered[k])) setJobStep(0);
        else if (stepKeys[1].some((k) => filtered[k])) setJobStep(1);
        else setJobStep(2);
      }
      return false;
    }

    setJFieldErrors({});
    setJError(null);
    return true;
  };

  const handleSaveJob = async () => {
    setJError(null);
    setNotice(null);
    if (!validateDriveStep(-1)) return;

    const payload = buildJobPayload();
    setSavingJob(true);
    try {
      if (editingJobId) {
        const { companyId: _ignore, ...updateBody } = payload;
        void _ignore;
        await apiRequest(`/api/jobs/${editingJobId}`, {
          method: "PATCH",
          body: JSON.stringify(updateBody),
        });
        setNotice(`Updated placement drive "${jTitle.trim()}".`);
      } else {
        await apiRequest("/api/jobs", {
          method: "POST",
          body: JSON.stringify({ ...payload, isActive: true }),
        });
        setNotice(`Published placement drive "${jTitle.trim()}".`);
      }
      setJobOpen(false);
      await loadAll();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setJFieldErrors(parsed.fieldErrors);
      setJError(parsed.message);
    } finally {
      setSavingJob(false);
    }
  };

  const handleToggleJobActive = async (job: JobRow) => {
    setTogglingJobId(job.id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/jobs/${job.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !job.is_active }),
      });
      setNotice(
        job.is_active
          ? `Paused "${job.title}". Students can no longer apply.`
          : `Re-opened "${job.title}" for student applications.`,
      );
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not update drive status.",
      );
    } finally {
      setTogglingJobId(null);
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
          : "Could not load matched candidates.",
      );
    } finally {
      setLoadingMatches(false);
    }
  };

  const toggleCourse = (c: "MCA" | "MSC") => {
    clearJError("preferredCourses");
    setJCourses((prev) =>
      prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c],
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
            Drives &amp; partner companies
          </h1>
          <p className="mt-1 text-[14px] text-muted-foreground">
            Publish placement drives with academic cutoffs, inspect AI-ranked
            candidates, and maintain hiring partner records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={openCreateCompany}>
            <IconBuilding className="h-4 w-4" />
            Add company
          </Button>
          <Button
            size="sm"
            onClick={openCreateJob}
            disabled={companies.length === 0}
            title={
              companies.length === 0
                ? "Add a company first"
                : "Post a placement drive"
            }
          >
            <IconPlus className="h-4 w-4" />
            Post drive
          </Button>
        </div>
      </div>

      {error && <FormAlert type="error" message={error} />}
      {notice && <FormAlert type="success" message={notice} />}

      <Tabs defaultValue="drives" className="w-full">
        <TabsList>
          <TabsTrigger value="drives">Drives ({jobs.length})</TabsTrigger>
          <TabsTrigger value="companies">
            Partner companies ({companies.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="drives">
          <div className="dossier-surface overflow-hidden">
            {loading ? (
              <div className="p-5 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <div className="py-16 text-center px-5 space-y-2.5">
                <p className="text-[16px] font-semibold">
                  No placement drives posted yet
                </p>
                <p className="text-[14px] text-muted-foreground">
                  Publish your first campus opening for eligible MCA and MSc
                  students.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Role &amp; Company</TableHead>
                    <TableHead>Mode &amp; Location</TableHead>
                    <TableHead className="text-right">Package</TableHead>
                    <TableHead className="text-right">Cutoffs</TableHead>
                    <TableHead className="text-right">Deadline</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell>
                        <div className="text-[14.5px] font-semibold text-foreground">
                          {job.title}
                        </div>
                        <div className="text-[12.5px] text-muted-foreground">
                          {job.company?.name ?? "—"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-[13.5px] text-foreground">
                          {job.location || "Remote / TBD"}
                        </div>
                        <div className="text-[12px] text-muted-foreground">
                          {formatJobMode(job.employment_type, job.job_type)}
                        </div>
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
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => handleInspectMatches(job)}
                          >
                            <IconSparkles className="h-3.5 w-3.5 text-primary" />
                            Matches
                          </Button>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => openEditJob(job)}
                          >
                            <IconEdit className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            size="xs"
                            variant={job.is_active ? "outline" : "positive"}
                            disabled={togglingJobId === job.id}
                            onClick={() => handleToggleJobActive(job)}
                          >
                            {togglingJobId === job.id ? (
                              <IconLoader className="h-3.5 w-3.5 animate-spin" />
                            ) : job.is_active ? (
                              <IconStop className="h-3.5 w-3.5" />
                            ) : (
                              <IconPlay className="h-3.5 w-3.5" />
                            )}
                            {job.is_active ? "Pause" : "Re-open"}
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
          <div className="dossier-surface overflow-hidden">
            {loading ? (
              <div className="p-5 space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : companies.length === 0 ? (
              <div className="py-16 text-center px-5 space-y-2.5">
                <p className="text-[16px] font-semibold">
                  No partner companies yet
                </p>
                <p className="text-[14px] text-muted-foreground">
                  Add a hiring partner company before posting drives for it.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Company</TableHead>
                    <TableHead>Industry</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Contact email</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {companies.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <div className="text-[14.5px] font-semibold text-foreground">
                          {c.name}
                        </div>
                        {c.website && (
                          <div className="text-[12.5px] text-muted-foreground">
                            {c.website}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-[13.5px] text-muted-foreground">
                        {c.industry || "—"}
                      </TableCell>
                      <TableCell className="text-[13.5px] text-muted-foreground">
                        {c.location || "—"}
                      </TableCell>
                      <TableCell className="text-[13px] text-muted-foreground">
                        {c.contact_email || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => openEditCompany(c)}
                        >
                          <IconEdit className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* ADD / EDIT COMPANY DIALOG */}
      <Dialog open={companyOpen} onOpenChange={setCompanyOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingCompanyId
                ? "Edit partner company"
                : "Add partner company"}
            </DialogTitle>
            <DialogDescription>
              Record hiring partner details so you can attach campus drives to
              this company.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSaveCompany}
            noValidate
            className="mt-4 space-y-4"
          >
            {cError && <FormAlert type="error" message={cError} />}

            <div>
              <Label htmlFor="c-name">Company name *</Label>
              <Input
                id="c-name"
                placeholder="e.g., Vercel Labs"
                value={cName}
                onChange={(e) => {
                  setCName(e.target.value);
                  clearCError("name");
                }}
                aria-invalid={Boolean(cFieldErrors.name)}
                className={`mt-1.5 ${fieldErrorClass(cFieldErrors.name)}`}
              />
              <FieldError message={cFieldErrors.name} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="c-industry">Industry</Label>
                <Input
                  id="c-industry"
                  placeholder="e.g., Cloud & AI"
                  value={cIndustry}
                  onChange={(e) => {
                    setCIndustry(e.target.value);
                    clearCError("industry");
                  }}
                  aria-invalid={Boolean(cFieldErrors.industry)}
                  className={`mt-1.5 ${fieldErrorClass(cFieldErrors.industry)}`}
                />
                <FieldError message={cFieldErrors.industry} />
              </div>

              <div>
                <Label htmlFor="c-location">Headquarters / Location</Label>
                <Input
                  id="c-location"
                  placeholder="e.g., Pune / Remote"
                  value={cLocation}
                  onChange={(e) => {
                    setCLocation(e.target.value);
                    clearCError("location");
                  }}
                  aria-invalid={Boolean(cFieldErrors.location)}
                  className={`mt-1.5 ${fieldErrorClass(cFieldErrors.location)}`}
                />
                <FieldError message={cFieldErrors.location} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="c-website">Website URL</Label>
                <Input
                  id="c-website"
                  placeholder="https://company.com"
                  value={cWebsite}
                  onChange={(e) => {
                    setCWebsite(e.target.value);
                    clearCError("website");
                  }}
                  aria-invalid={Boolean(cFieldErrors.website)}
                  className={`mt-1.5 ${fieldErrorClass(cFieldErrors.website)}`}
                />
                <FieldError message={cFieldErrors.website} />
              </div>

              <div>
                <Label htmlFor="c-email">HR / Campus contact email</Label>
                <Input
                  id="c-email"
                  type="email"
                  placeholder="campus@company.com"
                  value={cEmail}
                  onChange={(e) => {
                    setCEmail(e.target.value);
                    clearCError("contactEmail");
                  }}
                  aria-invalid={Boolean(cFieldErrors.contactEmail)}
                  className={`mt-1.5 ${fieldErrorClass(cFieldErrors.contactEmail)}`}
                />
                <FieldError message={cFieldErrors.contactEmail} />
              </div>
            </div>

            <div>
              <Label htmlFor="c-desc">Brief overview</Label>
              <Textarea
                id="c-desc"
                rows={3}
                placeholder="What does this company build or hire for? (min 10 characters if filled)"
                value={cDesc}
                onChange={(e) => {
                  setCDesc(e.target.value);
                  clearCError("description");
                }}
                aria-invalid={Boolean(cFieldErrors.description)}
                className={`mt-1.5 ${fieldErrorClass(cFieldErrors.description)}`}
              />
              <FieldError message={cFieldErrors.description} />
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
                  <IconLoader className="h-4 w-4 animate-spin" />
                )}
                {editingCompanyId ? "Save company changes" : "Add company"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ADD / EDIT DRIVE 3-STEP WIZARD DIALOG */}
      <Dialog open={jobOpen} onOpenChange={setJobOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingJobId ? "Edit placement drive" : "Post a placement drive"}
            </DialogTitle>
            <DialogDescription>
              Complete each step so students see clear role details, package,
              and eligibility cutoffs.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-5">
            <StepProgress
              steps={DRIVE_STEPS}
              currentStep={jobStep}
              onStepClick={(idx) => {
                setJError(null);
                setJobStep(idx);
              }}
            />

            {jError && <FormAlert type="error" message={jError} />}

            {jobStep === 0 && (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="j-company">Partner company *</Label>
                  <NativeSelect
                    id="j-company"
                    value={jCompanyId}
                    disabled={Boolean(editingJobId)}
                    onChange={(e) => {
                      setJCompanyId(e.target.value);
                      clearJError("companyId");
                    }}
                    className={`mt-1.5 ${fieldErrorClass(jFieldErrors.companyId)}`}
                  >
                    <option value="">Select a company...</option>
                    {companies.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </NativeSelect>
                  <FieldError message={jFieldErrors.companyId} />
                </div>

                <div>
                  <Label htmlFor="j-title">Role title *</Label>
                  <Input
                    id="j-title"
                    placeholder="e.g., Backend Software Engineer (Node.js)"
                    value={jTitle}
                    onChange={(e) => {
                      setJTitle(e.target.value);
                      clearJError("title");
                    }}
                    aria-invalid={Boolean(jFieldErrors.title)}
                    className={`mt-1.5 ${fieldErrorClass(jFieldErrors.title)}`}
                  />
                  <FieldError message={jFieldErrors.title} />
                </div>

                <div>
                  <Label htmlFor="j-desc">Role description &amp; skills *</Label>
                  <Textarea
                    id="j-desc"
                    rows={4}
                    placeholder="Describe responsibilities, required tech stack, and selection rounds (at least 20 characters)..."
                    value={jDesc}
                    onChange={(e) => {
                      setJDesc(e.target.value);
                      clearJError("description");
                    }}
                    aria-invalid={Boolean(jFieldErrors.description)}
                    className={`mt-1.5 ${fieldErrorClass(jFieldErrors.description)}`}
                  />
                  <FieldError message={jFieldErrors.description} />
                </div>
              </div>
            )}

            {jobStep === 1 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="j-emp">Employment type *</Label>
                  <NativeSelect
                    id="j-emp"
                    value={jEmpType}
                    onChange={(e) => {
                      setJEmpType(
                        e.target.value as "FULL_TIME" | "INTERNSHIP",
                      );
                      clearJError("employmentType");
                    }}
                    className="mt-1.5"
                  >
                    <option value="FULL_TIME">Full-time</option>
                    <option value="INTERNSHIP">Internship</option>
                  </NativeSelect>
                  <FieldError message={jFieldErrors.employmentType} />
                </div>

                <div>
                  <Label htmlFor="j-type">Work mode *</Label>
                  <NativeSelect
                    id="j-type"
                    value={jType}
                    onChange={(e) => {
                      setJType(
                        e.target.value as "REMOTE" | "ONSITE" | "HYBRID",
                      );
                      clearJError("jobType");
                      clearJError("location");
                    }}
                    className="mt-1.5"
                  >
                    <option value="HYBRID">Hybrid</option>
                    <option value="ONSITE">On-site</option>
                    <option value="REMOTE">Remote</option>
                  </NativeSelect>
                  <FieldError message={jFieldErrors.jobType} />
                </div>

                <div>
                  <Label htmlFor="j-loc">
                    Work location {jType !== "REMOTE" ? "*" : "(optional)"}
                  </Label>
                  <Input
                    id="j-loc"
                    placeholder={
                      jType === "REMOTE" ? "Remote" : "e.g., Pune, Bengaluru"
                    }
                    value={jLocation}
                    onChange={(e) => {
                      setJLocation(e.target.value);
                      clearJError("location");
                    }}
                    aria-invalid={Boolean(jFieldErrors.location)}
                    className={`mt-1.5 ${fieldErrorClass(jFieldErrors.location)}`}
                  />
                  <FieldError message={jFieldErrors.location} />
                </div>

                <div>
                  <Label htmlFor="j-ctc">Package / Stipend</Label>
                  <Input
                    id="j-ctc"
                    placeholder="e.g., 12.5 LPA or 35,000 / month"
                    value={jCtc}
                    onChange={(e) => {
                      setJCtc(e.target.value);
                      clearJError("ctc");
                    }}
                    aria-invalid={Boolean(jFieldErrors.ctc)}
                    className={`mt-1.5 ${fieldErrorClass(jFieldErrors.ctc)}`}
                  />
                  <FieldError message={jFieldErrors.ctc} />
                  <FieldHint hidden={Boolean(jFieldErrors.ctc)}>
                    Include a number (e.g., 14 LPA or 40,000/month).
                  </FieldHint>
                </div>

                <div className="sm:col-span-2">
                  <Label htmlFor="j-deadline">Application deadline</Label>
                  <Input
                    id="j-deadline"
                    type="date"
                    value={jDeadline}
                    onChange={(e) => {
                      setJDeadline(e.target.value);
                      clearJError("applicationDeadline");
                    }}
                    aria-invalid={Boolean(jFieldErrors.applicationDeadline)}
                    className={`mt-1.5 ${fieldErrorClass(jFieldErrors.applicationDeadline)}`}
                  />
                  <FieldError message={jFieldErrors.applicationDeadline} />
                </div>
              </div>
            )}

            {jobStep === 2 && (
              <div className="space-y-4">
                <div>
                  <Label>Eligible degree programs *</Label>
                  <div className="mt-2 flex items-center gap-2.5">
                    {(["MCA", "MSC"] as const).map((c) => {
                      const active = jCourses.includes(c);
                      return (
                        <Button
                          key={c}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          onClick={() => toggleCourse(c)}
                        >
                          {c === "MSC" ? "MSc (CS)" : "MCA"}
                        </Button>
                      );
                    })}
                  </div>
                  <FieldError message={jFieldErrors.preferredCourses} />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="j-cgpa">Minimum CGPA (0–10)</Label>
                    <Input
                      id="j-cgpa"
                      type="text"
                      inputMode="decimal"
                      placeholder="e.g., 7.0 (leave blank for none)"
                      value={jMinCgpa}
                      onChange={(e) => {
                        setJMinCgpa(e.target.value);
                        clearJError("minCgpa");
                      }}
                      aria-invalid={Boolean(jFieldErrors.minCgpa)}
                      className={`mt-1.5 font-mono ${fieldErrorClass(jFieldErrors.minCgpa)}`}
                    />
                    <FieldError message={jFieldErrors.minCgpa} />
                  </div>

                  <div>
                    <Label htmlFor="j-backlogs">
                      Maximum active backlogs (0–10)
                    </Label>
                    <Input
                      id="j-backlogs"
                      type="text"
                      inputMode="numeric"
                      placeholder="e.g., 0"
                      value={jMaxBacklogs}
                      onChange={(e) => {
                        setJMaxBacklogs(e.target.value);
                        clearJError("maxBacklogs");
                      }}
                      aria-invalid={Boolean(jFieldErrors.maxBacklogs)}
                      className={`mt-1.5 font-mono ${fieldErrorClass(jFieldErrors.maxBacklogs)}`}
                    />
                    <FieldError message={jFieldErrors.maxBacklogs} />
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="sm:justify-between">
            <div>
              {jobStep > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setJError(null);
                    setJobStep((s) => s - 1);
                  }}
                >
                  <IconArrowLeft className="h-4 w-4" />
                  Back
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setJobOpen(false)}
                >
                  Cancel
                </Button>
              )}
            </div>

            {jobStep < DRIVE_STEPS.length - 1 ? (
              <Button
                type="button"
                onClick={() => {
                  if (validateDriveStep(jobStep)) {
                    setJobStep((s) => s + 1);
                  }
                }}
              >
                Continue
                <IconArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                disabled={savingJob}
                onClick={handleSaveJob}
              >
                {savingJob && <IconLoader className="h-4 w-4 animate-spin" />}
                {editingJobId ? "Save drive changes" : "Publish drive"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI MATCHED CANDIDATES SLIDE-OVER DRAWER */}
      <Dialog
        open={Boolean(matchJob)}
        onOpenChange={(open) => {
          if (!open) setMatchJob(null);
        }}
      >
        {matchJob && (
          <DialogContent variant="drawer" className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Top matching students — {matchJob.title}</DialogTitle>
              <DialogDescription>
                Verified students ranked by semantic resume match to this drive.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5">
              {loadingMatches ? (
                <div className="space-y-2.5">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : candidates.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-muted-foreground">
                  No fit scores computed for this drive yet. Use “Sync AI match
                  scores” on Overview to generate matches.
                </p>
              ) : (
                <div className="dossier-surface overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Program</TableHead>
                        <TableHead>CGPA / BL</TableHead>
                        <TableHead>ATS</TableHead>
                        <TableHead className="text-right">Fit score</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {candidates.map((c) => (
                        <TableRow key={c.studentId}>
                          <TableCell>
                            <div className="font-semibold text-foreground">
                              {c.fullName}
                            </div>
                            <div className="font-mono text-[12px] text-muted-foreground">
                              {c.rollNo}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{c.courseName}</Badge>
                          </TableCell>
                          <TableCell className="font-mono text-[13px] tabular-nums">
                            {c.cgpa ?? "—"} / {c.activeBacklogs}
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
