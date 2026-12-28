"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  IconArrowRight,
  IconArrowUpRight,
  IconCheck,
  IconCheckCircle,
  IconFile,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { ModeToggle } from "@/components/theme-toggle";
import {
  CohortProgressRow,
  InlineDataBar,
  PlacementFunnelChart,
} from "@/components/data-viz";
import { StageRail, StatusBadge } from "@/components/status-badges";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";
import { cn } from "@/lib/utils";

type PreviewTab = "student" | "pc" | "tpo";

const STUDENT_DRIVES = [
  {
    id: 1,
    role: "Frontend Software Engineer",
    company: "Vercel Labs",
    mode: "Full-time · Remote",
    ctc: "14.0 LPA",
    deadline: "18 Jan",
    match: 91,
    minCgpa: "7.5",
    maxBacklogs: "0",
    stage: "SHORTLISTED" as const,
    statusLabel: "Eligible",
    summary:
      "Build reactive Next.js developer interfaces and design systems with the core web platform team.",
  },
  {
    id: 2,
    role: "Machine Learning Engineer",
    company: "Nimbus AI",
    mode: "Full-time · Hybrid",
    ctc: "18.5 LPA",
    deadline: "22 Jan",
    match: 84,
    minCgpa: "8.0",
    maxBacklogs: "0",
    stage: "INTERVIEWING" as const,
    statusLabel: "Interviewing",
    summary:
      "Train and evaluate retrieval and ranking models for enterprise search workflows.",
  },
  {
    id: 3,
    role: "Backend Systems Developer",
    company: "Corewave Systems",
    mode: "Full-time · On-site",
    ctc: "12.0 LPA",
    deadline: "25 Jan",
    match: 78,
    minCgpa: "7.0",
    maxBacklogs: "1",
    stage: "APPLIED" as const,
    statusLabel: "Applied",
    summary:
      "Design high-throughput Go and PostgreSQL services powering campus telemetry pipelines.",
  },
];

const PC_QUEUE = [
  {
    name: "Kabir Nair",
    roll: "25112035",
    program: "MCA",
    cgpa: "7.4",
    backlogs: "0 active",
    ats: 76,
    status: "PENDING_APPROVAL",
  },
  {
    name: "Saanvi Reddy",
    roll: "25112041",
    program: "MSc",
    cgpa: "7.9",
    backlogs: "0 active",
    ats: 82,
    status: "PENDING_APPROVAL",
  },
  {
    name: "Diya Patel",
    roll: "25112024",
    program: "MSc",
    cgpa: "8.2",
    backlogs: "0 active",
    ats: 88,
    status: "APPROVED",
  },
];

const ROLE_COLUMNS = [
  {
    role: "student",
    title: "Students",
    summary:
      "Browse open drives in a split reading dossier, verify your CGPA and backlog eligibility before applying, track all four interview stages, and sharpen readiness with ATS diagnostics and daily practice quizzes.",
    capabilities: [
      "Master-detail drive explorer with live eligibility checks",
      "Four-stage visual application tracker with Placement Cell notes",
      "Resume ATS review, daily 5-question practice, and coaching",
    ],
    cta: "Try Student workspace",
  },
  {
    role: "pc",
    title: "Placement Cell",
    summary:
      "Verify student profiles in a keyboard-driven split desk, publish drives with strict MCA/MSc cutoffs, shortlist candidates in a drive-filtered Kanban board, and issue placement offers with instant email alerts.",
    capabilities: [
      "Split-screen profile verification desk with inline feedback",
      "Drive-filtered Kanban board and dense ledger for applications",
      "AI-ranked candidate matching across every active campus drive",
    ],
    cta: "Try Placement Cell desk",
  },
  {
    role: "tpo",
    title: "Training & Placement Officer",
    summary:
      "Monitor seasonal placement velocity at a glance. Track conversion from verification to accepted offers, compare MCA and MSc readiness side by side, and export structured offer CSVs for department reporting.",
    capabilities: [
      "Stage-to-stage placement funnel with live conversion rates",
      "MCA vs MSc cohort placement and readiness comparison",
      "Read-only oversight ledger with one-click CSV offer export",
    ],
    cta: "Try TPO ledger",
  },
];

