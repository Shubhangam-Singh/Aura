-- Storage, realtime, scheduled jobs, reference data and function grants.

-- ---------------------------------------------------------------------------
-- Storage. All buckets private. The app can only drop a file into its own
-- folder in `uploads`; edge functions clean it and move it. Reads happen only
-- through short-lived signed URLs from the media-urls function.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('uploads', 'uploads', false, 5242880, array['image/jpeg']),
  ('photos',  'photos',  false, 5242880, array['image/jpeg']),
  ('selfies', 'selfies', false, 5242880, array['image/jpeg']);

create policy aura_upload_own_folder on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Which of these files may the caller see right now?
create function public.authorize_media(p_paths text[])
returns table (path text, bucket text)
language sql stable security definer set search_path = '' as $$
  with me as (
    select private.uid() as id,
           private.is_admin(private.uid()) and private.mfa_done() as admin,
           private.is_removed(private.uid()) as removed
  ), wanted as (
    select distinct w as path from unnest(p_paths[1:600]) w
  ), peers as (
    select r.user_id, r.photo_visible from me, lateral private.room_peers(me.id) r
  )
  select wanted.path, 'photos'
    from wanted
    join public.profile_photos ph on wanted.path in (ph.storage_path, ph.thumb_path)
    cross join me
   where ph.user_id = me.id
      or me.admin
      or (ph.moderation_status = 'approved'
          and not me.removed
          and not private.is_removed(ph.user_id)
          and not private.blocked_between(me.id, ph.user_id)
          and (
            exists (select 1 from public.matches m
                     where m.user_a = least(me.id, ph.user_id) and m.user_b = greatest(me.id, ph.user_id)
                       and m.ended_at is null)
            or (ph.position = 1 and (
                 exists (select 1 from public.compliments c
                          where c.sender_id = ph.user_id and c.receiver_id = me.id
                            and c.status = 'pending' and c.expires_at > now()
                            and private.is_live_account(ph.user_id)
                            and not private.unmatched_between(me.id, ph.user_id))
                 or exists (select 1 from peers p where p.user_id = ph.user_id and p.photo_visible)
            ))
          ))
  union all
  -- Photos kept as report evidence, after their owner removed them.
  select wanted.path, 'photos'
    from wanted cross join me
   where me.admin
     and not exists (select 1 from public.profile_photos ph where wanted.path in (ph.storage_path, ph.thumb_path))
     and exists (select 1 from private.report_evidence e where e.snapshot->'profile'->'photo_paths' ? wanted.path)
  union all
  select v.selfie_path, 'selfies'
    from wanted
    join public.verification_requests v on v.selfie_path = wanted.path
    cross join me
   where me.admin
$$;

