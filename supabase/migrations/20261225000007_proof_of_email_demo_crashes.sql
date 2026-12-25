-- 1. Only an emailed code proves an address.
-- 2. A sealed-off demo for store review.
-- 3. Crash reports with no personal data.

-- ---------------------------------------------------------------------------
-- Proof of email
-- ---------------------------------------------------------------------------
-- Accounts that may sign in with a password: only the store review demo.
create table private.demo_accounts (user_id uuid primary key references auth.users (id) on delete cascade);
alter table private.demo_accounts enable row level security;

-- `.invalid` can never receive mail, so these addresses cannot belong to a real person.
create function private.strip_password() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if lower(coalesce(new.email, '')) not like '%@review.invalid' then
    new.encrypted_password := '';
  end if;
  return new;
end $$;
create trigger aura_no_passwords before insert or update of encrypted_password, email on auth.users
  for each row execute function private.strip_password();

-- True when this session was started with an emailed code (or is the demo account).
create function private.email_proven() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->'amr' @> '[{"method":"otp"}]', false)
      or exists (select 1 from private.demo_accounts d where d.user_id = auth.uid())
$$;

create or replace function private.uid() returns uuid
language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null or not private.email_proven() then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  return v;
end $$;

drop policy members_of_open_match on public.messages;
create policy members_of_open_match on public.messages for select to authenticated
  using ((select private.email_proven()) and private.is_open_match(match_id, (select auth.uid())));

