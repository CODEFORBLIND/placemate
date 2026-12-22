"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BrandMark } from "@/components/brand-mark";
import { apiRequest, ApiError } from "@/lib/client-api";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";

const DEMO_ROLE_EMAILS: Record<string, string> = {
  student: "diya@unipune.ac.in",
  pc: "pc@unipune.ac.in",
  tpo: "tpo@unipune.ac.in",
};

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, loading, refresh } = useAuth();

  const initialTab = searchParams.get("tab") === "signup" ? "signup" : "login";
  const roleParam = searchParams.get("role") ?? "";
  const prefilledEmail = DEMO_ROLE_EMAILS[roleParam] ?? "";

  const [tab, setTab] = useState<"login" | "signup">(initialTab);
  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState(prefilledEmail ? "password123" : "");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && session) {
      router.replace(homeRouteForSession(session));
    }
  }, [loading, session, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const nextSession = await refresh();
      if (nextSession) {
        router.replace(homeRouteForSession(nextSession));
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not sign in. Check your email and password.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      await refresh();
      router.replace("/onboarding");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not create your account. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setTab("login");
    setError(null);
    setEmail(demoEmail);
    setPassword("password123");
  };

  return (
    <div className="min-h-screen bg-background text-foreground grid grid-cols-1 lg:grid-cols-12">
      {/* Left Architectural Cobalt Brand Panel */}
      <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden border-r border-border bg-[#0c0d13] p-12">
        <div
          aria-hidden="true"
          className="cobalt-grid-bg pointer-events-none absolute inset-0 opacity-65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[#2563eb]/15 blur-[100px]"
        />

        <Link href="/" className="relative flex items-center gap-3">
          <BrandMark className="h-8 w-8" />
          <span className="text-[16px] font-semibold tracking-tight">
            PlaceMate
          </span>
        </Link>

        <div className="relative space-y-5 max-w-md">
          <h1 className="text-[32px] font-semibold tracking-tight leading-[1.15]">
            One login, routed directly to your role workspace.
          </h1>
          <p className="text-[15px] leading-[1.6] text-muted-foreground">
            Students discover vector-matched drives and run AI career prep.
            Placement Cell members manage approvals, drives, and offers. The TPO
            views live departmental placement outcomes.
          </p>
        </div>

        <div className="relative text-[13px] text-muted-foreground">
          Department of Computer Science · Savitribai Phule Pune University
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[440px] space-y-7">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[14px] text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to home
            </Link>
            <div className="flex items-center gap-2 lg:hidden">
              <BrandMark className="h-7 w-7" />
              <span className="text-[15px] font-semibold">PlaceMate</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-[28px] font-semibold tracking-tight">
              {tab === "login"
                ? "Sign in to PlaceMate"
                : "Create student account"}
            </h2>
            <p className="text-[15px] text-muted-foreground">
              {tab === "login"
                ? "Use your university credentials or pick a seeded demo role below."
                : "Next, complete your academic profile and upload your resume PDF."}
            </p>
          </div>

          <Tabs
            value={tab}
            onValueChange={(val) => {
              setTab(val as "login" | "signup");
              setError(null);
            }}
            className="w-full"
          >
            <TabsList className="mb-2">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Student sign up</TabsTrigger>
            </TabsList>

            {error && (
              <div className="flex items-start gap-2.5 rounded-md border border-[#4c202c] bg-[#261218] px-4 py-3 text-[14px] text-[#f47b92]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="login-email" className="text-[14px]">
                    University email
                  </Label>
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="name@unipune.ac.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password" className="text-[14px]">
                    Password
                  </Label>
                  <Input
                    id="login-password"
                    type="password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={submitting}
                >
                  {submitting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Sign in
                </Button>
              </form>

              <div className="mt-8 border-t border-border pt-6">
                <p className="text-[13px] text-muted-foreground mb-3">
                  Quick-fill demo role:
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillDemo("diya@unipune.ac.in")}
                  >
                    Student
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillDemo("pc@unipune.ac.in")}
                  >
                    PC Member
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fillDemo("tpo@unipune.ac.in")}
                  >
                    TPO Admin
                  </Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignup} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="signup-email" className="text-[14px]">
                    University email
                  </Label>
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder="student@unipune.ac.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password" className="text-[14px]">
                    Password
                  </Label>
                  <Input
                    id="signup-password"
                    type="password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-confirm" className="text-[14px]">
                    Confirm password
                  </Label>
                  <Input
                    id="signup-confirm"
                    type="password"
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={submitting}
                >
                  {submitting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create account &amp; continue
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LoginFormContent />
    </Suspense>
  );
}
