# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Students (MCA & MSc Computer Science, SPPU):** Discover eligible campus placement drives, submit one-click applications, track application stages and PC remarks, decide on offers, and improve readiness through AI resume diagnostics, daily practice quizzes, and coaching.
- **Placement Cell (PC) Members:** High-velocity campus placement operators who verify student academic profiles and resumes, onboard partner companies, publish placement drives with eligibility cutoffs, progress applicants across shortlisting/interview/offer stages, and monitor the student roster.
- **Training & Placement Officer (TPO):** Read-only executive oversight lead tracking seasonal placement conversion, MCA vs MSc cohort readiness, active campus drives, offer outcomes, and exporting structured CSV placement reports.

## Product Purpose

PlaceMate streamlines campus placement operations and career readiness for the Department of Computer Science at Savitribai Phule Pune University (SPPU), uniting students, Placement Cell coordinators, and TPO leadership in a single multi-agent platform.

## Positioning

Combines deterministic placement operations (profile verification, eligibility enforcement, stage progression, offer issuance) with integrated AI career agents (ATS resume diagnostics, semantic job-student fit matching, tailored daily practice assessments, and personal coaching).

## Operating Context

- Used on laptops and mobile devices during active placement drives, pre-placement talks, and profile verification sprints.
- Students frequently check eligibility criteria against their own CGPA/backlogs and review PDF resumes before applying.
- PC members process batches of profile verifications and shortlist candidates per drive under tight timelines.
- TPO inspects overall cohort velocity and exports CSV summaries for university administration.

## Capabilities and Constraints

- Stack: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Base UI primitives, Supabase backend, existing `/api/*` endpoints preserved unchanged.
- Roles resolved from `students.pc_role` (`STUDENT`, `MEMBER` -> PC, `COORDINATOR` -> TPO).
- Students must complete 3-step onboarding and receive PC `APPROVED` verification before accessing `/student`.
- Daily practice assessments enforce a 24-hour cooldown with live server-synchronized countdown.
- All user-facing destructive or binding actions (withdrawing applications, accepting/declining offers) use accessible in-app confirmation rather than raw browser alerts.

## Brand Commitments

- Name: **PlaceMate** — SPPU Department of Computer Science (MCA & MSc Placements).
- Visual Direction: **Swiss Monograph** — mineral alabaster ground, deep botanical-pine top studio command bar, crisp white dossier panes, Schibsted Grotesk + JetBrains Mono.
- Must never look like a generic SaaS admin dashboard or boilerplate college portal.

## Product Principles

1. **Function precedes form:** Eliminate modal hopping and cryptic icon-only action rows; surface reading and action side-by-side in split workspaces and clearly labeled controls.
2. **Role-native ergonomics:** Students browse in master-detail dossiers; PC members triage in split queues and drive-filtered pipelines; TPO reads an executive seasonal ledger.
3. **Calm authority:** High-craft Swiss studio discipline — restrained neutrals tinted from botanical stone, committed deep-pine structural navigation, and semantic color reserved strictly for live states and primary decisions.
4. **Honest states:** Every screen handles loading, empty, error, ineligible, and cooldown states directly with clear next actions.