-- ---------------------------------------------------------------------------
-- Realtime: private channels only. The app may listen, never send.
-- ---------------------------------------------------------------------------
create function private.can_listen(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when not private.email_proven() then false
    when p_topic = 'user:' || auth.uid()::text then true
    when p_topic ~ '^match:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.is_open_match(substr(p_topic, 7)::uuid, auth.uid())
    else false
  end
$$;

create policy aura_listen on realtime.messages for select to authenticated
  using (private.can_listen((select realtime.topic())));

-- ---------------------------------------------------------------------------
-- Totals for an event. Computed before its room history is deleted.
-- ---------------------------------------------------------------------------
create function private.compute_event_metrics(p_event uuid) returns jsonb
language sql stable set search_path = '' as $$
  with e as (select * from public.events where id = p_event),
  s as (select * from public.room_sessions where event_id = p_event),
  people as (
    select distinct on (user_id) user_id, joined_at, visibility, photo_mode from s order by user_id, joined_at
  ),
  stay as (
    select user_id, sum(extract(epoch from (least(coalesce(left_at, now()), expires_at, now()) - joined_at))) as secs,
           bool_or(left_at is not null and left_at < expires_at) as left_early
      from s group by user_id
  ),
  per as (
    select p.user_id, pp.gender, p.visibility, p.photo_mode,
           (st.secs < 600 and st.left_early) as quick_leave,
           exists (select 1 from public.compliments c where c.event_id = p_event and c.receiver_id = p.user_id) as got_one
      from people p
      join stay st on st.user_id = p.user_id
      left join public.profile_private pp on pp.user_id = p.user_id
  ),
  peak as (
    select coalesce(max(n), 0) as n from (
      select (select count(distinct o.user_id) from s o
               where o.joined_at <= a.joined_at and least(coalesce(o.left_at, o.expires_at), o.expires_at) > a.joined_at) as n
        from s a) x
  ),
  g as (
    select gender, count(*) as n,
           round(avg(quick_leave::int), 3) as quick_leave_share,
           round(avg((visibility = 'quiet')::int), 3) as quiet_share
      from per where gender is not null group by gender
  )
  select jsonb_build_object(
    'joined', (select count(*) from per),
    'peak_in_room', (select n from peak),
    'registered_and_approved_before_start', (
      select count(distinct v.user_id) from public.verification_requests v
        join auth.users u on u.id = v.user_id, e
       where v.status = 'approved' and v.reviewed_at < e.starts_at
         and (e.allowed_email_domain is null or lower(split_part(u.email, '@', 2)) = e.allowed_email_domain)),
    'open_share', (select round(avg((visibility = 'open')::int), 3) from per),
    'quiet_share', (select round(avg((visibility = 'quiet')::int), 3) from per),
    'aura_only_share', (select round(avg((photo_mode = 'aura')::int), 3) from per),
    'received_a_compliment_share', (select round(avg(got_one::int), 3) from per),
    'compliments_accepted', (select count(*) from public.matches where event_id = p_event),
    'left_within_10_min_share', (select round(avg(quick_leave::int), 3) from per),
    'reports_per_100', (select round(100.0 * count(*) / nullif((select count(*) from per), 0), 1)
                          from public.reports r, e
                         where r.created_at between e.starts_at and e.ends_at + interval '24 hours'
                           and r.reported_id in (select user_id from per)),
    'blocks_per_100', (select round(100.0 * count(*) / nullif((select count(*) from per), 0), 1)
                          from public.blocks b, e
                         where b.created_at between e.starts_at and e.ends_at + interval '24 hours'
                           and b.blocker_id in (select user_id from per)
                           and b.blocked_id in (select user_id from per)),
    -- Only if every group present has at least 10 people, so nobody can be singled out.
    'by_gender', case when (select count(*) from g) >= 2 and (select min(n) from g) >= 10
                      then (select jsonb_object_agg(gender, to_jsonb(g) - 'gender') from g) end
  )
$$;

create function public.admin_event_metrics(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select data from private.event_metrics where event_id = p_event_id),
                  private.compute_event_metrics(p_event_id));
end $$;

-- ---------------------------------------------------------------------------
-- Scheduled cleanup. Access checks never depend on this having run.
-- ---------------------------------------------------------------------------
create function private.run_maintenance() returns void
language plpgsql set search_path = '' as $$
declare e record;
begin
  update public.room_sessions set left_at = expires_at where left_at is null and expires_at <= now();
  update public.events set status = 'ended' where status = 'live' and ends_at <= now();

  -- A day after an event, keep totals and forget who was there.
  for e in select id from public.events where purged_at is null and ends_at < now() - interval '24 hours' loop
    insert into private.event_metrics (event_id, data)
    values (e.id, private.compute_event_metrics(e.id)) on conflict (event_id) do nothing;
    delete from public.room_sessions where event_id = e.id;
    delete from public.compliments where event_id = e.id and status <> 'matched';
    update public.compliments set event_id = null where event_id = e.id;
    update public.matches set event_id = null where event_id = e.id;
    delete from private.join_tickets where event_id = e.id;
    delete from private.room_watch where event_id = e.id;
    update public.events set purged_at = now(), status = 'ended' where id = e.id;
  end loop;

  delete from public.messages msg using public.matches m
   where msg.match_id = m.id and m.ended_at < now() - interval '30 days';

  insert into private.storage_deletions (bucket, path)
  select 'selfies', selfie_path from public.verification_requests
   where delete_after <= now() and selfie_path is not null;
  update public.verification_requests set selfie_path = null
   where delete_after <= now() and selfie_path is not null;

  -- Uploads that were never registered.
  insert into private.storage_deletions (bucket, path)
  select 'uploads', o.name from storage.objects o
   where o.bucket_id = 'uploads' and o.created_at < now() - interval '1 hour'
     and not exists (select 1 from private.storage_deletions d where d.bucket = 'uploads' and d.path = o.name);

  delete from private.report_evidence where delete_after <= now();
  delete from private.rate_events where created_at < now() - interval '1 day';
  delete from private.join_tickets where expires_at < now();
  delete from private.notification_outbox where created_at < now() - interval '1 day';

  insert into private.notification_outbox (user_id)
  select w.user_id from private.room_watch w
   where private.live_count(w.event_id) >= 8
     and exists (select 1 from public.push_tokens t where t.user_id = w.user_id);
  delete from private.room_watch w where private.live_count(w.event_id) >= 8;
