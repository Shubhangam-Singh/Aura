-- Reports a moderator found unfounded stop counting towards the three that hide an account,
-- so a restore is a real fresh start.
create or replace function public.report_user(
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
                   where reported_id = p_reported_id and status = 'received'
                     and counts and not unfounded) >= 3) then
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

-- The download now holds everything that is the person's own.
create or replace function public.export_my_data() returns jsonb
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
    -- Chats open right now, like the Inbox. An ended one is left out without saying why.
    'matches', (select coalesce(jsonb_agg(jsonb_build_object('with', p.first_name, 'compliment', m.compliment_text)
                  order by m.created_at), '[]'::jsonb)
                  from public.matches m
                  join public.profiles p on p.id = case when m.user_a = me.id then m.user_b else m.user_a end
                 where me.id in (m.user_a, m.user_b) and private.is_open_match(m.id, me.id)),
    'room_visits', (select coalesce(jsonb_agg(jsonb_build_object('event', ev.name, 'joined_at', s.joined_at,
                  'until', coalesce(s.left_at, s.expires_at), 'visibility', s.visibility, 'photo', s.photo_mode)
                  order by s.joined_at), '[]'::jsonb)
                  from public.room_sessions s join public.events ev on ev.id = s.event_id where s.user_id = me.id),
    -- Which kinds of phone get notifications. The token itself is a delivery key, so it stays out of the file.
    'notifications', (select coalesce(jsonb_agg(platform), '[]'::jsonb) from public.push_tokens where user_id = me.id),
    'messages_sent', (select coalesce(jsonb_agg(jsonb_build_object('text', body, 'at', created_at)
                  order by created_at), '[]'::jsonb) from public.messages where sender_id = me.id),
    'blocked', (select coalesce(jsonb_agg(case when b.met then p.first_name else 'Someone' end), '[]'::jsonb)
                  from public.blocks b join public.profiles p on p.id = b.blocked_id where b.blocker_id = me.id),
    'reports_made', (select coalesce(jsonb_agg(jsonb_build_object('reason', reason, 'status', status,
                  'at', created_at)), '[]'::jsonb) from public.reports where reporter_id = me.id)
  ) from me
$$;
