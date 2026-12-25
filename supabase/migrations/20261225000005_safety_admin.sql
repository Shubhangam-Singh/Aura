-- Block, report, data export and deletion, host screen and admin panel.

create function public.block_user(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  if p_user_id is null or p_user_id = v_uid then return private.err('invalid'); end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then return private.ok(); end if;
  perform private.pair_lock(v_uid, p_user_id);
  insert into public.blocks (blocker_id, blocked_id, met)
  values (v_uid, p_user_id, private.have_met(v_uid, p_user_id))
  on conflict (blocker_id, blocked_id) do nothing;
  update public.matches set ended_at = now(), ended_by = v_uid
   where user_a = least(v_uid, p_user_id) and user_b = greatest(v_uid, p_user_id) and ended_at is null;
  update public.compliments set status = 'cancelled', responded_at = now()
   where ((sender_id = v_uid and receiver_id = p_user_id) or (sender_id = p_user_id and receiver_id = v_uid))
     and status = 'pending';
  return private.ok();
end $$;

create function public.unblock_user(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  delete from public.blocks where blocker_id = v_uid and blocked_id = p_user_id;
  return private.ok();
end $$;

create function public.get_blocked()
returns table (user_id uuid, first_name text)
language sql stable security definer set search_path = '' as $$
  -- No name for an id the person never actually came across.
  select p.id, case when b.met then p.first_name else 'Someone' end
    from public.blocks b join public.profiles p on p.id = b.blocked_id
   where b.blocker_id = private.uid() order by b.created_at desc
$$;

-- Chats that ended in the last 30 days, so they can still be reported.
create function public.get_past_matches()
returns table (match_id uuid, other_id uuid, first_name text)
language sql stable security definer set search_path = '' as $$
  select m.id, p.id, p.first_name
    from public.matches m
    join public.profiles p on p.id = case when m.user_a = private.uid() then m.user_b else m.user_a end
   where private.uid() in (m.user_a, m.user_b)
     -- Ended chats, and chats that vanished because the other person was removed.
     and (m.ended_at > now() - interval '30 days'
          or (m.ended_at is null
              and private.is_removed(case when m.user_a = private.uid() then m.user_b else m.user_a end)))
   order by m.ended_at desc
$$;

create function public.report_user(
  p_reported_id uuid,
  p_reason text,
  p_context_type text default 'profile',
  p_context_id uuid default null,
  p_details text default '',
  p_block boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  v_report uuid;
  v_urgent boolean;
  v_met boolean;
  v_counts boolean;
  v_old jsonb;
  v_snapshot jsonb;
begin
  if p_reason is null or p_reason not in ('under_18', 'harassment', 'threats', 'sexual_content',
       'intimate_images', 'fake_profile', 'spam_scam', 'other')
     or p_context_type is null or p_context_type not in ('profile', 'compliment', 'chat')
     or char_length(coalesce(p_details, '')) > 1000 then
    return private.err('invalid');
  end if;
  if p_reported_id is null or p_reported_id = v_uid then return private.err('unavailable'); end if;
  perform private.user_lock('report:' || v_uid::text);
  -- One at a time per reported person too, so simultaneous reports are all counted.
  perform private.user_lock('reported:' || p_reported_id::text);

  v_met := private.have_met(v_uid, p_reported_id);
  -- A report is always recorded for a moderator. It cannot hide anyone by itself if the reporter is
  -- not in good standing, or a moderator has already found their report about this person unfounded.
  -- Being blocked by the reported person changes nothing: an abuser must not be able to buy that.
  v_counts := (select status from public.profiles where id = v_uid) = 'active'
    and not exists (select 1 from public.reports
                     where reporter_id = v_uid and reported_id = p_reported_id and unfounded);
  -- The block never depends on whether the report is accepted.
  if p_block then perform public.block_user(p_reported_id); end if;

  -- Only people you have actually come across can be reported.
  if not v_met or not exists (select 1 from public.profiles where id = p_reported_id) then
    return private.err('unavailable');
  end if;

  v_urgent := p_reason in ('under_18', 'threats', 'intimate_images');
  select jsonb_build_object(
    'profile', jsonb_build_object('first_name', p.first_name, 'bio', p.bio, 'vibe_tags', p.vibe_tags,
      'photo_paths', (select coalesce(jsonb_agg(storage_path order by position), '[]'::jsonb)
                        from public.profile_photos where user_id = p.id)),
    'compliments', (select coalesce(jsonb_agg(jsonb_build_object(
                      'from_reported', c.sender_id = p.id, 'text', c.template_text, 'at', c.created_at)), '[]'::jsonb)
                      from public.compliments c
                     where (c.sender_id = v_uid and c.receiver_id = p.id)
                        or (c.sender_id = p.id and c.receiver_id = v_uid)),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object(
                   'from_reported', x.sender_id = p.id, 'body', x.body, 'at', x.created_at) order by x.created_at), '[]'::jsonb)
                   from (select msg.* from public.messages msg
                           join public.matches m on m.id = msg.match_id
                          where m.user_a = least(v_uid, p_reported_id) and m.user_b = greatest(v_uid, p_reported_id)
                          order by msg.created_at desc limit 30) x))
    into v_snapshot
    from public.profiles p where p.id = p_reported_id;

  select id into v_report from public.reports
   where reporter_id = v_uid and reported_id = p_reported_id and reason = p_reason and status = 'received';
  if v_report is not null then
    -- Reporting again adds what has happened since. Earlier copies, and the photos they name, are kept.
    update public.reports
       set details = left(btrim(details || E'\n' || coalesce(p_details, ''), E'\n'), 1000)
     where id = v_report;
    select snapshot into v_old from private.report_evidence where report_id = v_report;
    if v_old is not null then
      v_snapshot := jsonb_set(v_snapshot, '{profile,photo_paths}',
          (select coalesce(jsonb_agg(distinct x), '[]'::jsonb)
             from jsonb_array_elements((v_old->'profile'->'photo_paths') || (v_snapshot->'profile'->'photo_paths')) x))
        -- The first copy and the four most recent ones.
        || jsonb_build_object('earlier',
          (select coalesce(jsonb_agg(x order by n), '[]'::jsonb)
             from jsonb_array_elements(coalesce(v_old->'earlier', '[]'::jsonb) || jsonb_build_array(v_old - 'earlier'))
                  with ordinality as t(x, n)
            where n = 1 or n > jsonb_array_length(coalesce(v_old->'earlier', '[]'::jsonb)) - 3));
    end if;
    update private.report_evidence set snapshot = v_snapshot, delete_after = now() + interval '180 days'
     where report_id = v_report;
    return private.ok();
  end if;

  if (select count(*) from public.reports
       where reporter_id = v_uid and created_at > now() - interval '24 hours') >= 10 then
    return private.err('rate_limited');
  end if;
  insert into public.reports (reporter_id, reported_id, context_type, context_id, reason, details, priority, counts)
  values (v_uid, p_reported_id, p_context_type, p_context_id, p_reason, coalesce(p_details, ''),
          case when v_urgent then 'urgent' else 'normal' end, v_counts)
  returning id into v_report;
  insert into private.report_evidence (report_id, snapshot, delete_after)
  values (v_report, v_snapshot, now() + interval '180 days');

  -- Hidden from everyone while a person looks. Their own screens do not change.
  if v_counts and (v_urgent or (select count(distinct reporter_id) from public.reports
                   where reported_id = p_reported_id and status = 'received' and counts) >= 3) then
    update public.profiles set status = 'under_review' where id = p_reported_id and status = 'active';
    -- Recorded now, so it holds however the account is later removed. A restore clears it.
    if found then
      insert into private.email_flags (email_hash, flag)
      select private.email_hash(email), 'under_review' from auth.users where id = p_reported_id
      on conflict (email_hash) do nothing;
    end if;
  end if;
  return private.ok();