export default function HomePage() {
  const { session, loading } = useAuth();
  const [previewTab, setPreviewTab] = useState<PreviewTab>("student");
  const [activeDriveId, setActiveDriveId] = useState<number>(1);
  const portalHref = session ? homeRouteForSession(session) : "/login";

  const activeDrive =
    STUDENT_DRIVES.find((d) => d.id === activeDriveId) ?? STUDENT_DRIVES[0];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Committed Botanical Pine Header */}
      <header className="sticky top-0 z-40 h-14 border-b border-shell-border bg-shell text-shell-foreground">
        <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark className="h-7 w-7 text-shell-foreground" />
            <div className="flex items-baseline gap-2.5">
              <span className="text-[15.5px] font-semibold tracking-[-0.02em]">
                PlaceMate
              </span>
              <span className="hidden sm:inline text-[12.5px] text-shell-muted">
                SPPU Dept. of Computer Science
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ModeToggle tone="shell" />
            {!loading && session ? (
              <Link href={portalHref}>
                <Button size="sm" variant="default">
                  Open workspace
                  <IconArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="shell-ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link href="/login?tab=signup">
                  <Button size="sm" variant="default">
                    Student sign up
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Committed Pine Hero Band */}
        <section className="bg-shell text-shell-foreground border-b border-shell-border">
          <div className="mx-auto max-w-[1360px] px-5 pt-14 pb-20 sm:px-8 lg:pt-20 lg:pb-28">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7 space-y-5">
                <h1 className="text-[38px] font-semibold tracking-[-0.035em] leading-[1.06] text-shell-foreground sm:text-[52px] lg:text-[58px]">
                  Campus placements, built like a precision studio.
                </h1>
                <p className="max-w-[54ch] text-[16px] leading-[1.6] text-shell-muted sm:text-[17px]">
                  One dedicated operating system for Savitribai Phule Pune
                  University’s MCA and MSc Computer Science placement season —
                  uniting student discovery, Placement Cell triage, and TPO
                  oversight.
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-5 lg:items-end">
                <div className="flex flex-wrap items-center gap-2.5">
                  {!loading && session ? (
                    <Link href={portalHref}>
                      <Button size="lg" variant="default">
                        Open your workspace
                        <IconArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  ) : (
                    <>
                      <Link href="/login">
                        <Button size="lg" variant="default">
                          Sign in to portal
                          <IconArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Link href="/login?tab=signup">
                        <Button size="lg" variant="shell">
                          Create student profile
                        </Button>
                      </Link>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-shell-border pt-4 text-[13px] text-shell-muted">
                  <span>MCA &amp; MSc Computer Science</span>
                  <span>Live ATS &amp; Role Matching</span>
                  <span>Verified Offer Ledger</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Workspace Monograph Preview — bridges the Pine Hero and Mineral Alabaster Canvas */}
        <section className="mx-auto max-w-[1360px] px-5 sm:px-8 -mt-12 lg:-mt-16 pb-16">
          <div className="overflow-hidden rounded-[10px] border border-border bg-card shadow-lg">
            {/* Workspace Switcher Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/55 px-4 py-3 sm:px-6">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "student", label: "Student Dossier" },
                    { id: "pc", label: "Placement Cell Desk" },
                    { id: "tpo", label: "TPO Ledger" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewTab(tab.id)}
                    className={cn(
                      "rounded-[6px] px-3 py-1.5 text-[13px] font-medium transition-colors",
                      previewTab === tab.id
                        ? "bg-card text-foreground border border-border shadow-2xs"
                        : "text-muted-foreground hover:text-foreground border border-transparent",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <Link
                href={`/login?role=${previewTab}`}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
              >
                Open live demo
                <IconArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* STUDENT PREVIEW: Master-Detail Split */}
            {previewTab === "student" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
                <div className="lg:col-span-5 divide-y divide-border">
                  {STUDENT_DRIVES.map((drive) => {
                    const selected = drive.id === activeDrive.id;
                    return (
                      <button
                        key={drive.id}
                        type="button"
                        onClick={() => setActiveDriveId(drive.id)}
                        className={cn(
                          "w-full px-5 py-4 text-left transition-colors",
                          selected
                            ? "bg-primary/6"
                            : "hover:bg-muted/45",
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[14.5px] font-semibold text-foreground truncate">
                              {drive.role}
                            </div>
                            <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                              {drive.company} · {drive.mode}
                            </div>
                          </div>
                          <InlineDataBar value={drive.match} />
                        </div>
                        <div className="mt-3 flex items-center justify-between text-[12px]">
                          <span className="font-mono font-medium text-foreground tabular-nums">
                            ₹ {drive.ctc}
                          </span>
                          <span className="font-mono text-muted-foreground tabular-nums">
                            Closes {drive.deadline}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-7 p-6 sm:p-7 space-y-5 bg-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[20px] font-semibold tracking-tight text-foreground">
                        {activeDrive.role}
                      </h2>
                      <p className="mt-0.5 text-[13.5px] text-muted-foreground">
                        {activeDrive.company} · {activeDrive.mode}
                      </p>
                    </div>
                    <StatusBadge
                      status="APPROVED"
                      labelOverride={activeDrive.statusLabel}
                    />
                  </div>

                  <p className="text-[14px] leading-[1.6] text-muted-foreground max-w-[60ch]">
                    {activeDrive.summary}
                  </p>

                  <div className="grid grid-cols-3 divide-x divide-border rounded-[7px] border border-border bg-muted/35">
                    <div className="px-4 py-3">
                      <div className="text-[11.5px] text-muted-foreground">
                        Package
                      </div>
                      <div className="mt-0.5 font-mono text-[14px] font-semibold">
                        ₹ {activeDrive.ctc}
                      </div>
                    </div>
                    <div className="px-4 py-3">
                      <div className="text-[11.5px] text-muted-foreground">
                        Min CGPA
                      </div>
                      <div className="mt-0.5 font-mono text-[14px] font-semibold text-primary">
                        ≥ {activeDrive.minCgpa} ✓
                      </div>
                    </div>
                    <div className="px-4 py-3">
                      <div className="text-[11.5px] text-muted-foreground">
                        Max Backlogs
                      </div>
                      <div className="mt-0.5 font-mono text-[14px] font-semibold text-primary">
                        ≤ {activeDrive.maxBacklogs} ✓
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="text-[12px] font-medium text-muted-foreground">
                      Application progress
                    </div>
                    <StageRail status={activeDrive.stage} />
                  </div>
                </div>
              </div>
            )}

            {/* PC PREVIEW: Split Triage Desk */}
            {previewTab === "pc" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
                <div className="lg:col-span-6 divide-y divide-border">
                  {PC_QUEUE.map((row, idx) => (
                    <div
                      key={row.roll}
                      className={cn(
                        "flex items-center justify-between gap-4 px-5 py-4",
                        idx === 0 && "bg-primary/6",
                      )}
                    >
                      <div>
                        <div className="text-[14.5px] font-medium text-foreground">
                          {row.name}
                        </div>
                        <div className="mt-0.5 font-mono text-[12px] text-muted-foreground">
                          {row.program} · {row.roll} · {row.cgpa} CGPA
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <InlineDataBar value={row.ats} />
                        <StatusBadge status={row.status} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="lg:col-span-6 p-6 sm:p-7 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[19px] font-semibold tracking-tight">
                        Kabir Nair
                      </h2>
                      <p className="font-mono text-[12.5px] text-muted-foreground mt-0.5">
                        25112035 · MCA (2024–2026) · 7.4 CGPA · 0 active backlogs
                      </p>
                    </div>
                    <StatusBadge status="PENDING_APPROVAL" />
                  </div>
                  <div className="flex items-center justify-between rounded-[7px] border border-border bg-muted/40 px-4 py-3 text-[13.5px]">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <IconFile className="h-4 w-4 text-primary" />
                      kabir-nair-resume.pdf
                    </span>
                    <span className="font-mono text-[12px] text-muted-foreground">
                      ATS 76%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <Link href="/login?role=pc">
                      <Button size="sm">
                        <IconCheck className="h-4 w-4" />
                        Verify &amp; approve profile
                      </Button>
                    </Link>
                    <Link href="/login?role=pc">
                      <Button size="sm" variant="outline">
                        Request changes
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* TPO PREVIEW: Executive Seasonal Ledger */}
            {previewTab === "tpo" && (
              <div className="grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-12">
                <div className="lg:col-span-7 space-y-4">
                  <div className="text-[14px] font-semibold text-foreground">
                    Seasonal conversion funnel
                  </div>
                  <PlacementFunnelChart
                    stages={[
                      { label: "Registered students", count: 142 },
                      { label: "Verified profiles", count: 128 },
                      { label: "Interview scheduled", count: 94 },
                      { label: "Offers accepted (Placed)", count: 76, highlight: true },
                    ]}
                  />
                </div>
                <div className="lg:col-span-5 space-y-5 lg:border-l lg:border-border lg:pl-8">
                  <div className="text-[14px] font-semibold text-foreground">
                    Program placement split
                  </div>
                  <CohortProgressRow
                    label="MCA Cohort"
                    placed={44}
                    total={72}
                    meta="Avg ATS 81%"
                  />
                  <CohortProgressRow
                    label="MSc (CS) Cohort"
                    placed={32}
                    total={56}
                    meta="Avg ATS 78%"
                  />
                  <div className="pt-2 border-t border-border flex items-baseline justify-between">
                    <span className="text-[13px] text-muted-foreground">
                      Overall placement rate
                    </span>
                    <span className="font-mono text-[22px] font-semibold text-primary tabular-nums">
                      59%
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Three-Role Architectural Index — clean hairline columns, zero icon boxes */}
        <section className="border-t border-border bg-card">
          <div className="mx-auto max-w-[1360px] px-5 py-16 sm:px-8 lg:py-20">
            <div className="mb-12 max-w-2xl space-y-2.5">
              <h2 className="text-[28px] font-semibold tracking-[-0.025em] leading-tight text-foreground sm:text-[32px]">
                Three dedicated workspaces, shaped around each role’s daily work.
              </h2>
              <p className="text-[15px] leading-[1.6] text-muted-foreground">
                Every view is stripped of generic dashboard chrome so students,
                coordinators, and department leadership act without friction.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-10 lg:grid-cols-3 lg:gap-0 lg:divide-x lg:divide-border">
              {ROLE_COLUMNS.map((col, idx) => (
                <div
                  key={col.role}
                  className={cn(
                    "flex flex-col justify-between space-y-6",
                    idx === 0 && "lg:pr-9",
                    idx === 1 && "lg:px-9",
                    idx === 2 && "lg:pl-9",
                  )}
                >
                  <div className="space-y-4">
                    <h3 className="text-[19px] font-semibold tracking-tight text-foreground">
                      {col.title}
                    </h3>
                    <p className="text-[14px] leading-[1.65] text-muted-foreground">
                      {col.summary}
                    </p>
                    <ul className="space-y-2 pt-1">
                      {col.capabilities.map((cap) => (
                        <li
                          key={cap}
                          className="flex items-start gap-2 text-[13.5px] text-foreground/90"
                        >
                          <IconCheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2">
                    <Link
                      href={`/login?role=${col.role}`}
                      className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-primary hover:underline"
                    >
                      {col.cta}
                      <IconArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-5 py-5 text-[13px] text-muted-foreground sm:px-8">
          <span>
            PlaceMate · Department of Computer Science, Savitribai Phule Pune
            University
          </span>
          <span className="font-mono text-[12px]">MCA &amp; MSc Placements</span>
        </div>
      </footer>
    </div>
  );
}
