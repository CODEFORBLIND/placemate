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

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, loading, refresh } = useAuth();

  const initialTab = searchParams.get("tab") === "signup" ? "signup" : "login";
  const [tab, setTab] = useState<"login" | "signup">(initialTab);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
      {/* Left Context Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-border bg-sidebar p-10">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark className="h-7 w-7" />
          <span className="text-sm font-semibold tracking-tight">PlaceMate</span>
        </Link>

        <div className="space-y-4 max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight leading-snug">
            One account, routed straight to your placement workspace.
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Students track applications, offers, and AI career readiness.
            Placement Cell members verify profiles and run drives. The TPO views
            department-wide outcomes in a clean read-only console.
          </p>
        </div>

        <div className="text-xs text-muted-foreground">
          Department of Computer Science · Savitribai Phule Pune University
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Overview
            </Link>
            <div className="flex items-center gap-2 lg:hidden">
              <BrandMark className="h-6 w-6" />
              <span className="text-sm font-semibold">PlaceMate</span>
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight">
              {tab === "login"
                ? "Sign in to PlaceMate"
                : "Create student account"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {tab === "login"
                ? "Enter your university credentials to continue."
                : "Next, fill your academic profile and upload your PDF resume."}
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
            <TabsList className="grid w-full grid-cols-2 mb-5">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Student sign up</TabsTrigger>
            </TabsList>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <span>{error}</span>
              </div>
            )}

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">University email</Label>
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
                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Password</Label>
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
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Sign in
                </Button>
              </form>

              <div className="mt-7 border-t border-border pt-5">
                <p className="text-xs text-muted-foreground mb-2.5">
                  Quick-fill demo accounts:
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => fillDemo("diya@unipune.ac.in")}
                  >
                    Student
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => fillDemo("pc@unipune.ac.in")}
                  >
                    PC Member
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => fillDemo("tpo@unipune.ac.in")}
                  >
                    TPO Admin
                  </Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignup} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="signup-email">University email</Label>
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
                <div className="space-y-1.5">
                  <Label htmlFor="signup-password">Password</Label>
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
                <div className="space-y-1.5">
                  <Label htmlFor="signup-confirm">Confirm password</Label>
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
                <Button type="submit" className="w-full" disabled={submitting}>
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
