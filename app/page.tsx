"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/brand-mark";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";

const SAMPLE_DRIVES = [
  {
    role: "Frontend Software Engineer",
    company: "Vercel Labs",
    ctc: "14.0 LPA",
    match: 91,
    status: "Eligible",
  },
  {
    role: "Machine Learning Engineer",
    company: "Nimbus AI",
    ctc: "18.5 LPA",
    match: 84,
    status: "Eligible",
  },
  {
    role: "Backend Developer (Node.js)",
    company: "Corewave Systems",
    ctc: "12.0 LPA",
    match: 78,
    status: "Eligible",
  },
];

export default function HomePage() {
  const { session, loading } = useAuth();
  const portalHref = session ? homeRouteForSession(session) : "/login";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark className="h-7 w-7" />
            <span className="text-sm font-semibold tracking-tight">
              PlaceMate
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            {!loading && session ? (
              <Link href={portalHref}>
                <Button size="sm">
                  Open workspace
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link href="/login?tab=signup">
                  <Button size="sm">Create student account</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-14 lg:py-20">
        {/* Asymmetric Hero: Editorial Left + Live Console Preview Right */}
        <section className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-6">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-[42px] sm:leading-[1.12]">
              Campus placement operations built for computer science cohorts.
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground max-w-lg">
              PlaceMate connects Savitribai Phule Pune University MCA and MSc
              students, Placement Cell members, and the Training &amp; Placement
              Officer in dedicated role workspaces—with automated resume
              evaluation, pgvector job matching, and AI technical screening.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {!loading && session ? (
                <Link href={portalHref}>
                  <Button size="lg">
                    Continue to your portal
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/login?tab=signup">
                    <Button size="lg">
                      Register as a student
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button variant="outline" size="lg">
                      Sign in
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Product Preview Artifact */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3 text-xs">
                <span className="font-medium text-foreground">
                  Active Drives — Vector Match Ranking
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-blue-400">
                  <Sparkles className="h-3 w-3" />
                  pgvector 1536d
                </span>
              </div>

              <div className="divide-y divide-border">
                {SAMPLE_DRIVES.map((item) => (
                  <div
                    key={item.role}
                    className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">
                        {item.role}
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {item.company} ·{" "}
                        <span className="font-mono text-foreground/80">
                          ₹ {item.ctc}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {item.status}
                      </span>
                      <Badge
                        variant="outline"
                        className="border-blue-500/30 bg-blue-500/10 text-blue-300 font-mono tabular-nums"
                      >
                        {item.match}% fit
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 divide-x divide-border border-t border-border bg-muted/20 text-xs">
                <div className="px-4 py-3">
                  <div className="text-muted-foreground">ATS Score</div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-foreground tabular-nums">
                    86/100
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-muted-foreground">Role Fit</div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-blue-400 tabular-nums">
                    89%
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-muted-foreground">Tutor Avg</div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-emerald-400 tabular-nums">
                    4.5/5
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Dedicated Role Workspaces — Hairline Ledger (no card grid repetition) */}
        <section className="mt-20 border-t border-border pt-12">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="text-lg font-semibold tracking-tight">
              Three isolated workspaces
            </h2>
            <p className="text-sm text-muted-foreground">
              Every role sees only the workflows and permissions built for them.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 divide-y divide-border border-y border-border md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="py-6 md:pr-8">
              <div className="text-sm font-semibold text-foreground">
                Student Portal
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Self-register, upload a PDF resume for PC approval, browse
                eligible drives ranked by vector similarity, accept offers, and
                upskill with ATS, Tutor, and Improvisor agents.
              </p>
            </div>

            <div className="py-6 md:px-8">
              <div className="text-sm font-semibold text-foreground">
                Placement Cell Portal
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Review student profiles and PDFs in the approval queue, manage
                partner companies and placement drives, shortlist candidates
                with AI matching, and issue offers.
              </p>
            </div>

            <div className="py-6 md:pl-8">
              <div className="text-sm font-semibold text-foreground">
                Admin (TPO) Oversight
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Read-only executive dashboard tracking placement rates, active
                drives, student readiness benchmarks, and offer outcomes with
                instant CSV export.
              </p>
            </div>
          </div>
        </section>

        {/* Four AI Agents — Clean 2x2 Structural List */}
        <section className="mt-16">
          <h2 className="text-lg font-semibold tracking-tight">
            Multi-agent intelligence
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-2">
            <div className="border-t border-border pt-4">
              <div className="text-sm font-semibold text-foreground">
                ATS Resume Evaluator
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Parses PDF structure and evaluates readability, impact metrics,
                domain skill coverage, and missing core competencies in a single
                cached pass.
              </p>
            </div>

            <div className="border-t border-border pt-4">
              <div className="text-sm font-semibold text-foreground">
                Job-Resume Vector Matcher
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Embeds student profiles and job descriptions into 1536-dim
                pgvector indices to rank role fit and generate tailored gap
                explanations.
              </p>
            </div>

            <div className="border-t border-border pt-4">
              <div className="text-sm font-semibold text-foreground">
                Tutor Practice Agent
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Builds 5 scenario-based technical and behavioral MCQs from each
                student&apos;s strongest claimed resume skills and grades with
                detailed explanations.
              </p>
            </div>

            <div className="border-t border-border pt-4">
              <div className="text-sm font-semibold text-foreground">
                Improvisor Career Coach
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Synthesizes resume baseline and completed assessment history
                into a concise, cached skill trajectory verdict.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 text-xs text-muted-foreground sm:flex-row">
          <span>PlaceMate · Campus Placement Automation</span>
          <span>Department of Computer Science, Savitribai Phule Pune University</span>
        </div>
      </footer>
    </div>
  );
}
