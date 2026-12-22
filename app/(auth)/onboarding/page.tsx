"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  LogOut,
  RefreshCw,
  Send,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { BrandMark } from "@/components/brand-mark";
import { StatusBadge } from "@/components/status-badges";
import { apiRequest, ApiError, openStudentResume } from "@/lib/client-api";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";

export default function OnboardingPage() {
  const router = useRouter();
  const { session, loading, refresh } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  // Hydrate existing draft profile if present
  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace("/login");
      return;
    }
    if (session.role !== "STUDENT" || session.student?.profile_status === "APPROVED") {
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
      setCgpa(session.student.cgpa !== null ? String(session.student.cgpa) : "");
      setBacklogs(String(session.student.backlogs));
      setActiveBacklogs(String(session.student.active_backlogs));
      setPreferredRoles((session.student.preferred_roles ?? []).join(", "));
    }
  }, [loading, session, router]);

  if (loading || !session) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Skeleton className="h-[520px] w-full max-w-2xl rounded-xl" />
      </div>
    );
  }

  const student = session.student;

  const saveProfileAndResume = async (): Promise<number> => {
    const parsedRoles = preferredRoles
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean);

    const enroll = Number(enrollmentYear);
    const grad = Number(graduationYear);
    const totalBl = Number(backlogs) || 0;
    const activeBl = Number(activeBacklogs) || 0;

    if (grad < enroll) {
      throw new ApiError("Graduation year cannot be earlier than enrollment year.", 400);
    }
    if (activeBl > totalBl) {
      throw new ApiError("Active backlogs cannot exceed total backlogs.", 400);
    }

    const payload = {
      fullName: fullName.trim(),
      rollNo: rollNo.trim(),
      contactNo: contactNo.trim() || null,
      courseName,
      enrollmentYear: enroll,
      graduationYear: grad,
      cgpa: cgpa.trim() === "" ? null : Number(cgpa),
      backlogs: totalBl,
      activeBacklogs: activeBl,
      preferredRoles: parsedRoles.length ? parsedRoles : null,
    };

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

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      await saveProfileAndResume();
      await refresh();
      setNotice("Profile draft saved.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save profile.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitForApproval = async () => {
    setError(null);
    setNotice(null);
    if (!cgpa.trim()) {
      setError("Enter your CGPA before submitting for approval.");
      return;
    }
    if (!student?.resume_storage_path && !selectedFile) {
      setError("Upload your PDF resume before submitting for approval.");
      return;
    }

    setSubmitting(true);
    try {
      const studentId = await saveProfileAndResume();
      await apiRequest(`/api/students/${studentId}/submit`, {
        method: "POST",
      });
      await refresh();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not submit profile for approval.",
      );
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

  // PENDING APPROVAL WAITING STATE
  if (student?.profile_status === "PENDING_APPROVAL") {
    return (
      <div className="min-h-screen bg-background text-foreground cobalt-grid-bg flex flex-col items-center justify-center p-6">
        <Card className="w-full max-w-xl border-border border-t-2 border-t-[#3b82f6] bg-card shadow-none">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandMark className="h-8 w-8" />
                <span className="text-[16px] font-semibold">PlaceMate</span>
              </div>
              <StatusBadge status="PENDING_APPROVAL" />
            </div>
            <div className="pt-2">
              <CardTitle className="text-[24px] flex items-center gap-2.5">
                <Clock className="h-6 w-6 text-amber-400" />
                Waiting for Placement Cell approval
              </CardTitle>
              <CardDescription className="mt-1.5 text-[15px] leading-relaxed">
                Your profile and resume are in the Placement Cell approval queue.
                Once a PC member verifies your academic details, your Student
                portal will unlock automatically.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="rounded-lg border border-border bg-background/60 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Name</span>
                <span className="font-medium">{student.full_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Roll Number</span>
                <span className="font-mono">{student.roll_no}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Course &amp; Batch</span>
                <span className="font-mono">
                  {student.course_name} ({student.enrollment_year}–{student.graduation_year})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">CGPA / Active Backlogs</span>
                <span className="font-mono">
                  {student.cgpa ?? "—"} / {student.active_backlogs}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-muted-foreground">Resume</span>
                {student.resume_storage_path ? (
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    className="h-auto p-0"
                    onClick={() => openStudentResume(student.id)}
                  >
                    <FileText className="mr-1 h-3.5 w-3.5" />
                    View uploaded PDF
                  </Button>
                ) : (
                  <span className="text-muted-foreground">Not uploaded</span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                variant="outline"
                onClick={() => router.push("/logout")}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </Button>
              <Button onClick={handleCheckStatus} disabled={checkingStatus}>
                <RefreshCw
                  className={`mr-2 h-4 w-4 ${checkingStatus ? "animate-spin" : ""}`}
                />
                Check approval status
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // PROFILE CREATION / DRAFT EDIT STATE
  return (
    <div className="min-h-screen bg-background text-foreground cobalt-grid-bg flex flex-col items-center justify-center p-6 py-12">
      <div className="w-full max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <span className="text-[16px] font-semibold">PlaceMate</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/logout")}
          >
            <LogOut className="mr-1.5 h-4 w-4" />
            Sign out
          </Button>
        </div>

        <Card className="border-border border-t-2 border-t-[#3b82f6] bg-card shadow-none">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="text-[24px]">
                  Complete your student placement profile
                </CardTitle>
                <CardDescription className="mt-1.5 text-[15px]">
                  Signed in as <span className="text-foreground">{session.user.email}</span>. Fill
                  your academic details and upload a PDF resume to enter the PC approval queue.
                </CardDescription>
              </div>
              {student && <StatusBadge status={student.profile_status} />}
            </div>
          </CardHeader>

          <CardContent>
            {student?.profile_remark && (
              <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <div className="font-medium">Changes requested by Placement Cell</div>
                  <p className="mt-0.5 text-amber-200/90">{student.profile_remark}</p>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-5 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="mb-5 flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            <form onSubmit={handleSaveDraft} className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Full name</Label>
                  <Input
                    id="fullName"
                    placeholder="Aarav Sharma"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rollNo">Roll number</Label>
                  <Input
                    id="rollNo"
                    placeholder="25112012"
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="courseName">Course</Label>
                  <NativeSelect
                    id="courseName"
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value as "MCA" | "MSC")}
                  >
                    <option value="MCA">MCA</option>
                    <option value="MSC">MSc (Computer Science)</option>
                  </NativeSelect>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contactNo">Contact number</Label>
                  <Input
                    id="contactNo"
                    placeholder="+91 98765 43210"
                    value={contactNo}
                    onChange={(e) => setContactNo(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="enrollmentYear">Enrollment year</Label>
                  <Input
                    id="enrollmentYear"
                    type="number"
                    min={2015}
                    max={2035}
                    value={enrollmentYear}
                    onChange={(e) => setEnrollmentYear(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="graduationYear">Graduation year</Label>
                  <Input
                    id="graduationYear"
                    type="number"
                    min={2015}
                    max={2040}
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cgpa">Current CGPA (0–10)</Label>
                  <Input
                    id="cgpa"
                    type="number"
                    step="0.01"
                    min={0}
                    max={10}
                    placeholder="8.45"
                    value={cgpa}
                    onChange={(e) => setCgpa(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="backlogs">Total backlogs</Label>
                    <Input
                      id="backlogs"
                      type="number"
                      min={0}
                      value={backlogs}
                      onChange={(e) => setBacklogs(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="activeBacklogs">Active backlogs</Label>
                    <Input
                      id="activeBacklogs"
                      type="number"
                      min={0}
                      value={activeBacklogs}
                      onChange={(e) => setActiveBacklogs(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="preferredRoles">
                  Preferred roles (comma-separated)
                </Label>
                <Input
                  id="preferredRoles"
                  placeholder="Full Stack Developer, Backend Engineer, Data Scientist"
                  value={preferredRoles}
                  onChange={(e) => setPreferredRoles(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Used by the ATS Agent and Job-Resume Matcher to calibrate your target domain.
                </p>
              </div>

              {/* PDF Resume Upload */}
              <div className="space-y-2">
                <Label>Resume (PDF, max 5 MB)</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    if (file && file.size > 5 * 1024 * 1024) {
                      setError("Resume must be smaller than 5 MB.");
                      return;
                    }
                    setError(null);
                    setSelectedFile(file);
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-background/60 p-4">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-primary" />
                    <div className="text-sm">
                      {selectedFile ? (
                        <span className="font-medium text-foreground">
                          {selectedFile.name} (ready to upload)
                        </span>
                      ) : student?.resume_storage_path ? (
                        <span className="text-emerald-300">
                          Resume uploaded and saved
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          No resume uploaded yet
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="mr-1.5 h-4 w-4" />
                    {student?.resume_storage_path || selectedFile
                      ? "Replace PDF"
                      : "Choose PDF"}
                  </Button>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
                <Button
                  type="submit"
                  variant="outline"
                  disabled={saving || submitting}
                >
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save draft
                </Button>
                <Button
                  type="button"
                  onClick={handleSubmitForApproval}
                  disabled={saving || submitting}
                >
                  {submitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 h-4 w-4" />
                  )}
                  Submit for PC approval
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
