"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { InlineDataBar } from "@/components/data-viz";
import { StatusBadge } from "@/components/status-badges";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";

const PREVIEW_DRIVES = [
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
  {
    role: "Data Science & Analytics Intern",
    company: "Quantel Analytics",
    mode: "Internship · Hybrid",
    ctc: "35k / mo",
    match: 73,
    status: "APPLIED",
  },
];

export default function HomePage() {
  const { session, loading } = useAuth();
  const portalHref = session ? homeRouteForSession(session) : "/login";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-[14px] font-semibold tracking-tight">
              PlaceMate
            </span>
          </Link>

          <div className="flex items-center gap-2">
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
                  <Button size="sm">Register</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-6 py-16 lg:py-24">
        <section className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5 space-y-5">
            <h1 className="text-[32px] font-semibold tracking-[-0.025em] leading-[1.15] text-foreground sm:text-[38px]">
              Campus placements for Pune University Computer Science.
            </h1>
            <p className="text-[15px] leading-[1.6] text-muted-foreground">
              Operational software for MCA and MSc placement cycles. Students
              verify profiles and match with drives; Placement Cell members run
              shortlists and offers; the TPO monitors outcomes in a read-only
              console.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {!loading && session ? (
                <Link href={portalHref}>
                  <Button size="default">
                    Continue to workspace
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/login">
                    <Button size="default">
                      Sign in to portal
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/login?tab=signup">
                    <Button variant="outline" size="default">
                      Student registration
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Real App Table Fragment (data-ui) */}
          <div className="lg:col-span-7" data-ui="true">
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3 text-[12px]">
                <span className="font-medium text-foreground">
                  Active drives · 2026 Placement Cycle
                </span>
                <span className="text-muted-foreground tabular-nums">
                  Ranked by pgvector similarity
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-border text-[12px] text-muted-foreground">
                      <th className="h-9 px-4 text-left font-normal">Role</th>
                      <th className="h-9 px-4 text-right font-normal">CTC</th>
                      <th className="h-9 px-4 text-right font-normal">Match</th>
                      <th className="h-9 px-4 text-right font-normal">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#19191d]">
                    {PREVIEW_DRIVES.map((row) => (
                      <tr key={row.role} className="hover:bg-[#151518]">
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">
                            {row.role}
                          </div>
                          <div className="text-[12px] text-muted-foreground">
                            {row.company} · {row.mode}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[12px] tabular-nums text-foreground">
                          ₹ {row.ctc}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <InlineDataBar value={row.match} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <StatusBadge status={row.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Role Workspaces */}
        <section className="mt-20 border-t border-border pt-10">
          <h2 className="text-[16px] font-semibold tracking-tight">
            Role-separated workspaces
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="space-y-1.5">
              <div className="text-[14px] font-medium text-foreground">
                Students
              </div>
              <p className="text-[13px] leading-[1.6] text-muted-foreground">
                Complete academic verification, run ATS resume audits, discover
                eligible drives sorted by semantic vector match, take 5-question
                technical screenings, and respond to offers.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[14px] font-medium text-foreground">
                Placement Cell Members
              </div>
              <p className="text-[13px] leading-[1.6] text-muted-foreground">
                Review student profiles and PDF resumes in the approval queue,
                manage partner companies and drives, inspect AI-ranked candidate
                shortlists, and issue offers.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[14px] font-medium text-foreground">
                Admin (TPO Oversight)
              </div>
              <p className="text-[13px] leading-[1.6] text-muted-foreground">
                Read-only departmental visibility across placement rates,
                pipeline funnels, active drives, student readiness benchmarks,
                and exportable CSV offer ledgers.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-5">
        <div className="mx-auto flex max-w-[1160px] flex-col items-center justify-between gap-2 px-6 text-[12px] text-muted-foreground sm:flex-row">
          <span>PlaceMate</span>
          <span>
            Department of Computer Science, Savitribai Phule Pune University
          </span>
        </div>
      </footer>
    </div>
  );
}