end $$;

select cron.schedule('aura-maintenance', '* * * * *', 'select private.run_maintenance()');

-- Work queues for the maintenance edge function (service key only).
create function public.service_storage_deletions() returns table (id bigint, bucket text, path text)
language sql stable security definer set search_path = '' as $$
  -- Files that are evidence in a report stay until the evidence expires.
  select d.id, d.bucket, d.path from private.storage_deletions d
   where not (d.bucket = 'photos' and exists (
           select 1 from private.report_evidence e where e.snapshot->'profile'->'photo_paths' ? d.path))
   order by d.id limit 200
$$;

create function public.service_storage_deleted(p_ids bigint[]) returns void
language sql security definer set search_path = '' as $$
  delete from private.storage_deletions where id = any (p_ids)
$$;

create function public.service_take_notifications() returns table (token text, platform text)
language sql security definer set search_path = '' as $$
  with due as (
    update private.notification_outbox set sent_at = now()
     where id in (select id from private.notification_outbox where sent_at is null order by id limit 200)
    returning user_id
  )
  select t.token, t.platform from public.push_tokens t where t.user_id in (select user_id from due)
$$;

-- Logins whose data is already gone (a deletion that stopped half way).
create function public.service_orphan_logins() returns table (id uuid)
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u
   where not exists (select 1 from public.profiles p where p.id = u.id) limit 50
$$;

-- ---------------------------------------------------------------------------
-- Function grants: nothing by default, then an explicit list.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated, service_role;
revoke execute on all functions in schema private from public, anon, authenticated, service_role;

grant usage on schema private to authenticated;
grant execute on function private.is_open_match(uuid, uuid) to authenticated;
grant execute on function private.can_listen(text) to authenticated;
grant execute on function private.email_proven() to authenticated;

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.proname as name
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    if f.name like 'service\_%' then
      execute format('grant execute on function %s to service_role', f.sig);
    else
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
insert into public.compliment_templates (category, text) values
  ('Outfit', 'That outfit is a whole mood.'),
  ('Outfit', 'Best jacket in the room.'),
  ('Outfit', 'Your shoes win tonight.'),
  ('Energy', 'You have the best energy here.'),
  ('Energy', 'You look like you''re having the most fun.'),
  ('Dance', 'You own that dance floor.'),
  ('Dance', 'Teach me that move?'),
  ('Taste', 'Great taste in tags. We''d get along.'),
  ('Taste', 'You had me at your vibe tags.'),
  ('Hello', 'You seem fun. Want to say hi?'),
  ('Hello', 'Chai after this set?');

-- Starter list only. Native speakers must review and extend it (docs/RUNBOOK.md).
insert into private.filter_terms (term, severity) values
  ('kill you', 'block'), ('rape', 'block'), ('kill yourself', 'block'), ('acid attack', 'block'),
  ('send nudes', 'block'), ('nude pic', 'block'), ('nudes', 'flag'), ('sex chat', 'block'), ('sexy', 'flag'),
  ('slut', 'block'), ('whore', 'block'), ('faggot', 'block'), ('retard', 'block'), ('nigger', 'block'),
  ('chinki', 'block'), ('randi', 'block'), ('madarchod', 'block'), ('bhenchod', 'block'), ('behenchod', 'block'),
  ('chutiya', 'flag'), ('harami', 'flag'), ('maar dunga', 'block'), ('jaan se maar', 'block'),
  ('thevidiya', 'block'), ('thevdiya', 'block'), ('otha', 'flag'), ('kollaren', 'flag'), ('konnuduven', 'block'),
  ('रंडी', 'block'), ('मादरचोद', 'block'), ('जान से मार', 'block'),
  ('தேவிடியா', 'block'), ('கொன்னுடுவேன்', 'block');
