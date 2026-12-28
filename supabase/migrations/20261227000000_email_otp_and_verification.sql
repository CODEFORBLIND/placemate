-- Email OTP verification, password reset via OTP, and email verification state.
-- Idempotent migration safe for remote Supabase projects.

-- 1. Track email verification on public.users
alter table public.users
    add column if not exists email_verified_at timestamptz;

-- Mark pre-existing / seeded users as already verified so existing demo accounts continue working
update public.users
set email_verified_at = coalesce(email_verified_at, created_at, now())
where email_verified_at is null;

-- 2. OTP purpose enum
do $$
begin
    if not exists (
        select 1 from pg_type t
        join pg_namespace n on n.oid = t.typnamespace
        where t.typname = 'otp_purpose' and n.nspname = 'public'
    ) then
        create type public.otp_purpose as enum ('VERIFY_EMAIL', 'RESET_PASSWORD');
    end if;
end $$;

-- 3. Dedicated table for time-limited, single-use, hashed OTPs
create table if not exists public.email_otps (
    id bigint generated always as identity primary key,

    user_id bigint not null
        references public.users(id)
        on delete cascade,

    email text not null,
    purpose public.otp_purpose not null,
    code_hash text not null,

    attempts integer not null default 0,
    max_attempts integer not null default 5,

    expires_at timestamptz not null,
    consumed_at timestamptz,
    created_at timestamptz not null default now(),

    constraint email_otps_attempts_check check (attempts >= 0),
    constraint email_otps_max_attempts_check check (max_attempts > 0)
);

create index if not exists idx_email_otps_email_purpose_created
    on public.email_otps (email, purpose, created_at desc);

create index if not exists idx_email_otps_user_id
    on public.email_otps (user_id);

-- 4. Lock down with RLS (server-only via service-role key)
alter table public.email_otps enable row level security;

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';