end $$;

create function public.get_my_reports()
returns table (id uuid, reason text, status text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select id, reason, status, created_at from public.reports
   where reporter_id = private.uid() order by created_at desc
$$;

create function public.register_push_token(p_token text, p_platform text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  if p_token is null or char_length(p_token) not between 10 and 300
     or p_platform is null or p_platform not in ('android', 'ios') then
    return private.err('invalid');
  end if;
  insert into public.push_tokens (user_id, token, platform) values (v_uid, p_token, p_platform)
  on conflict (token) do update set user_id = v_uid, platform = p_platform, updated_at = now();
  return private.ok();
end $$;

create function public.remove_push_tokens() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  delete from public.push_tokens where user_id = v_uid;
  return private.ok();
end $$;

-- Own data only. Nothing here may reveal a pass, a block or an unmatch.
create function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select private.uid() as id)
  select jsonb_build_object(
    'exported_at', now(),
    'email', (select email from auth.users where id = me.id),
    'profile', (select jsonb_build_object('first_name', first_name, 'bio', bio, 'vibe_tags', vibe_tags,
                  'intent', intent, 'verification_status', verification_status, 'created_at', created_at)
                  from public.profiles where id = me.id),
    'private', (select jsonb_build_object('date_of_birth', date_of_birth, 'gender', gender, 'show_me', show_me,
                  'terms_version', terms_version, 'terms_accepted_at', terms_accepted_at)
                  from public.profile_private where user_id = me.id),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('path', storage_path, 'position', position,
                  'uploaded_at', created_at) order by position), '[]'::jsonb)
                  from public.profile_photos where user_id = me.id),
    'compliments_sent', (select coalesce(jsonb_agg(jsonb_build_object('to', receiver_name,
                  'text', template_text, 'status', 'Sent', 'at', created_at) order by created_at), '[]'::jsonb)
                  from public.compliments where sender_id = me.id),
    'compliments_received', (select coalesce(jsonb_agg(jsonb_build_object('from', p.first_name,
                  'text', c.template_text, 'at', c.created_at) order by c.created_at), '[]'::jsonb)
                  from public.compliments c join public.profiles p on p.id = c.sender_id
                 where c.receiver_id = me.id),
    'messages_sent', (select coalesce(jsonb_agg(jsonb_build_object('text', body, 'at', created_at)
                  order by created_at), '[]'::jsonb) from public.messages where sender_id = me.id),
    'blocked', (select coalesce(jsonb_agg(case when b.met then p.first_name else 'Someone' end), '[]'::jsonb)
                  from public.blocks b join public.profiles p on p.id = b.blocked_id where b.blocker_id = me.id),
    'reports_made', (select coalesce(jsonb_agg(jsonb_build_object('reason', reason, 'status', status,
                  'at', created_at)), '[]'::jsonb) from public.reports where reporter_id = me.id)
  ) from me
