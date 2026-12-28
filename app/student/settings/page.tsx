"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconArrowUpRight,
  IconFile,
  IconLoader,
  IconUpload,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FieldError,
  FieldHint,
  FormAlert,
  fieldErrorClass,
} from "@/components/ui/form-feedback";
import { PasswordSettingsCard } from "@/components/password-settings-card";
import { useAuth } from "@/components/auth-provider";
import { apiRequest, openStudentResume } from "@/lib/client-api";
import {
  extractApiErrors,
  parseNumberInput,
  parseOptionalNumberInput,
  validateForm,
  type FieldErrors,
} from "@/lib/form-validation";
import { updateProfileSchema } from "@/schemas/student.schema";

export default function StudentSettingsPage() {
  const router = useRouter();
  const { session, refresh } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const student = session?.student ?? null;

  const [fullName, setFullName] = useState("");
  const [contactNo, setContactNo] = useState("");
  const [preferredRoles, setPreferredRoles] = useState("");
  const [cgpa, setCgpa] = useState("");
  const [activeBacklogs, setActiveBacklogs] = useState("0");

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (!student) return;
    setFullName(student.full_name);
    setContactNo(student.contact_no ?? "");
    setPreferredRoles((student.preferred_roles ?? []).join(", "));
    setCgpa(student.cgpa !== null ? String(student.cgpa) : "");
    setActiveBacklogs(String(student.active_backlogs));
  }, [student]);

  if (!student) return null;

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const roles = preferredRoles
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean);

    const payload = {
      fullName: fullName.trim(),
      contactNo: contactNo.trim() || null,
      preferredRoles: roles.length ? roles : null,
      cgpa: parseOptionalNumberInput(cgpa),
      activeBacklogs: parseNumberInput(activeBacklogs || "0"),
      backlogs: student.backlogs,
    };

    const check = validateForm(updateProfileSchema, payload);
    if (!check.ok) {
      setFieldErrors(check.errors);
      setError(check.message);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      await apiRequest(`/api/students/${student.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: check.data.fullName,
          contactNo: check.data.contactNo,
          preferredRoles: check.data.preferredRoles,
          cgpa: check.data.cgpa,
          activeBacklogs: check.data.activeBacklogs,
        }),
      });

      const updated = await refresh();
      if (updated?.student?.profile_status !== "APPROVED") {
        router.replace("/onboarding");
        return;
      }
      setNotice("Profile details saved.");
    } catch (err) {
      const parsed = extractApiErrors(err);
      setFieldErrors(parsed.fieldErrors);
      setError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (file.type !== "application/pdf") {
      setError("Only PDF files are accepted for resumes.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Resume PDF must be smaller than 5 MB.");
      return;
    }

    setError(null);
    setNotice(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      await apiRequest(`/api/students/${student.id}/resume`, {
        method: "POST",
        body: form,
      });
      await refresh();
      setNotice("Resume PDF updated.");
    } catch (err) {
      const parsed = extractApiErrors(err);
      setError(parsed.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em]">
          Account settings
        </h1>
        <p className="mt-1 text-[14px] text-muted-foreground">
          Keep your placement dossier, resume PDF, and account password up to
          date.
        </p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList>
          <TabsTrigger value="profile">Profile &amp; resume</TabsTrigger>
          <TabsTrigger value="security">Password</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          {error && <FormAlert type="error" message={error} />}
          {notice && <FormAlert type="success" message={notice} />}

          {/* Resume Dossier */}
          <div className="dossier-surface p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[15px] font-semibold text-foreground">
                Placement resume PDF
              </div>
              <div className="flex items-center gap-2 text-[13.5px] text-muted-foreground">
                <IconFile className="h-4 w-4 text-primary" />
                <span>
                  {student.resume_storage_path
                    ? "Verified PDF currently on file"
                    : "No resume uploaded yet"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={handleResumeUpload}
              />
              {student.resume_storage_path && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openStudentResume(student.id)}
                >
                  <IconArrowUpRight className="h-4 w-4" />
                  Open PDF
                </Button>
              )}
              <Button
                size="sm"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? (
                  <IconLoader className="h-4 w-4 animate-spin" />
                ) : (
                  <IconUpload className="h-4 w-4" />
                )}
                Upload new PDF
              </Button>
            </div>
          </div>

          {/* Profile Form */}
          <div className="dossier-surface p-6 sm:p-7 space-y-5">
            <div className="border-b border-border pb-4">
              <h2 className="text-[16px] font-semibold">Academic &amp; contact record</h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                Changing your CGPA or active backlogs sends your profile back to
                the Placement Cell for re-verification.
              </p>
            </div>

            <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="s-name">Full name *</Label>
                  <Input
                    id="s-name"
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
                  <Label>Roll number</Label>
                  <Input
                    value={student.roll_no}
                    disabled
                    className="mt-1.5 font-mono"
                  />
                </div>

                <div>
                  <Label>Program &amp; batch</Label>
                  <Input
                    value={`${student.course_name} (${student.enrollment_year}–${student.graduation_year})`}
                    disabled
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="s-contact">Mobile number</Label>
                  <Input
                    id="s-contact"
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
                  <Label htmlFor="s-cgpa">CGPA (0–10)</Label>
                  <Input
                    id="s-cgpa"
                    type="text"
                    inputMode="decimal"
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
                  <Label htmlFor="s-backlogs">Active backlogs</Label>
                  <Input
                    id="s-backlogs"
                    type="text"
                    inputMode="numeric"
                    value={activeBacklogs}
                    onChange={(e) => {
                      setActiveBacklogs(e.target.value);
                      clearFieldError("activeBacklogs");
                    }}
                    aria-invalid={Boolean(fieldErrors.activeBacklogs)}
                    className={`mt-1.5 font-mono ${fieldErrorClass(fieldErrors.activeBacklogs)}`}
                  />
                  <FieldError message={fieldErrors.activeBacklogs} />
                  <FieldHint hidden={Boolean(fieldErrors.activeBacklogs)}>
                    Total recorded backlogs: {student.backlogs}
                  </FieldHint>
                </div>
              </div>

              <div>
                <Label htmlFor="s-roles">
                  Preferred roles (comma-separated)
                </Label>
                <Input
                  id="s-roles"
                  placeholder="Full Stack Developer, Backend Engineer"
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

              <Button type="submit" disabled={saving}>
                {saving && <IconLoader className="h-4 w-4 animate-spin" />}
                Save profile changes
              </Button>
            </form>
          </div>
        </TabsContent>

        <TabsContent value="security">
          <PasswordSettingsCard />
        </TabsContent>
      </Tabs>
    </div>
  );
}
