"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PasswordSettingsCard } from "@/components/password-settings-card";
import { useAuth } from "@/components/auth-provider";
import { apiRequest, ApiError, openStudentResume } from "@/lib/client-api";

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

  useEffect(() => {
    if (!student) return;
    setFullName(student.full_name);
    setContactNo(student.contact_no ?? "");
    setPreferredRoles((student.preferred_roles ?? []).join(", "));
    setCgpa(student.cgpa !== null ? String(student.cgpa) : "");
    setActiveBacklogs(String(student.active_backlogs));
  }, [student]);

  if (!student) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const roles = preferredRoles
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean);

      await apiRequest(`/api/students/${student.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: fullName.trim(),
          contactNo: contactNo.trim() || null,
          preferredRoles: roles.length ? roles : null,
          cgpa: cgpa.trim() === "" ? null : Number(cgpa),
          activeBacklogs: Number(activeBacklogs) || 0,
        }),
      });

      const updated = await refresh();
      if (updated?.student?.profile_status !== "APPROVED") {
        router.replace("/onboarding");
        return;
      }
      setNotice("Profile updated.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not update profile.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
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
      setError(
        err instanceof ApiError ? err.message : "Could not upload resume.",
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile details, resume PDF, and account security.
        </p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="profile">Profile &amp; Resume</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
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

          {/* Resume Card */}
          <Card className="border-border bg-card shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Resume PDF</CardTitle>
              <CardDescription>
                Shared with the Placement Cell and used by ATS &amp; Job-Resume
                Matcher agents.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-sm">
                <FileText className="h-5 w-5 text-primary" />
                <span>
                  {student.resume_storage_path
                    ? "PDF resume is on file"
                    : "No resume uploaded"}
                </span>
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
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                    View PDF
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploading ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-1.5 h-4 w-4" />
                  )}
                  Upload new PDF
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Profile Form */}
          <Card className="border-border bg-card shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Personal &amp; academic details</CardTitle>
              <CardDescription>
                Note: changing verified academic fields (CGPA or active
                backlogs) moves your profile back to draft for Placement Cell
                re-verification.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="s-name">Full name</Label>
                    <Input
                      id="s-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Roll number</Label>
                    <Input value={student.roll_no} disabled className="font-mono" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Course &amp; batch</Label>
                    <Input
                      value={`${student.course_name} (${student.enrollment_year}–${student.graduation_year})`}
                      disabled
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="s-contact">Contact number</Label>
                    <Input
                      id="s-contact"
                      value={contactNo}
                      onChange={(e) => setContactNo(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="s-cgpa">CGPA</Label>
                    <Input
                      id="s-cgpa"
                      type="number"
                      step="0.01"
                      min={0}
                      max={10}
                      value={cgpa}
                      onChange={(e) => setCgpa(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="s-backlogs">Active backlogs</Label>
                    <Input
                      id="s-backlogs"
                      type="number"
                      min={0}
                      value={activeBacklogs}
                      onChange={(e) => setActiveBacklogs(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="s-roles">Preferred roles (comma-separated)</Label>
                  <Input
                    id="s-roles"
                    value={preferredRoles}
                    onChange={(e) => setPreferredRoles(e.target.value)}
                  />
                </div>

                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save changes
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <PasswordSettingsCard />
        </TabsContent>
      </Tabs>
    </div>
  );
}
