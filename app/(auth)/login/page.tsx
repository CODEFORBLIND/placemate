"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { IconArrowLeft, IconCheckCircle, IconLoader } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FieldError,
  FormAlert,
  fieldErrorClass,
} from "@/components/ui/form-feedback";
import { BrandMark } from "@/components/brand-mark";
import { ModeToggle } from "@/components/theme-toggle";
import { apiRequest } from "@/lib/client-api";
import {
  extractApiErrors,
  validateForm,
  type FieldErrors,
} from "@/lib/form-validation";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordWithOtpSchema,
  verifyEmailSchema,
} from "@/schemas/auth.schema";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";

const DEMO_ACCOUNTS = [
  {
    key: "student",
    role: "Student",
    name: "Diya Patel",
    meta: "MSc · 25112024",
    email: "diya@unipune.ac.in",
  },
  {
    key: "pc",
    role: "Placement Cell",
    name: "PC Coordinator",
    meta: "Triage & Drives",
    email: "pc@unipune.ac.in",
  },
  {
    key: "tpo",
    role: "TPO",
    name: "TPO Oversight",
    meta: "Reports & CSV",
    email: "tpo@unipune.ac.in",
  },
] as const;

const DEMO_ROLE_EMAILS: Record<string, string> = {
  student: "diya@unipune.ac.in",
  pc: "pc@unipune.ac.in",
  tpo: "tpo@unipune.ac.in",
};