$$;

-- Removes everything now. The delete-account edge function then removes files and the login.
create function public.delete_my_account() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  delete from public.profiles where id = v_uid;
  return private.ok();
end $$;

-- ---------------------------------------------------------------------------
-- Host screen: counts only, never who joined.
-- ---------------------------------------------------------------------------
create function private.is_admin(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = p_user)
$$;

create function private.mfa_done() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal', '') = 'aal2'
$$;

create function private.require_admin() returns uuid
language plpgsql stable set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  if not private.is_admin(v_uid) or not private.mfa_done() then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  return v_uid;
end $$;

create function private.require_host(p_event uuid) returns uuid
language plpgsql stable set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  if exists (select 1 from private.event_hosts where event_id = p_event and user_id = v_uid)
     or (private.is_admin(v_uid) and private.mfa_done()) then
    return v_uid;
  end if;
  raise exception 'host access required' using errcode = '42501';
end $$;

create function private.live_count(p_event uuid) returns int
language sql stable set search_path = '' as $$
  select count(*)::int from public.room_sessions
   where event_id = p_event and left_at is null and expires_at > now()
$$;

create function public.host_list_events()
returns table (id uuid, name text, venue_label text, status text, join_mode text, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id, e.name, e.venue_label, e.status, e.join_mode, e.starts_at, e.ends_at
    from public.events e
   where exists (select 1 from private.event_hosts h where h.event_id = e.id and h.user_id = private.uid())
      or (private.is_admin(private.uid()) and private.mfa_done())
   order by e.starts_at desc
$$;

create function public.host_get_code(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  e public.events;
  v_code text;
begin
  perform private.require_host(p_event_id);
  select * into e from public.events where id = p_event_id;
  if e.status = 'live' and e.ends_at > now() and e.join_mode = 'rotating' then
    v_code := e.short_code || private.window_token(e.id, private.current_window());
  end if;
  return jsonb_build_object(
    'name', e.name, 'venue_label', e.venue_label, 'join_mode', e.join_mode,
    'status', case when e.ends_at <= now() then 'ended' else e.status end,
    'code', v_code,
    'seconds_left', case when v_code is not null then 30 - (extract(epoch from now())::bigint % 30) end,
    'count', private.live_count(e.id));
end $$;

create function public.host_new_poster_code(p_event_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  e public.events;
  v_token text := private.code_from_bytes(extensions.gen_random_bytes(16), 16);
begin
  perform private.require_host(p_event_id);
  select * into e from public.events where id = p_event_id;
  if e.join_mode <> 'poster' then return private.err('not_poster_mode'); end if;
  update private.event_secrets set poster_token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex')
   where event_id = e.id;
  return private.ok(jsonb_build_object('code', e.short_code || v_token));
end $$;

-- ---------------------------------------------------------------------------
-- Admin panel. Every function checks the allowlist and MFA.
-- ---------------------------------------------------------------------------
create function private.log_action(p_admin uuid, p_target uuid, p_action text, p_reason text) returns void
language sql set search_path = '' as $$
  insert into private.moderation_actions (admin_id, target_id, action, reason)
  values (p_admin, p_target, p_action, left(coalesce(nullif(btrim(p_reason), ''), p_action), 500))
$$;

create function public.admin_me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('is_admin', private.is_admin(private.uid()), 'mfa', private.mfa_done())
$$;

create function public.admin_counts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'verifications', (select count(*) from public.verification_requests where status = 'pending'),
    'photos', (select count(*) from public.profile_photos ph join public.profiles p on p.id = ph.user_id
                where ph.moderation_status = 'pending' and p.verification_status = 'approved'),
    'reports', (select count(*) from public.reports where status = 'received'),
    'urgent', (select count(*) from public.reports where status = 'received' and priority = 'urgent'),
    'flagged_messages', (select count(*) from public.messages where flagged));
end $$;

create function public.admin_verification_queue()
returns table (id uuid, user_id uuid, first_name text, pose_code text, selfie_path text, photo_paths text[], photo_ids uuid[], created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select v.id, v.user_id, p.first_name, v.pose_code, v.selfie_path,
           array(select ph.storage_path from public.profile_photos ph where ph.user_id = v.user_id order by ph.position),
           array(select ph.id from public.profile_photos ph where ph.user_id = v.user_id order by ph.position),
           v.created_at
      from public.verification_requests v join public.profiles p on p.id = v.user_id
     where v.status = 'pending'
     order by v.created_at
     limit 50;
end $$;

create function public.admin_review_verification(
  p_id uuid, p_approve boolean, p_reason text default null, p_photo_ids uuid[] default '{}'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v public.verification_requests;
begin
  if p_approve is null then return private.err('invalid'); end if;
  if not p_approve and coalesce(btrim(p_reason), '') = '' then return private.err('reason_required'); end if;
  -- The main photo must be one the reviewer was shown.
  if p_approve and not exists (
       select 1 from public.verification_requests r
         join public.profile_photos ph on ph.user_id = r.user_id and ph.position = 1
        where r.id = p_id and ph.id = any (p_photo_ids)) then
    return private.err('photos_changed');
  end if;
  update public.verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reject_reason = case when p_approve then null else left(p_reason, 300) end,
         reviewed_by = v_admin, reviewed_at = now(), delete_after = now() + interval '6 days'
   where id = p_id and status = 'pending'
   returning * into v;
  if v.id is null then return private.err('already_reviewed'); end if;
  update public.profiles set verification_status = v.status where id = v.user_id;
  if p_approve then
    update public.profile_photos set moderation_status = 'approved'
     where user_id = v.user_id and moderation_status = 'pending' and id = any (p_photo_ids);
  end if;
  perform private.log_action(v_admin, v.user_id, case when p_approve then 'selfie_approve' else 'selfie_reject' end, p_reason);
  perform private.signal('user:' || v.user_id::text);
  perform private.notify(v.user_id);
  return private.ok();
end $$;

create function public.admin_photo_queue()
returns table (id uuid, user_id uuid, first_name text, path text, photo_position int)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select ph.id, ph.user_id, p.first_name, ph.storage_path, ph.position
      from public.profile_photos ph join public.profiles p on p.id = ph.user_id
     where ph.moderation_status = 'pending' and p.verification_status = 'approved'
     order by ph.created_at
     limit 50;
end $$;

create function public.admin_review_photo(p_id uuid, p_approve boolean, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_user uuid;
begin
  if p_approve is null then return private.err('invalid'); end if;
  if not p_approve and coalesce(btrim(p_reason), '') = '' then return private.err('reason_required'); end if;
  update public.profile_photos set moderation_status = case when p_approve then 'approved' else 'rejected' end
   where id = p_id returning user_id into v_user;
  if v_user is null then return private.err('unavailable'); end if;
  perform private.log_action(v_admin, v_user, case when p_approve then 'photo_approve' else 'photo_reject' end, p_reason);
  return private.ok();
end $$;

create function public.admin_report_queue()
returns table (id uuid, reported_id uuid, reported_name text, reason text, priority text, context_type text,
               created_at timestamptz, open_reporters bigint, reported_status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select r.id, r.reported_id, p.first_name, r.reason, r.priority, r.context_type, r.created_at,
           (select count(distinct x.reporter_id) from public.reports x
             where x.reported_id = r.reported_id and x.status = 'received'),
           p.status
      from public.reports r left join public.profiles p on p.id = r.reported_id
     where r.status = 'received'
     order by (r.priority = 'urgent') desc, r.created_at
     limit 100;
end $$;

create function public.admin_report_detail(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v jsonb;
  v_target uuid;
begin
  select jsonb_build_object('id', r.id, 'reported_id', r.reported_id, 'reason', r.reason, 'details', r.details,
           'priority', r.priority, 'status', r.status, 'context_type', r.context_type, 'created_at', r.created_at,
           'evidence', e.snapshot), r.reported_id
    into v, v_target
    from public.reports r left join private.report_evidence e on e.report_id = r.id
   where r.id = p_id;
  if v is not null then
    perform private.log_action(v_admin, v_target, 'view_report', 'report review');
  end if;
  return v;
end $$;

create function public.admin_resolve_report(p_id uuid, p_reason text, p_unfounded boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_target uuid;
begin
  if coalesce(btrim(p_reason), '') = '' then return private.err('reason_required'); end if;
  -- Closing the last report must not leave the account hidden with nothing left to review.
  if exists (select 1 from public.reports r join public.profiles p on p.id = r.reported_id
              where r.id = p_id and r.status = 'received' and p.status = 'under_review'
                and not exists (select 1 from public.reports o
                                 where o.reported_id = r.reported_id and o.status = 'received' and o.id <> r.id)) then
    return private.err('decide_account_first');
  end if;
  update public.reports set status = 'reviewed', reviewed_at = now(), unfounded = unfounded or coalesce(p_unfounded, false)
   where id = p_id and status = 'received' returning reported_id into v_target;
  if v_target is null then return private.err('already_reviewed'); end if;
  perform private.log_action(v_admin, v_target,
    case when p_unfounded then 'report_unfounded' else 'report_reviewed' end, p_reason);
  return private.ok();
end $$;

-- Status, history and reports. No birth date, gender or preferences.
create function public.admin_get_user(p_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select jsonb_build_object(
      'id', p.id, 'first_name', p.first_name, 'bio', p.bio, 'status', p.status,
      'verification_status', p.verification_status,
      'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', ph.id, 'path', ph.storage_path,
                   'status', ph.moderation_status) order by ph.position), '[]'::jsonb)
                   from public.profile_photos ph where ph.user_id = p.id),
      'actions', (select coalesce(jsonb_agg(jsonb_build_object('action', a.action, 'reason', a.reason,
                   'at', a.created_at) order by a.created_at desc), '[]'::jsonb)
                   from private.moderation_actions a where a.target_id = p.id),
      'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'reason', r.reason,
                   'status', r.status, 'at', r.created_at) order by r.created_at desc), '[]'::jsonb)
                   from public.reports r where r.reported_id = p.id))
    from public.profiles p where p.id = p_user_id);
