"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconAlert,
  IconArrowLeft,
  IconArrowRight,
  IconClock,
  IconFile,
  IconLoader,
  IconLogout,
  IconRefresh,
  IconSend,
  IconUpload,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/feedback";
import {
  FieldError,
  FormAlert,
  StepProgress,
  fieldErrorClass,
} from "@/components/ui/form-feedback";
import { BrandMark } from "@/components/brand-mark";
import { ModeToggle } from "@/components/theme-toggle";
import { StatusBadge } from "@/components/status-badges";
import { apiRequest, openStudentResume } from "@/lib/client-api";
import {
  extractApiErrors,
  parseNumberInput,
  parseOptionalNumberInput,
  validateForm,
  type FieldErrors,
} from "@/lib/form-validation";
import {
  MAX_ENROLLMENT_YEAR,
  MIN_ENROLLMENT_YEAR,
  registerProfileSchema,
} from "@/schemas/student.schema";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";

const ONBOARDING_STEPS = [
  { title: "Personal details" },
  { title: "Academic record" },
  { title: "Resume & submit" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { session, loading, refresh } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [fullName, setFullName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [courseName, setCourseName] = useState<"MCA" | "MSC">("MCA");
  const [contactNo, setContactNo] = useState("");
  const [enrollmentYear, setEnrollmentYear] = useState("2024");
  const [graduationYear, setGraduationYear] = useState("2026");
  const [cgpa, setCgpa] = useState("");
  const [backlogs, setBacklogs] = useState("0");
  const [activeBacklogs, setActiveBacklogs] = useState("0");
  const [preferredRoles, setPreferredRoles] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace("/login");
      return;
    }
    if (
      session.role !== "STUDENT" ||
      session.student?.profile_status === "APPROVED"
    ) {
      router.replace(homeRouteForSession(session));
      return;
    }
    if (session.student) {
      setFullName(session.student.full_name);
      setRollNo(session.student.roll_no);
      setCourseName(session.student.course_name);
      setContactNo(session.student.contact_no ?? "");
      setEnrollmentYear(String(session.student.enrollment_year));
      setGraduationYear(String(session.student.graduation_year));
      setCgpa(
        session.student.cgpa !== null ? String(session.student.cgpa) : "",
      );
      setBacklogs(String(session.student.backlogs));
      setActiveBacklogs(String(session.student.active_backlogs));
      setPreferredRoles((session.student.preferred_roles ?? []).join(", "));
    }
  }, [loading, session, router]);

  if (loading || !session) {
    return (
      <div className="min-h-screen bg-background">
        <div className="h-14 border-b border-shell-border bg-shell" />
        <div className="mx-auto max-w-2xl px-5 py-12">
          <Skeleton className="h-[460px] w-full rounded-[10px]" />
        </div>
      </div>
    );
  }

  const student = session.student;

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const buildPayload = () => {
    const parsedRoles = preferredRoles
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean);

    return {
      fullName: fullName.trim(),
      rollNo: rollNo.trim(),
      contactNo: contactNo.trim() || null,
      courseName,
      enrollmentYear: parseNumberInput(enrollmentYear),
      graduationYear: parseNumberInput(graduationYear),
      cgpa: parseOptionalNumberInput(cgpa),
      backlogs: parseNumberInput(backlogs || "0"),
      activeBacklogs: parseNumberInput(activeBacklogs || "0"),
      preferredRoles: parsedRoles.length ? parsedRoles : null,
    };
  };

  const validateStepFields = (
    targetStep: number,
    requireCgpaAndResume = false,
  ): boolean => {
    const payload = buildPayload();
    const result = validateForm(registerProfileSchema, payload);
    const allErrors: FieldErrors = result.ok ? {} : { ...result.errors };

    if (requireCgpaAndResume && payload.cgpa === null && !allErrors.cgpa) {
      allErrors.cgpa = "Enter your CGPA (0–10) before submitting";
    }
    if (
      requireCgpaAndResume &&
      !student?.resume_storage_path &&
      !selectedFile
    ) {
      allErrors.resume = "Upload your resume PDF before submitting";
    }

    const stepKeys: Record<number, string[]> = {
      0: [
        "fullName",
        "rollNo",
        "courseName",
        "contactNo",
        "enrollmentYear",
        "graduationYear",
      ],
      1: ["cgpa", "backlogs", "activeBacklogs", "preferredRoles"],
      2: ["resume"],
    };

    const relevantKeys =
      targetStep === -1
        ? [...stepKeys[0], ...stepKeys[1], ...stepKeys[2]]
        : stepKeys[targetStep];

    const filtered: FieldErrors = {};
    for (const k of relevantKeys) {
      if (allErrors[k]) filtered[k] = allErrors[k];
    }

    if (Object.keys(filtered).length > 0) {
      setFieldErrors(filtered);
      const count = Object.keys(filtered).length;
      setError(
        count > 1
          ? `Fix the ${count} highlighted fields.`
          : Object.values(filtered)[0],
      );
      if (targetStep === -1) {
        if (stepKeys[0].some((k) => filtered[k])) setStep(0);
        else if (stepKeys[1].some((k) => filtered[k])) setStep(1);
        else setStep(2);
      }
      return false;
    }

    setFieldErrors({});
    setError(null);
    return true;
  };

  const handleNextStep = () => {
    setNotice(null);
    if (validateStepFields(step, false)) {
      setStep((s) => Math.min(ONBOARDING_STEPS.length - 1, s + 1));
    }
  };

  const persistProfileAndResume = async (): Promise<number> => {
    const payload = buildPayload();
    let studentId = student?.id;
    if (!studentId) {
      const res = await apiRequest<{ data: { id: number } }>("/api/students", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      studentId = res.data.id;
    } else {
      await apiRequest(`/api/students/${studentId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    }

    if (selectedFile) {
      const form = new FormData();
      form.append("file", selectedFile);
      await apiRequest(`/api/students/${studentId}/resume`, {
        method: "POST",
        body: form,
      });
      setSelectedFile(null);
    }

    return studentId;
  };

  const handleSaveDraft = async () => {
    setError(null);
    setNotice(null);
    if (!validateStepFields(-1, false)) return;

    setSaving(true);
    try {
      await persistProfileAndResume();
      await refresh();
      setNotice("Draft saved. You can finish and submit anytime.");
    } catch (err) {
      const parsed = extractApiErrors(err);
      setFieldErrors(parsed.fieldErrors);
      setError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitForApproval = async () => {
    setError(null);
    setNotice(null);
    if (!validateStepFields(-1, true)) return;

    setSubmitting(true);
    try {
      const studentId = await persistProfileAndResume();
      await apiRequest(`/api/students/${studentId}/submit`, {
        method: "POST",
      });
      await refresh();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setFieldErrors(parsed.fieldErrors);
      setError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async () => {
    setCheckingStatus(true);
    const updated = await refresh();
    setCheckingStatus(false);
    if (updated?.student?.profile_status === "APPROVED") {
      router.replace("/student");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Committed Botanical Pine Header */}
      <header className="sticky top-0 z-30 h-14 border-b border-shell-border bg-shell text-shell-foreground">
        <div className="mx-auto flex h-full max-w-[1040px] items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-7 w-7 text-shell-foreground" />
            <span className="text-[15.5px] font-semibold tracking-[-0.02em]">
              PlaceMate
            </span>
            <span className="hidden sm:inline-flex items-center rounded-full border border-shell-border bg-shell-accent/80 px-2 py-0.5 text-[11.5px] text-shell-muted">
              Student Onboarding
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ModeToggle tone="shell" />
            <Button
              variant="shell-ghost"
              size="sm"
              onClick={() => router.push("/logout")}
            >
              <IconLogout className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-10 sm:px-8">
        {student?.profile_status === "PENDING_APPROVAL" ? (
          <div className="dossier-surface p-7 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h1 className="text-[22px] font-semibold tracking-tight flex items-center gap-2.5">
                  <IconClock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  Profile submitted for verification
                </h1>
                <p className="text-[14px] text-muted-foreground">
                  The Placement Cell is reviewing your academic details and
                  resume PDF. You will receive an email once verified.
                </p>
              </div>
              <StatusBadge status="PENDING_APPROVAL" />
            </div>

            <div className="divide-y divide-border rounded-[7px] border border-border bg-muted/30 text-[13.5px]">
              <div className="flex justify-between px-4 py-3">
                <span className="text-muted-foreground">Student</span>
                <span className="font-medium text-foreground">
                  {student.full_name}
                </span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-muted-foreground">Roll number</span>
                <span className="font-mono font-medium">{student.roll_no}</span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-muted-foreground">Program &amp; batch</span>
                <span className="font-mono">
                  {student.course_name} ({student.enrollment_year}–
                  {student.graduation_year})
                </span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-muted-foreground">CGPA / Active backlogs</span>
                <span className="font-mono">
                  {student.cgpa ?? "—"} / {student.active_backlogs}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-muted-foreground">Resume PDF</span>
                {student.resume_storage_path ? (
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    className="h-auto p-0"
                    onClick={() => openStudentResume(student.id)}
                  >
                    <IconFile className="h-3.5 w-3.5" />
                    Open uploaded PDF
                  </Button>
                ) : (
                  <span className="text-muted-foreground">Not uploaded</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4">
              <span className="text-[13px] text-muted-foreground">
                {session.user.email}
              </span>
              <Button onClick={handleCheckStatus} disabled={checkingStatus}>
                <IconRefresh
                  className={`h-4 w-4 ${checkingStatus ? "animate-spin" : ""}`}
                />
                Check approval status
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-1">
              <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
                Complete your placement dossier
              </h1>
              <p className="text-[14px] text-muted-foreground">
                Verify your academic details and upload your resume once — used
                automatically across every eligible campus drive.
              </p>
            </div>

            <StepProgress
              steps={ONBOARDING_STEPS}
              currentStep={step}
              onStepClick={(idx) => {
                setError(null);
                setStep(idx);
              }}
            />

            <div className="dossier-surface p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="text-[18px] font-semibold tracking-tight">
                    {step === 0 && "Personal details"}
                    {step === 1 && "Academic record & role focus"}
                    {step === 2 && "Resume PDF & final review"}
                  </h2>
                  <p className="text-[13px] text-muted-foreground mt-0.5">
                    {session.user.email}
                  </p>
                </div>
                {student && <StatusBadge status={student.profile_status} />}
              </div>

              {student?.profile_remark && (
                <div className="flex items-start gap-2.5 rounded-[7px] border border-amber-700/25 bg-amber-50/90 p-3.5 text-[13.5px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200">
                  <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-semibold">
                      Changes requested by Placement Cell
                    </div>
                    <p className="mt-0.5 opacity-95">{student.profile_remark}</p>
                  </div>
                </div>
              )}

              {error && <FormAlert type="error" message={error} />}
              {notice && <FormAlert type="success" message={notice} />}

              {step === 0 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="fullName">Full name *</Label>
                    <Input
                      id="fullName"
                      placeholder="Aarav Sharma"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError("fullName");
                      }}
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      className={`mt-1.5 ${fieldErrorClass(fieldErrors.fullName)}`}
                    />
                    <FieldError message={fieldErrors.fullName} />
                  </div>

                  <div>
                    <Label htmlFor="rollNo">Roll number *</Label>
                    <Input
                      id="rollNo"
                      placeholder="25112012"
                      value={rollNo}
                      onChange={(e) => {
                        setRollNo(e.target.value);
                        clearFieldError("rollNo");
                      }}
                      aria-invalid={Boolean(fieldErrors.rollNo)}
                      className={`mt-1.5 font-mono ${fieldErrorClass(fieldErrors.rollNo)}`}
                    />
                    <FieldError message={fieldErrors.rollNo} />
                  </div>

                  <div>
                    <Label htmlFor="courseName">Program *</Label>
                    <NativeSelect
                      id="courseName"
                      value={courseName}
                      onChange={(e) => {
                        setCourseName(e.target.value as "MCA" | "MSC");
                        clearFieldError("courseName");
                      }}
                      className="mt-1.5"
                    >
                      <option value="MCA">MCA</option>
                      <option value="MSC">MSc (Computer Science)</option>
                    </NativeSelect>
                    <FieldError message={fieldErrors.courseName} />
                  </div>

                  <div>
                    <Label htmlFor="contactNo">Mobile number</Label>
                    <Input
                      id="contactNo"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={contactNo}
                      onChange={(e) => {
                        setContactNo(e.target.value);
                        clearFieldError("contactNo");
                      }}
                      aria-invalid={Boolean(fieldErrors.contactNo)}
                      className={`mt-1.5 ${fieldErrorClass(fieldErrors.contactNo)}`}
                    />
                    <FieldError message={fieldErrors.contactNo} />
                  </div>

                  <div>
                    <Label htmlFor="enrollmentYear">
                      Enrollment year ({MIN_ENROLLMENT_YEAR}–
                      {MAX_ENROLLMENT_YEAR}) *
                    </Label>
                    <Input
                      id="enrollmentYear"
                      type="text"
                      inputMode="numeric"
                      placeholder="2024"
                      value={enrollmentYear}
                      onChange={(e) => {
                        setEnrollmentYear(e.target.value);
                        clearFieldError("enrollmentYear");
                        clearFieldError("graduationYear");
                      }}
                      aria-invalid={Boolean(fieldErrors.enrollmentYear)}
                      className={`mt-1.5 font-mono ${fieldErrorClass(fieldErrors.enrollmentYear)}`}
                    />
                    <FieldError message={fieldErrors.enrollmentYear} />
                  </div>

                  <div>
                    <Label htmlFor="graduationYear">Graduation year *</Label>
                    <Input
                      id="graduationYear"
                      type="text"
                      inputMode="numeric"
                      placeholder="2026"
                      value={graduationYear}
                      onChange={(e) => {
                        setGraduationYear(e.target.value);
                        clearFieldError("graduationYear");
                      }}
                      aria-invalid={Boolean(fieldErrors.graduationYear)}
                      className={`mt-1.5 font-mono ${fieldErrorClass(fieldErrors.graduationYear)}`}
                    />
                    <FieldError message={fieldErrors.graduationYear} />
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="cgpa">CGPA (0–10) *</Label>
                      <Input
                        id="cgpa"
                        type="text"
                        inputMode="decimal"
                        placeholder="8.45"
                        value={cgpa}
                        onChange={(e) => {
                          setCgpa(e.target.value);
                          clearFieldError("cgpa");
                        }}
                        aria-invalid={Boolean(fieldErrors.cgpa)}
                        className={`mt-1.5 font-mono ${fieldErrorClass(fieldErrors.cgpa)}`}
                      />
                      <FieldError message={fieldErrors.cgpa} />
                    </div>

                    <div>
                      <Label htmlFor="backlogs">Total backlogs</Label>
                      <Input
                        id="backlogs"
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={backlogs}
                        onChange={(e) => {
                          setBacklogs(e.target.value);
                          clearFieldError("backlogs");
                          clearFieldError("activeBacklogs");
                        }}
                        aria-invalid={Boolean(fieldErrors.backlogs)}
                        className={`mt-1.5 font-mono ${fieldErrorClass(fieldErrors.backlogs)}`}
                      />
                      <FieldError message={fieldErrors.backlogs} />
                    </div>

                    <div>
                      <Label htmlFor="activeBacklogs">Active backlogs</Label>
                      <Input
                        id="activeBacklogs"
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={activeBacklogs}
                        onChange={(e) => {
                          setActiveBacklogs(e.target.value);
                          clearFieldError("activeBacklogs");
                        }}
                        aria-invalid={Boolean(fieldErrors.activeBacklogs)}
                        className={`mt-1.5 font-mono ${fieldErrorClass(fieldErrors.activeBacklogs)}`}
                      />
                      <FieldError message={fieldErrors.activeBacklogs} />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="preferredRoles">
                      Preferred roles (comma-separated)
                    </Label>
                    <Input
                      id="preferredRoles"
                      placeholder="Backend Engineer, Full Stack Developer, Data Engineer"
                      value={preferredRoles}
                      onChange={(e) => {
                        setPreferredRoles(e.target.value);
                        clearFieldError("preferredRoles");
                      }}
                      aria-invalid={Boolean(fieldErrors.preferredRoles)}
                      className={`mt-1.5 ${fieldErrorClass(fieldErrors.preferredRoles)}`}
                    />
                    <FieldError message={fieldErrors.preferredRoles} />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <Label>Resume PDF (max 5 MB) *</Label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        if (file && file.type !== "application/pdf") {
                          setFieldErrors({
                            resume: "Only PDF files are accepted.",
                          });
                          return;
                        }
                        if (file && file.size > 5 * 1024 * 1024) {
                          setFieldErrors({
                            resume: "Resume PDF must be smaller than 5 MB.",
                          });
                          return;
                        }
                        clearFieldError("resume");
                        setError(null);
                        setSelectedFile(file);
                      }}
                    />
                    <div
                      className={`mt-1.5 flex items-center justify-between gap-3 rounded-[7px] border border-dashed p-4 ${fieldErrors.resume ? "border-destructive bg-destructive/5" : "border-input bg-muted/30"}`}
                    >
                      <div className="flex items-center gap-2.5 text-[13.5px]">
                        <IconFile className="h-4 w-4 text-primary" />
                        <span className="font-medium">
                          {selectedFile
                            ? selectedFile.name
                            : student?.resume_storage_path
                              ? "Resume PDF already uploaded"
                              : "No PDF selected yet"}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <IconUpload className="h-4 w-4" />
                        {student?.resume_storage_path || selectedFile
                          ? "Replace PDF"
                          : "Choose PDF"}
                      </Button>
                    </div>
                    <FieldError message={fieldErrors.resume} />
                  </div>

                  <div className="divide-y divide-border rounded-[7px] border border-border bg-muted/30 text-[13.5px]">
                    <div className="flex justify-between px-4 py-2.5">
                      <span className="text-muted-foreground">
                        Name &amp; Roll
                      </span>
                      <span className="font-medium">
                        {fullName || "—"} ({rollNo || "—"})
                      </span>
                    </div>
                    <div className="flex justify-between px-4 py-2.5">
                      <span className="text-muted-foreground">Batch</span>
                      <span className="font-mono">
                        {courseName} · {enrollmentYear}–{graduationYear}
                      </span>
                    </div>
                    <div className="flex justify-between px-4 py-2.5">
                      <span className="text-muted-foreground">
                        CGPA / Backlogs
                      </span>
                      <span className="font-mono">
                        {cgpa || "—"} · {activeBacklogs || 0} active /{" "}
                        {backlogs || 0} total
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-border pt-5">
                <div className="flex items-center gap-2">
                  {step > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setError(null);
                        setStep((s) => s - 1);
                      }}
                      disabled={saving || submitting}
                    >
                      <IconArrowLeft className="h-4 w-4" />
                      Back
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleSaveDraft}
                    disabled={saving || submitting}
                  >
                    {saving && <IconLoader className="h-4 w-4 animate-spin" />}
                    Save draft
                  </Button>
                </div>

                {step < ONBOARDING_STEPS.length - 1 ? (
                  <Button type="button" onClick={handleNextStep}>
                    Continue
                    <IconArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={handleSubmitForApproval}
                    disabled={saving || submitting}
                  >
                    {submitting ? (
                      <IconLoader className="h-4 w-4 animate-spin" />
                    ) : (
                      <IconSend className="h-4 w-4" />
                    )}
                    Submit for verification
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