type AuthView = "auth" | "verify-email" | "forgot-request" | "forgot-reset";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, loading, refresh } = useAuth();

  const initialTab = searchParams.get("tab") === "signup" ? "signup" : "login";
  const roleParam = searchParams.get("role") ?? "";
  const prefilledEmail = DEMO_ROLE_EMAILS[roleParam] ?? "";

  const [view, setView] = useState<AuthView>("auth");
  const [tab, setTab] = useState<"login" | "signup">(initialTab);

  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState(prefilledEmail ? "password123" : "");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [deliveryMode, setDeliveryMode] = useState<"smtp" | "console" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (!loading && session) {
      router.replace(homeRouteForSession(session));
    }
  }, [loading, session, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const clearFeedback = () => {
    setError(null);
    setNotice(null);
    setFieldErrors({});
  };

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const check = validateForm(loginSchema, { email: email.trim(), password });
    if (!check.ok) {
      setFieldErrors(check.errors);
      setError(check.message);
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(check.data),
      });
      const nextSession = await refresh();
      if (nextSession) {
        router.replace(homeRouteForSession(nextSession));
      }
    } catch (err) {
      const parsed = extractApiErrors(err);
      if (parsed.code === "EMAIL_NOT_VERIFIED") {
        setOtp("");
        setView("verify-email");
        setCooldown(45);
        setNotice("Verify your email with the 6-digit code sent to your inbox.");
      } else {
        setFieldErrors(parsed.fieldErrors);
        setError(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const check = validateForm(registerSchema, {
      email: email.trim(),
      password,
    });
    const nextErrors: FieldErrors = check.ok ? {} : { ...check.errors };

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Re-enter your password to confirm";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError(
        Object.keys(nextErrors).length > 1
          ? `Fix the ${Object.keys(nextErrors).length} highlighted fields.`
          : Object.values(nextErrors)[0],
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        data: {
          email: string;
          resendCooldownSeconds: number;
          deliveryMode: "smtp" | "console";
        };
      }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setEmail(res.data.email);
      setOtp("");
      setDeliveryMode(res.data.deliveryMode);
      setCooldown(res.data.resendCooldownSeconds ?? 45);
      setView("verify-email");
      setNotice(`6-digit code sent to ${res.data.email}.`);
    } catch (err) {
      const parsed = extractApiErrors(err);
      setFieldErrors(parsed.fieldErrors);
      setError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const check = validateForm(verifyEmailSchema, {
      email: email.trim(),
      otp: otp.trim(),
    });
    if (!check.ok) {
      setFieldErrors(check.errors);
      setError(check.message);
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify(check.data),
      });
      await refresh();
      router.replace("/onboarding");
    } catch (err) {
      const parsed = extractApiErrors(err);
      setFieldErrors(parsed.fieldErrors);
      setError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async (purpose: "VERIFY_EMAIL" | "RESET_PASSWORD") => {
    setError(null);
    setNotice(null);
    setResending(true);
    try {
      const res = await apiRequest<{
        data: {
          resendCooldownSeconds: number;
          deliveryMode: "smtp" | "console";
        };
      }>("/api/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), purpose }),
      });
      setDeliveryMode(res.data.deliveryMode);
      setCooldown(res.data.resendCooldownSeconds ?? 45);
      setNotice(`New code sent to ${email.trim()}.`);
    } catch (err) {
      const parsed = extractApiErrors(err);
      setError(parsed.message);
    } finally {
      setResending(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const check = validateForm(forgotPasswordSchema, { email: email.trim() });
    if (!check.ok) {
      setFieldErrors(check.errors);
      setError(check.message);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        data: {
          email: string;
          resendCooldownSeconds: number;
          deliveryMode: "smtp" | "console";
        };
      }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify(check.data),
      });
      setEmail(res.data.email);
      setOtp("");
      setNewPassword("");
      setConfirmNewPassword("");
      setDeliveryMode(res.data.deliveryMode);
      setCooldown(res.data.resendCooldownSeconds ?? 45);
      setView("forgot-reset");
      setNotice(`6-digit reset code sent to ${res.data.email}.`);
    } catch (err) {
      const parsed = extractApiErrors(err);
      setFieldErrors(parsed.fieldErrors);
      setError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const check = validateForm(resetPasswordWithOtpSchema, {
      email: email.trim(),
      otp: otp.trim(),
      newPassword,
    });
    const nextErrors: FieldErrors = check.ok ? {} : { ...check.errors };

    if (!confirmNewPassword) {
      nextErrors.confirmNewPassword = "Re-enter your new password to confirm";
    } else if (newPassword !== confirmNewPassword) {
      nextErrors.confirmNewPassword = "Passwords do not match";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError(
        Object.keys(nextErrors).length > 1
          ? `Fix the ${Object.keys(nextErrors).length} highlighted fields.`
          : Object.values(nextErrors)[0],
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/api/auth/reset-password-otp", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          newPassword,
        }),
      });
      setPassword("");
      setOtp("");
      setNewPassword("");
      setConfirmNewPassword("");
      setTab("login");
      setView("auth");
      setNotice("Password updated. Sign in below.");
    } catch (err) {
      const parsed = extractApiErrors(err);
      setFieldErrors(parsed.fieldErrors);
      setError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    clearFeedback();
    setView("auth");
    setTab("login");
    setEmail(demoEmail);
    setPassword("password123");
  };

  return (
    <div className="min-h-screen bg-background text-foreground grid grid-cols-1 lg:grid-cols-12">
      {/* Left Committed Deep Botanical Pine Panel */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-shell-border bg-shell p-12 text-shell-foreground">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark className="h-7 w-7 text-shell-foreground" />
          <span className="text-[16px] font-semibold tracking-[-0.02em]">
            PlaceMate
          </span>
        </Link>

        <div className="space-y-8 max-w-md">
          <div className="space-y-3">
            <h1 className="text-[32px] font-semibold tracking-[-0.03em] leading-[1.12]">
              SPPU Department of Computer Science Placements
            </h1>
            <p className="text-[15px] leading-[1.65] text-shell-muted">
              A single verified workspace connecting MCA &amp; MSc candidates,
              Placement Cell coordinators, and TPO leadership.
            </p>
          </div>

          <div className="space-y-3 border-t border-shell-border pt-6 text-[13.5px] text-shell-muted">
            <div className="flex items-start gap-2.5">
              <IconCheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
              <span>
                Students browse eligible drives in a split reading dossier and
                track every interview stage.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <IconCheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
              <span>
                Placement Cell verifies profiles and shortlists applicants by
                drive without modal hopping.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <IconCheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
              <span>
                TPO monitors seasonal conversion and exports clean offer CSVs.
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-shell-border pt-5 text-[12.5px] text-shell-muted">
          <span>Savitribai Phule Pune University</span>
          <span className="font-mono text-[11.5px]">MCA · MSc</span>
        </div>
      </div>

      {/* Right Auth Dossier Column */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-[440px] space-y-5">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconArrowLeft className="h-4 w-4" />
              Back to overview
            </Link>
            <ModeToggle />
          </div>

          <div className="dossier-surface p-6 sm:p-8 space-y-6">
            {view === "auth" && (
              <>
                <div className="space-y-1">
                  <h2 className="text-[24px] font-semibold tracking-[-0.025em]">
                    {tab === "login"
                      ? "Sign in to PlaceMate"
                      : "Create student account"}
                  </h2>
                  <p className="text-[13.5px] text-muted-foreground">
                    {tab === "login"
                      ? "Enter your university or registered placement email."
                      : "Register first, then complete your academic profile and resume."}
                  </p>
                </div>

                <Tabs
                  value={tab}
                  onValueChange={(val) => {
                    setTab(val as "login" | "signup");
                    clearFeedback();
                  }}
                  className="w-full"
                >
                  <TabsList variant="segmented" className="w-full grid grid-cols-2">
                    <TabsTrigger value="login">Sign in</TabsTrigger>
                    <TabsTrigger value="signup">Student sign up</TabsTrigger>
                  </TabsList>

                  {error && <FormAlert type="error" message={error} />}
                  {notice && <FormAlert type="success" message={notice} />}

                  <TabsContent value="login">
                    <form
                      onSubmit={handleLogin}
                      noValidate
                      className="space-y-4"
                    >
                      <div>
                        <Label htmlFor="login-email">Email address</Label>
                        <Input
                          id="login-email"
                          type="email"
                          placeholder="you@unipune.ac.in"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            clearFieldError("email");
                          }}
                          autoComplete="email"
                          aria-invalid={Boolean(fieldErrors.email)}
                          className={`mt-1.5 ${fieldErrorClass(fieldErrors.email)}`}
                        />
                        <FieldError message={fieldErrors.email} />
                      </div>

                      <div>
                        <div className="flex items-center justify-between">
                          <Label htmlFor="login-password">Password</Label>
                          <button
                            type="button"
                            onClick={() => {
                              clearFeedback();
                              setView("forgot-request");
                            }}
                            className="text-[12.5px] font-medium text-primary hover:underline"
                          >
                            Forgot password?
                          </button>
                        </div>
                        <Input
                          id="login-password"
                          type="password"
                          placeholder="Enter password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearFieldError("password");
                          }}
                          autoComplete="current-password"
                          aria-invalid={Boolean(fieldErrors.password)}
                          className={`mt-1.5 ${fieldErrorClass(fieldErrors.password)}`}
                        />
                        <FieldError message={fieldErrors.password} />
                      </div>

                      <Button
                        type="submit"
                        size="lg"
                        className="w-full"
                        disabled={submitting}
                      >
                        {submitting && (
                          <IconLoader className="h-4 w-4 animate-spin" />
                        )}
                        Sign in
                      </Button>
                    </form>

                    <div className="mt-6 border-t border-border pt-5">
                      <p className="text-[12.5px] font-medium text-muted-foreground mb-2.5">
                        Quick-fill demo workspaces
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {DEMO_ACCOUNTS.map((acc) => {
                          const selected = email === acc.email;
                          return (
                            <button
                              key={acc.key}
                              type="button"
                              onClick={() => fillDemo(acc.email)}
                              className={`rounded-[6px] border px-2.5 py-2 text-left transition-colors ${
                                selected
                                  ? "border-primary bg-primary/8 text-foreground"
                                  : "border-border bg-muted/40 text-foreground hover:bg-muted"
                              }`}
                            >
                              <div className="text-[12.5px] font-semibold leading-tight">
                                {acc.role}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                {acc.meta}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="signup">
                    <form
                      onSubmit={handleSignup}
                      noValidate
                      className="space-y-4"
                    >
                      <div>
                        <Label htmlFor="signup-email">Email address</Label>
                        <Input
                          id="signup-email"
                          type="email"
                          placeholder="you@unipune.ac.in"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            clearFieldError("email");
                          }}
                          autoComplete="email"
                          aria-invalid={Boolean(fieldErrors.email)}
                          className={`mt-1.5 ${fieldErrorClass(fieldErrors.email)}`}
                        />
                        <FieldError message={fieldErrors.email} />
                      </div>

                      <div>
                        <Label htmlFor="signup-password">Password</Label>
                        <Input
                          id="signup-password"
                          type="password"
                          placeholder="8+ characters with a letter & number"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearFieldError("password");
                          }}
                          autoComplete="new-password"
                          aria-invalid={Boolean(fieldErrors.password)}
                          className={`mt-1.5 ${fieldErrorClass(fieldErrors.password)}`}
                        />
                        <FieldError message={fieldErrors.password} />
                      </div>

                      <div>
                        <Label htmlFor="signup-confirm">Confirm password</Label>
                        <Input
                          id="signup-confirm"
                          type="password"
                          placeholder="Re-enter password"
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            clearFieldError("confirmPassword");
                          }}
                          autoComplete="new-password"
                          aria-invalid={Boolean(fieldErrors.confirmPassword)}
                          className={`mt-1.5 ${fieldErrorClass(fieldErrors.confirmPassword)}`}
                        />
                        <FieldError message={fieldErrors.confirmPassword} />
                      </div>

                      <Button
                        type="submit"
                        size="lg"
                        className="w-full"
                        disabled={submitting}
                      >
                        {submitting && (
                          <IconLoader className="h-4 w-4 animate-spin" />
                        )}
                        Continue to email verification
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
              </>
            )}

            {view === "verify-email" && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <h2 className="text-[22px] font-semibold tracking-tight">
                    Verify your email
                  </h2>
                  <p className="text-[13.5px] text-muted-foreground">
                    Enter the 6-digit code sent to{" "}
                    <span className="font-medium text-foreground">{email}</span>.
                  </p>
                </div>

                {error && <FormAlert type="error" message={error} />}
                {notice && <FormAlert type="success" message={notice} />}
                {deliveryMode === "console" && (
                  <FormAlert
                    type="info"
                    message="SMTP not configured — check the server terminal for the OTP."
                  />
                )}

                <form
                  onSubmit={handleVerifyEmail}
                  noValidate
                  className="space-y-4"
                >
                  <div>
                    <Label htmlFor="verify-otp">Verification code</Label>
                    <Input
                      id="verify-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="000000"
                      value={otp}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                        clearFieldError("otp");
                      }}
                      autoComplete="one-time-code"
                      aria-invalid={Boolean(fieldErrors.otp)}
                      className={`mt-1.5 font-mono text-center text-[22px] tracking-[0.35em] h-12 ${fieldErrorClass(fieldErrors.otp)}`}
                    />
                    <FieldError message={fieldErrors.otp} />
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={submitting}
                  >
                    {submitting && (
                      <IconLoader className="h-4 w-4 animate-spin" />
                    )}
                    Verify email
                  </Button>
                </form>

                <div className="flex items-center justify-between border-t border-border pt-4 text-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setView("auth");
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Change email
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || resending}
                    onClick={() => handleResendOtp("VERIFY_EMAIL")}
                    className="font-medium text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
                  >
                    {resending
                      ? "Sending..."
                      : cooldown > 0
                        ? `Resend in ${cooldown}s`
                        : "Resend code"}
                  </button>
                </div>
              </div>
            )}

            {view === "forgot-request" && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <h2 className="text-[22px] font-semibold tracking-tight">
                    Reset password
                  </h2>
                  <p className="text-[13.5px] text-muted-foreground">
                    We&apos;ll send a 6-digit verification code to your email.
                  </p>
                </div>

                {error && <FormAlert type="error" message={error} />}

                <form
                  onSubmit={handleForgotRequest}
                  noValidate
                  className="space-y-4"
                >
                  <div>
                    <Label htmlFor="forgot-email">Email address</Label>
                    <Input
                      id="forgot-email"
                      type="email"
                      placeholder="you@unipune.ac.in"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError("email");
                      }}
                      aria-invalid={Boolean(fieldErrors.email)}
                      className={`mt-1.5 ${fieldErrorClass(fieldErrors.email)}`}
                    />
                    <FieldError message={fieldErrors.email} />
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={submitting}
                  >
                    {submitting && (
                      <IconLoader className="h-4 w-4 animate-spin" />
                    )}
                    Send reset code
                  </Button>
                </form>

                <div className="border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setView("auth");
                    }}
                    className="text-[13px] font-medium text-muted-foreground hover:text-foreground"
                  >
                    Back to sign in
                  </button>
                </div>
              </div>
            )}

            {view === "forgot-reset" && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <h2 className="text-[22px] font-semibold tracking-tight">
                    Set new password
                  </h2>
                  <p className="text-[13.5px] text-muted-foreground">
                    Code sent to{" "}
                    <span className="font-medium text-foreground">{email}</span>.
                  </p>
                </div>

                {error && <FormAlert type="error" message={error} />}
                {notice && <FormAlert type="success" message={notice} />}
                {deliveryMode === "console" && (
                  <FormAlert
                    type="info"
                    message="SMTP not configured — check the server terminal for the OTP."
                  />
                )}

                <form
                  onSubmit={handleForgotReset}
                  noValidate
                  className="space-y-4"
                >
                  <div>
                    <Label htmlFor="reset-otp">6-digit code</Label>
                    <Input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="000000"
                      value={otp}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                        clearFieldError("otp");
                      }}
                      autoComplete="one-time-code"
                      aria-invalid={Boolean(fieldErrors.otp)}
                      className={`mt-1.5 font-mono text-center text-[22px] tracking-[0.35em] h-12 ${fieldErrorClass(fieldErrors.otp)}`}
                    />
                    <FieldError message={fieldErrors.otp} />
                  </div>

                  <div>
                    <Label htmlFor="reset-new-password">New password</Label>
                    <Input
                      id="reset-new-password"
                      type="password"
                      placeholder="8+ characters with a letter & number"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        clearFieldError("newPassword");
                      }}
                      autoComplete="new-password"
                      aria-invalid={Boolean(fieldErrors.newPassword)}
                      className={`mt-1.5 ${fieldErrorClass(fieldErrors.newPassword)}`}
                    />
                    <FieldError message={fieldErrors.newPassword} />
                  </div>

                  <div>
                    <Label htmlFor="reset-confirm-password">
                      Confirm new password
                    </Label>
                    <Input
                      id="reset-confirm-password"
                      type="password"
                      placeholder="Re-enter new password"
                      value={confirmNewPassword}
                      onChange={(e) => {
                        setConfirmNewPassword(e.target.value);
                        clearFieldError("confirmNewPassword");
                      }}
                      autoComplete="new-password"
                      aria-invalid={Boolean(fieldErrors.confirmNewPassword)}
                      className={`mt-1.5 ${fieldErrorClass(fieldErrors.confirmNewPassword)}`}
                    />
                    <FieldError message={fieldErrors.confirmNewPassword} />
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={submitting}
                  >
                    {submitting && (
                      <IconLoader className="h-4 w-4 animate-spin" />
                    )}
                    Save new password
                  </Button>
                </form>

                <div className="flex items-center justify-between border-t border-border pt-4 text-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setView("auth");
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Back to sign in
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || resending}
                    onClick={() => handleResendOtp("RESET_PASSWORD")}
                    className="font-medium text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
                  >
                    {resending
                      ? "Sending..."
                      : cooldown > 0
                        ? `Resend in ${cooldown}s`
                        : "Resend code"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <IconLoader className="h-6 w-6 animate-spin text-primary" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
