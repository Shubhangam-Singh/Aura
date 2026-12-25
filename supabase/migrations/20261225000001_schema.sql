-- Schema. Every table has RLS enabled and nothing is granted unless listed here.
-- Tables with no client access at all live in `private`, which the API does not expose.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron;

-- Lock down defaults before creating anything.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;

create schema private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text check (first_name is null or char_length(first_name) between 1 and 30),
  bio text not null default '' check (char_length(bio) <= 120),
  vibe_tags text[] not null default '{}' check (
    cardinality(vibe_tags) in (0, 3)
    and vibe_tags <@ array['music','dance','foodie','chai','gamer','bookish',
                           'sporty','artsy','techie','film','comedy','outdoors']
  ),
  intent text check (intent in ('dating', 'friends', 'open')),
  status text not null default 'onboarding'
    check (status in ('onboarding', 'active', 'under_review', 'suspended', 'banned')),
  verification_status text not null default 'none'
    check (verification_status in ('none', 'pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.profile_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  date_of_birth date,
  gender text check (gender in ('woman', 'man', 'nonbinary')),
  show_me text[] not null default '{}' check (show_me <@ array['woman', 'man', 'nonbinary']),
  preferences_changed_at timestamptz,
  terms_version text,
  terms_accepted_at timestamptz
);

-- Birth date is write-once, even for code running with more privileges than the app.
create function private.birth_date_write_once() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.date_of_birth is not null and new.date_of_birth is distinct from old.date_of_birth
     and current_setting('aura.support_edit', true) is distinct from 'on' then
    raise exception 'date of birth cannot be changed';
  end if;
  return new;
end $$;
create trigger birth_date_write_once before update on public.profile_private
  for each row execute function private.birth_date_write_once();

create table public.profile_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null unique,
  -- A small copy made by the server for the room grid.
  thumb_path text unique,
  position int not null check (position between 1 and 3),
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  unique (user_id, position) deferrable initially deferred
);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  pose_code text not null,
  selfie_path text,
  status text not null default 'awaiting_upload'
    check (status in ('awaiting_upload', 'pending', 'approved', 'rejected', 'cancelled')),
  reject_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  delete_after timestamptz,
  created_at timestamptz not null default now()
);
create index on public.verification_requests (user_id, created_at desc);
create index on public.verification_requests (created_at) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Events and rooms
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  short_code text not null unique,
  name text not null check (char_length(name) between 1 and 80),
  venue_label text not null check (char_length(venue_label) between 1 and 80),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft', 'live', 'ended')),
  capacity int not null default 500 check (capacity between 1 and 5000),
  join_mode text not null default 'rotating' check (join_mode in ('rotating', 'poster')),
  allowed_email_domain text,
  max_session_minutes int not null default 360 check (max_session_minutes between 15 and 1440),
  purged_at timestamptz,
  -- Store review demo: demo accounts and demo events never meet real ones.
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table private.event_secrets (
  event_id uuid primary key references public.events (id) on delete cascade,
  hmac_secret bytea not null default extensions.gen_random_bytes(32),
  poster_token_hash text
);

create table private.event_hosts (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (event_id, user_id)
);

create table public.room_sessions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  expires_at timestamptz not null,
  left_at timestamptz,
  visibility text not null check (visibility in ('open', 'quiet')),
  photo_mode text not null check (photo_mode in ('photo', 'aura'))
);
-- One open session per user. Expiry is checked against expires_at everywhere.
create unique index room_sessions_one_open on public.room_sessions (user_id) where left_at is null;
create index on public.room_sessions (event_id) where left_at is null;

create table private.join_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  expires_at timestamptz not null
);

create table private.room_watch (
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  primary key (user_id, event_id)
);

-- ---------------------------------------------------------------------------
-- Compliments, matches, chat
-- ---------------------------------------------------------------------------
create table public.compliment_templates (
  id int generated always as identity primary key,
  category text not null,
  text text not null unique,
  active boolean not null default true
);

create table public.compliments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events (id) on delete set null,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  receiver_name text not null,
  template_id int not null references public.compliment_templates (id),
  template_text text not null,
  status text not null default 'pending'
    check (status in ('pending', 'matched', 'passed', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  expires_at timestamptz not null,
  check (sender_id <> receiver_id),
  unique (sender_id, receiver_id, event_id)
);
create index on public.compliments (receiver_id) where status = 'pending';
create index on public.compliments (sender_id, created_at desc);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  compliment_id uuid references public.compliments (id) on delete set null,
  compliment_text text not null,
  compliment_from uuid not null,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  ended_by uuid,
  check (user_a < user_b),
  unique (user_a, user_b)
);
create index on public.matches (user_b);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null,
  body text not null check (char_length(body) between 1 and 500),
  flagged boolean not null default false,
  -- Written while the sender was under review: visible only to the sender.
  held boolean not null default false,
  created_at timestamptz not null default now(),
  unique (sender_id, client_id)
);
create index on public.messages (match_id, created_at);