create or replace function private.can_listen(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when not private.email_proven() then false
    when p_topic = 'user:' || auth.uid()::text then true
    when p_topic ~ '^match:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.is_open_match(substr(p_topic, 7)::uuid, auth.uid())
    else false
  end
$$;

revoke execute on function private.strip_password() from public, anon, authenticated;
revoke execute on function private.email_proven() from public, anon;
grant execute on function private.email_proven() to authenticated;

-- ---------------------------------------------------------------------------
-- Store review demo: demo accounts and demo events never meet real ones.
-- ---------------------------------------------------------------------------
alter table public.events add column is_demo boolean not null default false;

create function private.is_demo(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.demo_accounts where user_id = p_user)
$$;
revoke execute on function private.is_demo(uuid) from public, anon, authenticated;

create or replace function private.room_peers(p_viewer uuid)
returns table (user_id uuid, photo_visible boolean, session_order text)
language sql stable set search_path = '' as $$
  with me as (
    select s.id as session_id, s.event_id, pp.gender, pp.show_me, private.is_demo(p_viewer) as demo
      from private.active_session(p_viewer) s
      join public.profile_private pp on pp.user_id = s.user_id
     where s.id is not null and private.is_live_account(p_viewer)
  )
  select o.user_id,
         (o.photo_mode = 'photo' or c.sender_id is not null),
         md5(me.session_id::text || o.user_id::text)
    from me
    join public.room_sessions o
      on o.event_id = me.event_id
     and o.user_id <> p_viewer
     and o.left_at is null
     and o.expires_at > now()
    join public.profile_private op on op.user_id = o.user_id
    left join public.compliments c
      on c.sender_id = o.user_id
     and c.receiver_id = p_viewer
     and c.event_id = me.event_id
     and c.status in ('pending', 'matched')
     and c.expires_at > now()
   where (o.visibility = 'open' or c.sender_id is not null)
     and op.gender = any (me.show_me)
     and me.gender = any (op.show_me)
     and private.is_demo(o.user_id) = me.demo
     and private.is_live_account(o.user_id)
     and not private.blocked_between(p_viewer, o.user_id)
     and not private.unmatched_between(p_viewer, o.user_id)
$$;

create or replace function public.join_event(p_ticket uuid, p_visibility text, p_photo_mode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  t private.join_tickets;
  e public.events;
  v_email text;
  v_domain text;
  v_pilot text;
  v_expires timestamptz;
begin
  if p_visibility is null or p_visibility not in ('open', 'quiet')
     or p_photo_mode is null or p_photo_mode not in ('photo', 'aura') then
    return private.err('invalid');
  end if;
  perform private.user_lock('session:' || v_uid::text);
  select * into t from private.join_tickets
   where id = p_ticket and user_id = v_uid and expires_at > now();
  if t.id is null then return private.err('scan_again'); end if;

  if exists (select 1 from private.age_blocks where user_id = v_uid) then
    return private.err('underage');
  end if;
  if (select status from public.profiles where id = v_uid) = 'onboarding' then
    return private.err('finish_signup');
  end if;
  if (select status from public.profiles where id = v_uid) <> 'active' then
    return private.err('account_paused');
  end if;
  if not private.is_live_account(v_uid) then return private.err('not_approved'); end if;

  -- Row lock serialises joins to this event, so capacity cannot be overshot.
  select * into e from public.events where id = t.event_id for update;
  if e.status <> 'live' or e.ends_at <= now() then return private.err('event_over'); end if;
  if e.is_demo <> private.is_demo(v_uid) then return private.err('unavailable'); end if;

  if not e.is_demo then
    select email into v_email from auth.users where id = v_uid;
    v_domain := lower(split_part(coalesce(v_email, ''), '@', 2));
    select value into v_pilot from private.app_settings where key = 'pilot_email_domain';
    if (v_pilot is not null and v_domain <> lower(v_pilot))
       or (e.allowed_email_domain is not null and v_domain <> lower(e.allowed_email_domain)) then
      return private.err('wrong_email_domain');
    end if;
  end if;

  if (select count(*) from public.room_sessions s
       where s.event_id = e.id and s.user_id <> v_uid and s.left_at is null and s.expires_at > now())
     >= e.capacity then
    return private.err('room_full');
  end if;

  update public.room_sessions set left_at = least(now(), expires_at)
   where user_id = v_uid and left_at is null;
  v_expires := least(e.ends_at, now() + make_interval(mins => e.max_session_minutes));
  insert into public.room_sessions (event_id, user_id, expires_at, visibility, photo_mode)
  values (e.id, v_uid, v_expires, p_visibility, p_photo_mode);
  delete from private.join_tickets where id = t.id;
  return private.ok(jsonb_build_object('event_id', e.id, 'expires_at', v_expires));
end $$;

-- ---------------------------------------------------------------------------
-- Crash reports: an error class and where in the code. No user, no message, no data.
-- ---------------------------------------------------------------------------
create table private.crash_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  platform text not null,
  version text not null,
  name text not null,
  place text not null
);
alter table private.crash_reports enable row level security;

create function public.report_crash(p_platform text, p_version text, p_name text, p_place text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  if (select count(*) from private.rate_events
       where user_id = v_uid and kind = 'crash' and created_at > now() - interval '1 hour') >= 5 then
    return private.ok();
  end if;
  insert into private.rate_events (user_id, kind) values (v_uid, 'crash');
  delete from private.crash_reports where created_at < now() - interval '30 days';
  insert into private.crash_reports (platform, version, name, place)
  values (
    case when p_platform in ('android', 'ios', 'web') then p_platform else 'other' end,
    left(regexp_replace(coalesce(p_version, ''), '[^0-9A-Za-z.\-]', '', 'g'), 20),
    left(regexp_replace(coalesce(p_name, ''), '[^A-Za-z]', '', 'g'), 40),
    -- Component and function names only: anything with spaces, @ or digits runs is dropped.
    left(regexp_replace(coalesce(p_place, ''), '[^A-Za-z_<>\n]', '', 'g'), 400));
  return private.ok();
end $$;

create function public.admin_crashes()
returns table (created_at timestamptz, platform text, version text, name text, place text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query select c.created_at, c.platform, c.version, c.name, c.place
    from private.crash_reports c order by c.id desc limit 100;
end $$;

revoke execute on function public.report_crash(text, text, text, text), public.admin_crashes() from public, anon;
grant execute on function public.report_crash(text, text, text, text), public.admin_crashes() to authenticated;
