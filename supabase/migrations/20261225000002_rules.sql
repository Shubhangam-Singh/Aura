-- Helpers: the single definition of who is allowed to see and do what.

-- True when this session was started with an emailed code (or is the demo account).
-- A password session never counts, even if the project is misconfigured to hand one out.
create function private.email_proven() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->'amr' @> '[{"method":"otp"}]', false)
      or exists (select 1 from private.demo_accounts d where d.user_id = auth.uid())
$$;

create function private.uid() returns uuid
language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null or not private.email_proven() then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  return v;
end $$;

create function private.ok(extra jsonb default '{}') returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', true) || coalesce(extra, '{}')
$$;

create function private.err(code text, extra jsonb default '{}') returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'error', code) || coalesce(extra, '{}')
$$;

create function private.user_lock(p_key text) returns void
language sql set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(p_key, 0))
$$;

create function private.pair_lock(a uuid, b uuid) returns void
language sql set search_path = '' as $$
  select private.user_lock('pair:' || least(a, b)::text || ':' || greatest(a, b)::text)
$$;

create function private.age_years(p_dob date) returns int
language sql stable set search_path = '' as $$
  select extract(year from age(current_date, p_dob))::int
$$;

create function private.email_hash(p_email text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(
    regexp_replace(lower(trim(coalesce(p_email, ''))), '\+[^@]*@', '@'), 'sha256'), 'hex')
$$;

-- Signed up, checked and over 18, whatever the moderation state.
create function private.is_approved_account(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1
      from public.profiles p
      join public.profile_private pp on pp.user_id = p.id
      join public.profile_photos ph
        on ph.user_id = p.id and ph.position = 1 and ph.moderation_status = 'approved'
     where p.id = p_user
       and p.verification_status = 'approved'
       and private.age_years(pp.date_of_birth) >= 18
       and not exists (select 1 from private.age_blocks a where a.user_id = p.id)
  )
$$;

-- An account that others may see. Under review means hidden from everyone, quietly.
create function private.is_live_account(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select private.is_approved_account(p_user)
     and exists (select 1 from public.profiles where id = p_user and status = 'active')
$$;

create function private.is_demo(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.demo_accounts where user_id = p_user)
$$;

-- Suspended and banned people disappear from everyone, including existing chats.
create function private.is_removed(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_user and p.status in ('suspended', 'banned'))
$$;

create function private.blocked_between(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.blocks
     where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  )
$$;

create function private.unmatched_between(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.matches
     where user_a = least(a, b) and user_b = greatest(a, b) and ended_at is not null
  )
$$;

create function private.active_session(p_user uuid) returns public.room_sessions
language sql stable set search_path = '' as $$
  select s.*
    from public.room_sessions s
    join public.events e on e.id = s.event_id
   where s.user_id = p_user
     and s.left_at is null
     and s.expires_at > now()
     and e.status = 'live'
     and e.ends_at > now()
$$;

-- Everyone p_viewer can currently see in their room, with the photo mode that applies.
create function private.room_peers(p_viewer uuid)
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

create function private.primary_photo(p_user uuid) returns text
language sql stable set search_path = '' as $$
  select storage_path from public.profile_photos
   where user_id = p_user and position = 1 and moderation_status = 'approved'
$$;

create function private.primary_thumb(p_user uuid) returns text
language sql stable set search_path = '' as $$
  select coalesce(thumb_path, storage_path) from public.profile_photos
   where user_id = p_user and position = 1 and moderation_status = 'approved'
$$;

-- Have these two really come across each other? A guessed or stored id is not enough to report.
create function private.have_met(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.room_peers(a) r where r.user_id = b)
      or exists (select 1 from public.compliments c
                  where (c.sender_id = a and c.receiver_id = b) or (c.sender_id = b and c.receiver_id = a))
      or exists (select 1 from public.matches m
                  where m.user_a = least(a, b) and m.user_b = greatest(a, b)
                    and (m.ended_at is null or m.ended_at > now() - interval '30 days'))
      -- Both were in the same room at the same time, and the other was open to being seen.
      or exists (select 1 from public.room_sessions x
                   join public.room_sessions y on y.event_id = x.event_id
                  where x.user_id = a and y.user_id = b and y.visibility = 'open'
                    and x.joined_at < least(coalesce(y.left_at, y.expires_at), y.expires_at)
                    and y.joined_at < least(coalesce(x.left_at, x.expires_at), x.expires_at))
      or exists (select 1 from public.blocks k where k.blocker_id = a and k.blocked_id = b and k.met)
$$;

-- Used by the RLS policy on messages and by realtime authorization.
create function private.is_open_match(p_match uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.matches m
     where m.id = p_match
       and p_user in (m.user_a, m.user_b)
       and m.ended_at is null
       and not private.blocked_between(m.user_a, m.user_b)
       and not private.is_removed(m.user_a)
       and not private.is_removed(m.user_b)
  )
$$;

-- Signals carry no data: the app refetches through the filtered functions.
create function private.signal(p_topic text) returns void
language plpgsql set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'changed', p_topic, true);
exception when others then
  raise warning 'realtime signal failed';
