-- Phase 1: Security (RLS lockdown), missing agent tables, job placement fields, and pgvector match RPCs.
-- Safe to run on an existing remote Supabase project (idempotent).

-- 1. Job placement fields: employment_type + ctc
do $$
begin
    if not exists (
        select 1 from pg_type t
        join pg_namespace n on n.oid = t.typnamespace
        where t.typname = 'employment_type' and n.nspname = 'public'
    ) then
        create type public.employment_type as enum ('FULL_TIME', 'INTERNSHIP');
    end if;
end $$;

alter table public.jobs
    add column if not exists employment_type public.employment_type not null default 'FULL_TIME',
    add column if not exists ctc text;

-- 2. Tutor agent: assessment_questions table
create table if not exists public.assessment_questions (
    id bigint generated always as identity primary key,

    assessment_id bigint not null
        references public.assessments(id)
        on delete cascade,

    question_type text not null
        check (question_type in ('technical', 'behavioral', 'puzzle', 'scenario')),
    question_text text not null,
    options jsonb not null,
    correct_answer text not null,
    explanation text not null,
    user_answer text,

    created_at timestamptz not null default now()
);

create index if not exists idx_assessment_questions_assessment_id
    on public.assessment_questions (assessment_id);

-- 3. Improvisor agent: cached coaching reports
create table if not exists public.improvisor_reports (
    id bigint generated always as identity primary key,

    student_id bigint not null
        references public.students(id)
        on delete cascade,

    resume_analysis_id bigint
        references public.resume_analyses(id)
        on delete set null,

    latest_assessment_id bigint
        references public.assessments(id)
        on delete set null,

    report text not null,
    model text,

    created_at timestamptz not null default now()
);

create index if not exists idx_improvisor_reports_student_id
    on public.improvisor_reports (student_id, created_at desc);

-- 4. Row Level Security (RLS) lockdown on all public tables.
-- All database reads/writes go through authenticated Next.js API routes using the service-role key.
-- Enabling RLS with no anon/authenticated policies prevents direct browser access via the publishable key.
alter table public.users enable row level security;
alter table public.students enable row level security;
alter table public.companies enable row level security;
alter table public.jobs enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_questions enable row level security;
alter table public.applications enable row level security;
alter table public.offers enable row level security;
alter table public.resume_analyses enable row level security;
alter table public.improvisor_reports enable row level security;

-- 5. Job-Resume Matcher Agent (pgvector cosine similarity RPCs)
create or replace function public.match_jobs_for_student(
    p_student_id bigint,
    p_limit integer default 50
)
returns table (
    job_id bigint,
    similarity double precision
)
language sql
stable
set search_path = public, extensions
as $$
    select
        j.id as job_id,
        greatest(0.0, least(1.0, 1.0 - (s.profile_embedding <=> j.job_embedding))) as similarity
    from public.students s
    join public.jobs j on j.is_active = true
    where s.id = p_student_id
      and s.profile_embedding is not null
      and j.job_embedding is not null
    order by s.profile_embedding <=> j.job_embedding asc
    limit greatest(1, least(coalesce(p_limit, 50), 200));
$$;

create or replace function public.match_students_for_job(
    p_job_id bigint,
    p_limit integer default 50
)
returns table (
    student_id bigint,
    similarity double precision
)
language sql
stable
set search_path = public, extensions
as $$
    select
        s.id as student_id,
        greatest(0.0, least(1.0, 1.0 - (s.profile_embedding <=> j.job_embedding))) as similarity
    from public.jobs j
    join public.students s on s.profile_status = 'APPROVED'
    where j.id = p_job_id
      and j.job_embedding is not null
      and s.profile_embedding is not null
    order by s.profile_embedding <=> j.job_embedding asc
    limit greatest(1, least(coalesce(p_limit, 50), 200));
$$;

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';
