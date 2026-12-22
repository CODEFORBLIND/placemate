"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { InlineDataBar, PlacementFunnelChart } from "@/components/data-viz";
import { StatusBadge } from "@/components/status-badges";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";
import { cn } from "@/lib/utils";

type PreviewTab = "student" | "pc" | "tpo";

const STUDENT_DRIVES = [
  {
    role: "Frontend Software Engineer",
    company: "Vercel Labs",
    mode: "Full-time · Remote",
    ctc: "14.0 LPA",
    match: 91,
    status: "APPROVED",
  },
  {
    role: "Machine Learning Engineer",
    company: "Nimbus AI",
    mode: "Full-time · Hybrid",
    ctc: "18.5 LPA",
    match: 84,
    status: "SHORTLISTED",
  },
  {
    role: "Backend Developer (Node.js)",
    company: "Corewave Systems",
    mode: "Full-time · On-site",
    ctc: "12.0 LPA",
    match: 78,
    status: "APPLIED",
  },
];

const PC_QUEUE = [
  {
    name: "Kabir Nair",
    meta: "MCA · 25112035 · 7.4 CGPA",
    ats: 76,
    status: "PENDING_APPROVAL",
  },
  {
    name: "Saanvi Reddy",
    meta: "MSc · 25112041 · 7.9 CGPA",
    ats: 82,
    status: "PENDING_APPROVAL",
  },
  {
    name: "Diya Patel",
    meta: "MSc · 25112024 · 8.2 CGPA",
    ats: 88,
    status: "APPROVED",
  },
];