end $$;

create function private.notify(p_user uuid) returns void
language sql set search_path = '' as $$
  insert into private.notification_outbox (user_id)
  select p_user where exists (select 1 from public.push_tokens t where t.user_id = p_user)
$$;

-- Removes invisible characters and turns Devanagari and Tamil digits into 0-9 before any check.
create function private.plain_text(p_text text) returns text
language sql immutable set search_path = '' as $$
  select translate(
    regexp_replace(lower(coalesce(p_text, '')), '[\u00AD\u200B-\u200F\u2060\uFEFF]', '', 'g'),
    '०१२३४५६७८९௦௧௨௩௪௫௬௭௮௯', '01234567890123456789')
$$;

-- Text filter. 'block' is refused visibly, 'flag' is delivered and queued for review.
create function private.check_text(p_text text) returns text
language sql stable set search_path = '' as $$
  with n as (
    select translate(private.plain_text(p_text), '013457@$!', 'oieastasi') as folded,
           private.plain_text(p_text) as plain
  ),
  hits as (
    select t.severity
      from private.filter_terms t, n
     where case
       when t.term ~ '^[a-z ]+$' then
         n.folded ~ ('\m' || replace(t.term, ' ', '\s+') || '\M')
         or n.plain ~ ('\m' || replace(t.term, ' ', '\s+') || '\M')
       else position(t.term in n.plain) > 0
     end
  )
  select case
    when exists (select 1 from hits where severity = 'block') then 'block'
    when exists (select 1 from hits where severity = 'flag') then 'flag'
    else 'ok'
  end
$$;

create function private.has_phone_number(p_text text) returns boolean
language sql immutable set search_path = '' as $$
  select private.plain_text(p_text) ~ '([0-9][ \-\.\(\)/_]{0,2}){9,}[0-9]'
$$;

grant select (id, match_id, sender_id, client_id, body, created_at) on public.messages to authenticated;
create policy members_of_open_match on public.messages for select to authenticated
  using ((select private.email_proven())
         and private.is_open_match(match_id, (select auth.uid()))
         and (not held or sender_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- New accounts
-- ---------------------------------------------------------------------------
create function private.on_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_flag text;
begin
  select flag into v_flag from private.email_flags where email_hash = private.email_hash(new.email);
  insert into public.profiles (id, status)
  -- 'under_review' is applied when sign-up finishes (complete_onboarding), so nothing looks different before.
  values (new.id, case when v_flag in ('suspended', 'banned') then v_flag else 'onboarding' end);
  insert into public.profile_private (user_id) values (new.id);
  if v_flag = 'underage' then
    insert into private.age_blocks (user_id) values (new.id);
  end if;
  return new;
end $$;
create trigger aura_on_user_created after insert on auth.users
  for each row execute function private.on_user_created();

-- Any way a profile is removed, its files are queued for deletion.
create function private.on_profile_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.storage_deletions (bucket, path)
  select 'photos', f from public.profile_photos ph, unnest(array[ph.storage_path, ph.thumb_path]) f
   where ph.user_id = old.id and f is not null
  union all
  select 'selfies', selfie_path from public.verification_requests
   where user_id = old.id and selfie_path is not null
  union all
  -- Uploads that were never registered go too, without waiting for the hourly cleanup.
  select 'uploads', o.name from storage.objects o
   where o.bucket_id = 'uploads' and o.name like old.id::text || '/%';

  insert into private.email_flags (email_hash, flag)
  select private.email_hash(u.email), old.status
    from auth.users u
   where u.id = old.id and old.status in ('under_review', 'suspended', 'banned')
  on conflict (email_hash) do update set flag = excluded.flag;
  return old;
end $$;
create trigger aura_on_profile_deleted before delete on public.profiles
  for each row execute function private.on_profile_deleted();

-- ---------------------------------------------------------------------------
-- Passwords and addresses. Only an emailed code proves who someone is.
-- ---------------------------------------------------------------------------
-- `.invalid` can never receive mail, so those addresses cannot belong to a real person.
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

-- An account keeps its address, so a flag cannot be shed by moving to another one.
create function private.keep_email() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.email is distinct from old.email and session_user = 'supabase_auth_admin' then
    raise exception 'the email address of an account cannot be changed';
  end if;
  return new;
end $$;
create trigger aura_keep_email before update of email on auth.users
  for each row execute function private.keep_email();