create table public.match_reads (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Safety
-- ---------------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Whether the two had really come across each other when the block was made.
  met boolean not null default false,
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index on public.blocks (blocked_id);

-- No foreign keys to profiles: reports outlive deleted accounts.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null,
  reported_id uuid not null,
  context_type text not null check (context_type in ('profile', 'compliment', 'chat')),
  context_id uuid,
  reason text not null check (reason in ('under_18', 'harassment', 'threats', 'sexual_content',
    'intimate_images', 'fake_profile', 'spam_scam', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'received' check (status in ('received', 'reviewed')),
  priority text not null default 'normal' check (priority in ('urgent', 'normal')),
  -- False when this reporter may not hide anyone by themselves (see report_user).
  counts boolean not null default true,
  -- Set only when a moderator decides the report had no basis.
  unfounded boolean not null default false,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  check (reporter_id <> reported_id)
);
create index on public.reports (reported_id) where status = 'received';

create table private.report_evidence (
  report_id uuid primary key references public.reports (id) on delete cascade,
  snapshot jsonb not null,
  delete_after timestamptz not null
);

create table private.moderation_actions (
  id bigint generated always as identity primary key,
  admin_id uuid not null,
  target_id uuid,
  action text not null,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now()
);
create function private.append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'moderation log is append-only';
end $$;
create trigger moderation_append_only before update or delete on private.moderation_actions
  for each row execute function private.append_only();
create trigger moderation_no_truncate before truncate on private.moderation_actions
  for each statement execute function private.append_only();

create table public.push_tokens (
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text primary key check (char_length(token) <= 300),
  platform text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Internal
-- ---------------------------------------------------------------------------
create table private.admins (user_id uuid primary key references auth.users (id) on delete cascade);
-- Accounts that may sign in with a password: only the store review demo.
create table private.demo_accounts (user_id uuid primary key references auth.users (id) on delete cascade);
-- Crash reports: an error class and where in the code. No user, no message, no data.
create table private.crash_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  platform text not null,
  version text not null,
  name text not null,
  place text not null
);
create table private.app_settings (key text primary key, value text not null);
create table private.age_blocks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
-- Hash of the email only, so a deleted and re-created account keeps its flag.
create table private.email_flags (
  email_hash text primary key,
  flag text not null check (flag in ('underage', 'under_review', 'suspended', 'banned'))
);
create table private.rate_events (
  user_id uuid not null,
  kind text not null,
  created_at timestamptz not null default now()
);
create index on private.rate_events (user_id, kind, created_at);
create table private.filter_terms (
  term text primary key,
  severity text not null check (severity in ('block', 'flag'))
);
create table private.storage_deletions (
  id bigint generated always as identity primary key,
  bucket text not null,
  path text not null,
  created_at timestamptz not null default now()
);
create table private.notification_outbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
-- Per-event totals only. Never a per-person trail.
create table private.event_metrics (
  event_id uuid primary key references public.events (id) on delete cascade,
  data jsonb not null,
  computed_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RLS: enabled everywhere, no policy means no access.
-- ---------------------------------------------------------------------------
do $$
declare t record;
begin
  for t in select schemaname, tablename from pg_tables where schemaname in ('public', 'private') loop
    execute format('alter table %I.%I enable row level security', t.schemaname, t.tablename);
    execute format('revoke all on %I.%I from public, anon, authenticated', t.schemaname, t.tablename);
  end loop;
end $$;

-- Column grants: status is deliberately not readable (see get_me).
grant select (id, first_name, bio, vibe_tags, intent, verification_status) on public.profiles to authenticated;
create policy own_row on public.profiles for select to authenticated using (id = (select auth.uid()));

grant select (user_id, date_of_birth, gender, show_me, terms_version, terms_accepted_at)
  on public.profile_private to authenticated;
create policy own_row on public.profile_private for select to authenticated using (user_id = (select auth.uid()));

grant select on public.profile_photos to authenticated;
create policy own_row on public.profile_photos for select to authenticated using (user_id = (select auth.uid()));

grant select (id, user_id, status, reject_reason, created_at) on public.verification_requests to authenticated;
create policy own_row on public.verification_requests for select to authenticated using (user_id = (select auth.uid()));

grant select on public.room_sessions to authenticated;
create policy own_row on public.room_sessions for select to authenticated using (user_id = (select auth.uid()));

grant select on public.compliment_templates to authenticated;
create policy active_rows on public.compliment_templates for select to authenticated using (active);

grant select on public.match_reads to authenticated;
create policy own_row on public.match_reads for select to authenticated using (user_id = (select auth.uid()));

grant select on public.blocks to authenticated;
create policy own_row on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));

grant select (id, reporter_id, reason, status, created_at) on public.reports to authenticated;
create policy own_row on public.reports for select to authenticated using (reporter_id = (select auth.uid()));

grant select on public.push_tokens to authenticated;
create policy own_row on public.push_tokens for select to authenticated using (user_id = (select auth.uid()));

-- messages get their policy in the next migration (it needs a helper function).