export default function HomePage() {
  const { session, loading } = useAuth();
  const [previewTab, setPreviewTab] = useState<PreviewTab>("student");
  const portalHref = session ? homeRouteForSession(session) : "/login";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-18 max-w-[1320px] items-center justify-between px-6 lg:px-10">
          <Link href="/" className="flex items-center gap-3">
            <BrandMark className="h-8 w-8" />
            <div>
              <div className="text-[16px] font-semibold tracking-tight leading-none">
                PlaceMate
              </div>
              <div className="mt-0.5 text-[12px] text-muted-foreground">
                SPPU · Dept. of Computer Science
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {!loading && session ? (
              <Link href={portalHref}>
                <Button size="default">
                  Open workspace
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="default">
                    Sign in
                  </Button>
                </Link>
                <Link href="/login?tab=signup">
                  <Button size="default">Student registration</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero with Architectural Cobalt Grid Backdrop */}
        <section className="relative overflow-hidden border-b border-border">
          <div
            aria-hidden="true"
            className="cobalt-grid-bg pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-1/4 h-[360px] w-[540px] rounded-full bg-[#2563eb]/[0.11] blur-[110px]"
          />

          <div className="relative mx-auto max-w-[1320px] px-6 py-16 lg:px-10 lg:py-24">
            <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:items-center">
              {/* Left Editorial Column */}
              <div className="lg:col-span-5 space-y-7">
                <h1 className="text-[40px] font-semibold tracking-[-0.03em] leading-[1.08] text-foreground sm:text-[52px]">
                  Campus placement operations, engineered end to end.
                </h1>
                <p className="text-[17px] leading-[1.6] text-muted-foreground max-w-xl">
                  Built for Pune University&apos;s MCA and MSc cohorts. Three
                  role-isolated workspaces for Students, Placement Cell members,
                  and the TPO—backed by ATS resume audits, pgvector drive
                  matching, and technical MCQ screenings.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  {!loading && session ? (
                    <Link href={portalHref}>
                      <Button size="lg">
                        Continue to your workspace
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  ) : (
                    <>
                      <Link href="/login">
                        <Button size="lg">
                          Sign in to portal
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      </Link>
                      <Link href="/login?tab=signup">
                        <Button variant="outline" size="lg">
                          Register as student
                        </Button>
                      </Link>
                    </>
                  )}
                </div>
              </div>

              {/* Right Interactive 3-Role Live Product Preview */}
              <div className="lg:col-span-7" data-ui="true">
                <div className="overflow-hidden rounded-lg border border-[#2a3042] border-t-2 border-t-[#3b82f6] bg-[#101116] shadow-[0_24px_70px_rgba(0,0,0,0.65)]">
                  {/* Clickable Role Preview Tabs */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#0c0d12] px-5 py-3.5">
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: "student", label: "Student Portal" },
                          { id: "pc", label: "Placement Cell" },
                          { id: "tpo", label: "TPO Oversight" },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPreviewTab(tab.id)}
                          className={cn(
                            "rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                            previewTab === tab.id
                              ? "bg-[#1a243d] text-[#93c5fd] border border-[#3b82f6]/40"
                              : "text-muted-foreground hover:bg-[#171820] hover:text-foreground border border-transparent",
                          )}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <Link
                      href={`/login?role=${previewTab}`}
                      className="inline-flex items-center gap-1 text-[13px] font-medium text-[#60a5fa] hover:underline"
                    >
                      Try this portal
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {/* Preview Body */}
                  {previewTab === "student" && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-[14px]">
                        <thead>
                          <tr className="border-b border-border text-[13px] text-muted-foreground">
                            <th className="h-11 px-5 text-left font-medium">
                              Placement drive
                            </th>
                            <th className="h-11 px-5 text-right font-medium">
                              CTC
                            </th>
                            <th className="h-11 px-5 text-right font-medium">
                              Vector match
                            </th>
                            <th className="h-11 px-5 text-right font-medium">
                              Status
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1b1c24]">
                          {STUDENT_DRIVES.map((row) => (
                            <tr
                              key={row.role}
                              className="transition-colors hover:bg-[#151722]"
                            >
                              <td className="px-5 py-4">
                                <div className="font-medium text-foreground">
                                  {row.role}
                                </div>
                                <div className="text-[13px] text-muted-foreground">
                                  {row.company} · {row.mode}
                                </div>
                              </td>
                              <td className="px-5 py-4 text-right font-mono text-[13px] tabular-nums">
                                ₹ {row.ctc}
                              </td>
                              <td className="px-5 py-4 text-right">
                                <InlineDataBar value={row.match} />
                              </td>
                              <td className="px-5 py-4 text-right">
                                <StatusBadge status={row.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {previewTab === "pc" && (
                    <div className="divide-y divide-[#1b1c24]">
                      <div className="grid grid-cols-3 divide-x divide-border bg-[#0d0e14] text-center">
                        <div className="py-4 px-4">
                          <div className="text-[12px] text-muted-foreground">
                            Pending queue
                          </div>
                          <div className="mt-1 text-[22px] font-semibold tabular-nums text-[#e5a835]">
                            2
                          </div>
                        </div>
                        <div className="py-4 px-4">
                          <div className="text-[12px] text-muted-foreground">
                            Active drives
                          </div>
                          <div className="mt-1 text-[22px] font-semibold tabular-nums text-[#60a5fa]">
                            4
                          </div>
                        </div>
                        <div className="py-4 px-4">
                          <div className="text-[12px] text-muted-foreground">
                            Placed
                          </div>
                          <div className="mt-1 text-[22px] font-semibold tabular-nums text-[#45c47c]">
                            1
                          </div>
                        </div>
                      </div>
                      {PC_QUEUE.map((row) => (
                        <div
                          key={row.name}
                          className="flex items-center justify-between px-5 py-4 hover:bg-[#151722]"
                        >
                          <div>
                            <div className="text-[15px] font-medium">
                              {row.name}
                            </div>
                            <div className="font-mono text-[13px] text-muted-foreground">
                              {row.meta}
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <InlineDataBar value={row.ats} />
                            <StatusBadge status={row.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {previewTab === "tpo" && (
                    <div className="p-6 space-y-5">
                      <div className="flex items-baseline justify-between border-b border-border pb-4">
                        <div>
                          <div className="text-[13px] text-muted-foreground">
                            Departmental Placement Cycle · Read-Only
                          </div>
                          <div className="mt-1 text-[16px] font-semibold">
                            MCA &amp; MSc Computer Science Funnel
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-[28px] font-semibold tabular-nums text-[#45c47c]">
                            74%
                          </span>
                          <div className="text-[12px] text-muted-foreground">
                            target progress
                          </div>
                        </div>
                      </div>
                      <PlacementFunnelChart
                        stages={[
                          { label: "Registered cohort", count: 84 },
                          { label: "PC verified profiles", count: 78 },
                          { label: "Active applications", count: 142 },
                          { label: "Offers issued", count: 64 },
                          {
                            label: "Offers accepted (Placed)",
                            count: 58,
                            highlight: true,
                          },
                        ]}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Direct Clickable Portal Entrypoints */}
        <section className="mx-auto max-w-[1320px] px-6 py-18 lg:px-10">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-[26px] font-semibold tracking-tight">
                Choose your workspace
              </h2>
              <p className="mt-1 text-[15px] text-muted-foreground">
                Click any role to jump straight to sign-in with that workspace
                ready.
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                role: "student",
                title: "Student Portal",
                action: "Enter Student sign-in",
                desc: "Verify academic records, run ATS resume scoring, browse eligible drives sorted by pgvector match, take 5-question screenings, and accept offers.",
                highlights: [
                  "Vector-matched job discovery",
                  "ATS + Tutor + Improvisor AI studio",
                  "Offer acceptance & tracking",
                ],
              },
              {
                role: "pc",
                title: "Placement Cell Portal",
                action: "Enter PC Member sign-in",
                desc: "Approve submitted profiles with live PDF preview, create and edit partner drives, inspect AI candidate shortlists, and issue placement offers.",
                highlights: [
                  "1-click approval & shortlist workbench",
                  "Full companies & drives CRUD",
                  "AI-ranked candidate pool per drive",
                ],
              },
              {
                role: "tpo",
                title: "Admin (TPO Oversight)",
                action: "Enter TPO sign-in",
                desc: "Clean read-only oversight of the departmental placement cycle, conversion funnels, student readiness scores, and CSV-exportable offer ledgers.",
                highlights: [
                  "Strictly read-only executive view",
                  "Cohort readiness & funnel tracking",
                  "One-click CSV reporting",
                ],
              },
            ].map((portal) => (
              <Link
                key={portal.role}
                href={`/login?role=${portal.role}`}
                className="group flex flex-col justify-between rounded-lg border border-border bg-card p-6 transition-all hover:border-[#3b82f6]/60 hover:bg-[#13151e]"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[19px] font-semibold tracking-tight text-foreground group-hover:text-[#93c5fd] transition-colors">
                      {portal.title}
                    </h3>
                    <ArrowUpRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#60a5fa]" />
                  </div>
                  <p className="text-[14px] leading-[1.6] text-muted-foreground">
                    {portal.desc}
                  </p>
                  <ul className="space-y-2 pt-2">
                    {portal.highlights.map((h) => (
                      <li
                        key={h}
                        className="flex items-center gap-2 text-[14px] text-[#d4d4df]"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3b82f6]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 border-t border-border pt-4 text-[14px] font-medium text-[#60a5fa] flex items-center justify-between">
                  <span>{portal.action}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Four Specialized AI Agents */}
        <section className="border-t border-border bg-[#0c0c10]">
          <div className="mx-auto max-w-[1320px] px-6 py-18 lg:px-10">
            <h2 className="text-[26px] font-semibold tracking-tight">
              Four integrated AI agents
            </h2>
            <p className="mt-1 text-[15px] text-muted-foreground">
              Every agent operates on verified student profiles, resumes, and
              PostgreSQL pgvector indices.
            </p>

            <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  name: "ATS Resume Evaluator",
                  metric: "Hybrid rubric",
                  body: "Parses PDF structure, scores document readability and domain role fit, and identifies missing core skills.",
                },
                {
                  name: "Job-Resume Matcher",
                  metric: "pgvector 1536d",
                  body: "Computes cosine similarity between student resumes and job descriptions and explains fit gaps on demand.",
                },
                {
                  name: "Tutor Practice Agent",
                  metric: "5-MCQ screening",
                  body: "Generates scenario-based technical and behavioral questions tailored strictly to claimed resume skills.",
                },
                {
                  name: "Improvisor Coach",
                  metric: "Cached trajectory",
                  body: "Synthesizes resume baseline and completed assessment history into focused next-step coaching.",
                },
              ].map((agent) => (
                <div
                  key={agent.name}
                  className="border-t-2 border-t-[#3b82f6]/70 pt-5 space-y-2.5"
                >
                  <div className="font-mono text-[12px] text-[#60a5fa]">
                    {agent.metric}
                  </div>
                  <h3 className="text-[17px] font-semibold text-foreground">
                    {agent.name}
                  </h3>
                  <p className="text-[14px] leading-[1.6] text-muted-foreground">
                    {agent.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-7">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-2 px-6 text-[13px] text-muted-foreground sm:flex-row lg:px-10">
          <span>PlaceMate · Campus Placement Automation</span>
          <span>
            Department of Computer Science, Savitribai Phule Pune University
          </span>
        </div>
      </footer>
    </div>
  );
}
