"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  ClipboardCheck,
  Eye,
  FileSearch,
  GraduationCap,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth, homeRouteForSession } from "@/components/auth-provider";

export default function HomePage() {
  const { session, loading } = useAuth();
  const portalHref = session ? homeRouteForSession(session) : "/login";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
              PM
            </div>
            <span className="text-base font-semibold tracking-tight">
              PlaceMate
            </span>
          </Link>

          <div className="flex items-center gap-3">
            {!loading && session ? (
              <Link href={portalHref}>
                <Button size="sm">
                  Open workspace
                  <ArrowRight className="ml-1.5 h-4 w-4" />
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

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-16 lg:py-24">
        <div className="max-w-2xl space-y-6">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
            Campus placement operations for Pune University Computer Science.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg max-w-xl">
            One platform connecting MCA and MSc students, Placement Cell
            coordinators, and Training &amp; Placement Officers—backed by four
            specialized AI agents for resume review, semantic job matching,
            practice assessments, and career coaching.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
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
                    Get started as a student
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="outline" size="lg">
                    Sign in to portal
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Three dedicated portals */}
        <section className="mt-16 border-t border-border pt-12">
          <h2 className="text-lg font-semibold tracking-tight">
            Dedicated portals by role
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-foreground font-medium">
                <GraduationCap className="h-4 w-4 text-primary" />
                <span>Students</span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Build your academic profile, upload a PDF resume for PC
                verification, apply to eligible drives ranked by vector match,
                manage offers, and practice with AI assessments.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-foreground font-medium">
                <ClipboardCheck className="h-4 w-4 text-primary" />
                <span>Placement Cell Members</span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Verify student profiles in the approval queue, publish company
                drives, inspect AI-ranked candidate shortlists, move applicants
                across interview stages, and issue offers.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-foreground font-medium">
                <Eye className="h-4 w-4 text-primary" />
                <span>Admin (TPO Oversight)</span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Clean read-only view of campus placement drives, placement
                rates, student readiness scores, and final offer outcomes with
                one-click CSV export.
              </p>
            </div>
          </div>
        </section>

        {/* Four AI agents */}
        <section className="mt-14 border-t border-border pt-12">
          <h2 className="text-lg font-semibold tracking-tight">
            Built-in AI agents
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-border bg-card p-5 space-y-2">
              <FileSearch className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">ATS Resume Agent</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Evaluates PDF readability, document quality, domain role fit,
                and missing core skills using a hybrid rubric.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-5 space-y-2">
              <Briefcase className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Job-Resume Matcher</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Uses 1536-dim Gemini embeddings and pgvector cosine similarity
                to score job fit and explain skill gaps.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-5 space-y-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Tutor Assessment Agent</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Generates 5 tailored scenario MCQs directly from your resume to
                verify depth across claimed skills.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-5 space-y-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Improvisor Coach</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Synthesizes resume baseline and recent assessment scores into a
                targeted trajectory report.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        Department of Computer Science, Savitribai Phule Pune University
      </footer>
    </div>
  );
}
