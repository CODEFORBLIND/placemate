-- ATS agent: analysis jobs + results (one row per student / resume file / domain / rubric)
-- and the private storage bucket that holds the resume PDFs.

create table if not exists public.resume_analyses (
    id bigint generated always as identity primary key,

    student_id bigint not null
        references public.students(id)
        on delete cascade,

    -- Cache / dedupe key: (student_id, resume_sha256, domain_key, rubric_version).
    -- domain_key is the domain id when it is known up front (override or preferred_roles), else 'auto'.
    resume_sha256 text not null check (resume_sha256 ~ '^[0-9a-f]{64}$'),
    domain_key text not null,
    rubric_version text not null,
    resume_storage_path text not null,

    -- Inputs snapshotted at enqueue time: the worker must not depend on later profile edits.
    domain_override text,
    preferred_roles text[],

    -- Queue state
    status text not null default 'queued'
        check (status in ('queued', 'processing', 'done', 'failed')),
    attempts integer not null default 0,
    run_after timestamptz not null default now(),
    locked_at timestamptz,
    started_at timestamptz,
    completed_at timestamptz,

    -- Result (only when status = 'done')
    ats_score integer check (ats_score between 0 and 100),
    role_fit_score integer check (role_fit_score between 0 and 100),
    domain_id text,
    domain_source text,
    domain_confidence text check (domain_confidence in ('high', 'medium', 'low')),
    result jsonb,
    model text,
    total_tokens integer,

    -- Last failure / wait reason (safe, user-facing text only)
    error_code text,
    error_message text,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint resume_analyses_done_has_result
        check (status <> 'done' or result is not null)
);

-- Same file + same domain + same rubric => never analysed twice (failed rows may be retried).
create unique index if not exists resume_analyses_dedupe_idx
    on public.resume_analyses (student_id, resume_sha256, domain_key, rubric_version)
    where status <> 'failed';

-- Worker: due jobs, and crashed workers (stale locks)
create index if not exists resume_analyses_due_idx
    on public.resume_analyses (run_after)
    where status = 'queued';

create index if not exists resume_analyses_stale_idx
    on public.resume_analyses (locked_at)
    where status = 'processing';

-- Dashboard: latest analysis per student
create index if not exists resume_analyses_student_idx
    on public.resume_analyses (student_id, created_at desc);

-- Locked down: results contain personal data. RLS on with NO policies means the browser/publishable
-- key cannot read or write this table; only the server (service-role key) can.
alter table public.resume_analyses enable row level security;

-- Private bucket for resume PDFs (5 MB, PDF only). No storage policies => server-only access.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;