end $$;

create function public.admin_user_action(p_user_id uuid, p_action text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_status text;
begin
  if p_action is null or p_action not in ('suspend', 'ban', 'restore') then return private.err('invalid'); end if;
  if coalesce(btrim(p_reason), '') = '' then return private.err('reason_required'); end if;
  if p_action = 'restore' then
    -- Restoring a hidden account says the open reports did not hold up, and delivers what was held.
    -- Lifting a suspension or ban does neither: those reports were upheld.
    if (select status from public.profiles where id = p_user_id) = 'under_review' then
      update public.reports set unfounded = true where reported_id = p_user_id and status = 'received';
      update public.messages set held = false where sender_id = p_user_id and held;
    end if;
    update public.profiles p set status = case
        when exists (select 1 from public.profile_private x where x.user_id = p.id and x.terms_accepted_at is not null)
          then 'active' else 'onboarding' end
     where p.id = p_user_id returning status into v_status;
    delete from private.email_flags f using auth.users u
     where u.id = p_user_id and f.email_hash = private.email_hash(u.email) and f.flag <> 'underage';
  else
    v_status := case p_action when 'suspend' then 'suspended' else 'banned' end;
    update public.profiles set status = v_status where id = p_user_id;
    if not found then return private.err('unavailable'); end if;
    update public.room_sessions set left_at = least(now(), expires_at) where user_id = p_user_id and left_at is null;
    insert into private.email_flags (email_hash, flag)
    select private.email_hash(email), v_status from auth.users where id = p_user_id
    on conflict (email_hash) do update set flag = excluded.flag;
  end if;
  if v_status is null then return private.err('unavailable'); end if;
  perform private.log_action(v_admin, p_user_id, p_action, p_reason);
  perform private.signal('user:' || p_user_id::text);
  return private.ok(jsonb_build_object('status', v_status));
end $$;

create function public.admin_remove_photo(p_photo_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  ph public.profile_photos;
begin
  if coalesce(btrim(p_reason), '') = '' then return private.err('reason_required'); end if;
  select * into ph from public.profile_photos where id = p_photo_id;
  if ph.id is null then return private.err('unavailable'); end if;
  perform private.queue_photo_files(ph.user_id, ph.position);
  delete from public.profile_photos where id = ph.id;
  update public.profile_photos set position = position - 1 where user_id = ph.user_id and position > ph.position;
  if ph.position = 1 then perform private.require_new_selfie(ph.user_id); end if;
  perform private.log_action(v_admin, ph.user_id, 'remove_photo', p_reason);
  return private.ok();
end $$;

create function public.admin_reveal_private(p_user_id uuid, p_report_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
begin
  if coalesce(btrim(p_reason), '') = '' then return private.err('reason_required'); end if;
  if not exists (select 1 from public.reports where id = p_report_id and reported_id = p_user_id) then
    return private.err('report_required');
  end if;
  perform private.log_action(v_admin, p_user_id, 'view_private_details', p_reason);
  return private.ok((select jsonb_build_object('date_of_birth', date_of_birth, 'gender', gender)
                       from public.profile_private where user_id = p_user_id));
end $$;

create function public.admin_flagged_messages()
returns table (id uuid, sender_id uuid, sender_name text, body text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select m.id, m.sender_id, p.first_name, m.body, m.created_at
      from public.messages m join public.profiles p on p.id = m.sender_id
     where m.flagged order by m.created_at desc limit 100;
end $$;

create function public.admin_clear_flag(p_message_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_user uuid;
begin
  update public.messages set flagged = false where id = p_message_id returning sender_id into v_user;
  if v_user is not null then perform private.log_action(v_admin, v_user, 'flag_cleared', 'reviewed'); end if;
  return private.ok();
end $$;

create function public.admin_save_event(
  p_id uuid, p_name text, p_venue_label text, p_starts_at timestamptz, p_ends_at timestamptz,
  p_status text, p_capacity int, p_join_mode text, p_allowed_email_domain text, p_max_session_minutes int
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_id uuid := p_id;
  v_domain text := nullif(lower(btrim(coalesce(p_allowed_email_domain, ''))), '');
begin
  if coalesce(btrim(p_name), '') = '' or coalesce(btrim(p_venue_label), '') = ''
     or p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at
     or p_status not in ('draft', 'live', 'ended') or p_join_mode not in ('rotating', 'poster')
     or p_capacity not between 1 and 5000 or p_max_session_minutes not between 15 and 1440 then
    return private.err('invalid');
  end if;
  if p_status = 'live' and v_domain is null
     and not exists (select 1 from private.app_settings where key = 'pilot_email_domain') then
    return private.err('domain_required');
  end if;
  if v_id is null then
    insert into public.events (short_code, name, venue_label, starts_at, ends_at, status, capacity,
                               join_mode, allowed_email_domain, max_session_minutes)
    values (private.code_from_bytes(extensions.gen_random_bytes(4), 4), btrim(p_name), btrim(p_venue_label),
            p_starts_at, p_ends_at, p_status, p_capacity, p_join_mode, v_domain, p_max_session_minutes)
    returning id into v_id;
    insert into private.event_secrets (event_id) values (v_id);
  else
    update public.events set name = btrim(p_name), venue_label = btrim(p_venue_label), starts_at = p_starts_at,
           ends_at = p_ends_at, status = p_status, capacity = p_capacity, join_mode = p_join_mode,
           allowed_email_domain = v_domain, max_session_minutes = p_max_session_minutes
     where id = v_id and purged_at is null;
    if not found then return private.err('unavailable'); end if;
    update public.room_sessions set expires_at = least(expires_at, p_ends_at)
     where event_id = v_id and left_at is null;
    if p_status <> 'live' then
      update public.room_sessions set left_at = least(now(), expires_at) where event_id = v_id and left_at is null;
    end if;
  end if;
  perform private.log_action(v_admin, v_id, 'save_event', 'event saved');
  return private.ok(jsonb_build_object('id', v_id));
end $$;

create function public.admin_end_event(p_event_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
begin
  update public.events set status = 'ended', ends_at = greatest(least(ends_at, now()), starts_at + interval '1 second')
   where id = p_event_id;
  if not found then return private.err('unavailable'); end if;
  update public.room_sessions set left_at = least(now(), expires_at) where event_id = p_event_id and left_at is null;
  perform private.log_action(v_admin, p_event_id, 'end_event', 'ended by admin');
  return private.ok();
end $$;

create function public.admin_list_events()
returns table (id uuid, name text, venue_label text, starts_at timestamptz, ends_at timestamptz, status text,
               capacity int, join_mode text, allowed_email_domain text, max_session_minutes int,
               live_count int, host_emails text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select e.id, e.name, e.venue_label, e.starts_at, e.ends_at, e.status, e.capacity, e.join_mode,
           e.allowed_email_domain, e.max_session_minutes, private.live_count(e.id),
           array(select u.email::text from private.event_hosts h join auth.users u on u.id = h.user_id
                  where h.event_id = e.id)
      from public.events e order by e.starts_at desc;
end $$;

create function public.admin_assign_host(p_event_id uuid, p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_user uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email));
  if v_user is null or not exists (select 1 from public.events where id = p_event_id) then
    return private.err('no_such_account');
  end if;
  insert into private.event_hosts (event_id, user_id) values (p_event_id, v_user) on conflict do nothing;
  perform private.log_action(v_admin, v_user, 'assign_host', 'host assigned');
  return private.ok();
end $$;

create function public.admin_add_filter_term(p_term text, p_severity text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_term text := lower(btrim(coalesce(p_term, '')));
begin
  if char_length(v_term) < 2 or p_severity not in ('block', 'flag') then return private.err('invalid'); end if;
  -- Latin terms become a regular expression, so allow letters and spaces only.
  if v_term ~ '^[\x20-\x7e]+$' and v_term !~ '^[a-z ]+$' then return private.err('letters_only'); end if;
  insert into private.filter_terms (term, severity) values (v_term, p_severity)
  on conflict (term) do update set severity = excluded.severity;
  perform private.log_action(v_admin, null, 'add_filter_term', p_severity);
  return private.ok();
end $$;

create function public.admin_remove_host(p_event_id uuid, p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_user uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email));
  delete from private.event_hosts where event_id = p_event_id and user_id = v_user;
  if not found then return private.err('no_such_account'); end if;
  perform private.log_action(v_admin, v_user, 'remove_host', 'host removed');
  return private.ok();
end $$;

-- Appeals and restores: find someone by email, or list everyone who is hidden or removed.
create function public.admin_find_users(p_email text default null)
returns table (id uuid, first_name text, status text, open_reports bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select p.id, p.first_name, p.status,
           (select count(*) from public.reports r where r.reported_id = p.id and r.status = 'received')
      from public.profiles p join auth.users u on u.id = p.id
     where case when coalesce(btrim(p_email), '') = '' then p.status in ('under_review', 'suspended', 'banned')
                else lower(u.email) = lower(btrim(p_email)) end
     order by p.status, p.first_name
     limit 100;
end $$;

-- ---------------------------------------------------------------------------
-- Crash reports
-- ---------------------------------------------------------------------------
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
