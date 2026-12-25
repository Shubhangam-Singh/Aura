-- Events, QR codes, rooms, compliments, matches and chat.

-- Unambiguous characters only, so codes can be read out and typed.
create function private.code_from_bytes(p_bytes bytea, p_len int) returns text
language sql immutable set search_path = '' as $$
  select string_agg(substr('23456789ABCDEFGHJKMNPQRSTVWXYZ', 1 + get_byte(p_bytes, i) % 30, 1), '' order by i)
    from generate_series(0, p_len - 1) i
$$;

create function private.window_token(p_event uuid, p_window bigint) returns text
language sql stable set search_path = '' as $$
  select private.code_from_bytes(
    extensions.hmac(convert_to(p_event::text || ':' || p_window::text, 'utf8'), s.hmac_secret, 'sha256'), 6)
    from private.event_secrets s where s.event_id = p_event
$$;

create function private.current_window() returns bigint
language sql stable set search_path = '' as $$
  select floor(extract(epoch from now()) / 30)::bigint
$$;

create function private.code_matches(p_event public.events, p_token text) returns boolean
language sql stable set search_path = '' as $$
  select case p_event.join_mode
    when 'rotating' then
      p_token = private.window_token(p_event.id, private.current_window())
      or p_token = private.window_token(p_event.id, private.current_window() - 1)
    else
      exists (select 1 from private.event_secrets s
               where s.event_id = p_event.id
                 and s.poster_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex'))
  end
$$;

create function public.preview_event(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  e public.events;
  v_ticket uuid;
begin
  perform private.user_lock('qr:' || v_uid::text);
  if (select count(*) from private.rate_events
       where user_id = v_uid and kind = 'qr_fail' and created_at > now() - interval '10 minutes') >= 10 then
    return private.err('too_many_attempts');
  end if;

  select * into e from public.events
   where short_code = left(v_code, 4) and status = 'live' and ends_at > now()
     and starts_at <= now() + interval '30 minutes';

  if e.id is null or not coalesce(private.code_matches(e, substr(v_code, 5)), false) then
    insert into private.rate_events (user_id, kind) values (v_uid, 'qr_fail');
    return private.err('invalid_code');
  end if;

  insert into private.join_tickets (user_id, event_id, expires_at)
  values (v_uid, e.id, now() + interval '3 minutes') returning id into v_ticket;

  return private.ok(jsonb_build_object(
    'ticket', v_ticket,
    'event_id', e.id,
    'name', e.name,
    'venue_label', e.venue_label,
    'visible_until', least(e.ends_at, now() + make_interval(mins => e.max_session_minutes))
  ));
end $$;

create function public.join_event(p_ticket uuid, p_visibility text, p_photo_mode text) returns jsonb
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
  -- Under review joins as usual and is simply not shown to anyone, so a report stays silent.
  if (select status from public.profiles where id = v_uid) not in ('active', 'under_review') then
    return private.err('account_paused');
  end if;
  if not private.is_approved_account(v_uid) then return private.err('not_approved'); end if;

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

create function public.leave_event() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  perform private.user_lock('session:' || v_uid::text);
  update public.room_sessions set left_at = least(now(), expires_at)
   where user_id = v_uid and left_at is null;
  delete from private.room_watch where user_id = v_uid;
  delete from private.join_tickets where user_id = v_uid;
  return private.ok();
end $$;

create function public.update_session(p_visibility text, p_photo_mode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  s public.room_sessions := private.active_session(v_uid);
begin
  if p_visibility is null or p_visibility not in ('open', 'quiet')
     or p_photo_mode is null or p_photo_mode not in ('photo', 'aura') then
    return private.err('invalid');
  end if;
  if s.id is null then return private.err('not_in_room'); end if;
  update public.room_sessions set visibility = p_visibility, photo_mode = p_photo_mode where id = s.id;
  return private.ok();
end $$;

create function public.get_my_session() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
           'event_id', e.id, 'name', e.name, 'venue_label', e.venue_label,
           'expires_at', s.expires_at, 'visibility', s.visibility, 'photo_mode', s.photo_mode,
           'server_now', now())
    from private.active_session(private.uid()) s
    join public.events e on e.id = s.event_id
$$;

create function public.get_room_members(p_event_id uuid)
returns table (user_id uuid, first_name text, age int, vibe_tags text[], photo_path text, thumb_path text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.first_name, private.age_years(pp.date_of_birth), p.vibe_tags,
         case when r.photo_visible then private.primary_photo(p.id) end,
         case when r.photo_visible then private.primary_thumb(p.id) end
    from private.room_peers(private.uid()) r
    join public.profiles p on p.id = r.user_id
    join public.profile_private pp on pp.user_id = r.user_id
   where (private.active_session(private.uid())).event_id = p_event_id
   order by r.session_order
$$;

create function public.watch_room() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  s public.room_sessions := private.active_session(v_uid);
begin
  if s.id is null then return private.err('not_in_room'); end if;
  insert into private.room_watch (user_id, event_id) values (v_uid, s.event_id) on conflict do nothing;
  return private.ok();
end $$;

-- ---------------------------------------------------------------------------
-- Compliments
-- ---------------------------------------------------------------------------
create function private.allowance(p_user uuid, p_event uuid) returns jsonb
language sql stable set search_path = '' as $$
  with h as (
    select count(*) as n, min(created_at) as oldest from public.compliments
     where sender_id = p_user and created_at > now() - interval '1 hour'
  ), e as (
    select count(*) as n from public.compliments where sender_id = p_user and event_id = p_event
  )
  select jsonb_build_object(
    'hour_left', greatest(0, least(5 - h.n, 15 - e.n)),
    'event_left', greatest(0, 15 - e.n),
    'next_at', case when h.n >= 5 then h.oldest + interval '1 hour' end)
  from h, e
$$;

create function public.get_compliment_allowance() returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.allowance(private.uid(), (private.active_session(private.uid())).event_id)
$$;

-- Creates the single match for a pair. Returns null if they can never match again.
create function private.create_match(p_compliment public.compliments) returns uuid
language plpgsql set search_path = '' as $$
declare
  a uuid := least(p_compliment.sender_id, p_compliment.receiver_id);
  b uuid := greatest(p_compliment.sender_id, p_compliment.receiver_id);
  v_id uuid;
begin
  insert into public.matches (user_a, user_b, event_id, compliment_id, compliment_text, compliment_from)
  values (a, b, p_compliment.event_id, p_compliment.id, p_compliment.template_text, p_compliment.sender_id)
  on conflict (user_a, user_b) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.matches where user_a = a and user_b = b and ended_at is null;
  end if;
  if v_id is not null then
    update public.compliments set status = 'matched', responded_at = now()
     where ((sender_id = a and receiver_id = b) or (sender_id = b and receiver_id = a))
       and status in ('pending', 'passed') and expires_at > now();
  end if;
  return v_id;
end $$;

create function public.send_compliment(p_receiver_id uuid, p_template_id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  s public.room_sessions;
  v_text text;
  v_allow jsonb;
  v_end timestamptz;
  v_name text;
  mine public.compliments;
  theirs public.compliments;
  v_match uuid;
begin
  -- One lock per sender, so parallel requests cannot beat the limits.
  perform private.user_lock('compliment:' || v_uid::text);
  s := private.active_session(v_uid);
  if s.id is null then return private.err('not_in_room'); end if;
  select text into v_text from public.compliment_templates where id = p_template_id and active;
  if v_text is null then return private.err('invalid'); end if;
  if exists (select 1 from public.compliments
              where sender_id = v_uid and receiver_id = p_receiver_id and event_id = s.event_id) then
    return private.err('already_sent');
  end if;
  if exists (select 1 from public.matches m
              where m.user_a = least(v_uid, p_receiver_id) and m.user_b = greatest(v_uid, p_receiver_id)
                and private.is_open_match(m.id, v_uid)) then
    return private.err('already_matched');
  end if;

  v_allow := private.allowance(v_uid, s.event_id);
  if (v_allow->>'event_left')::int <= 0 then return private.err('event_limit'); end if;
  if (v_allow->>'hour_left')::int <= 0 then
    return private.err('hour_limit', jsonb_build_object('next_at', v_allow->'next_at'));
  end if;

  if p_receiver_id is null or p_receiver_id = v_uid then return private.err('unavailable'); end if;
  perform private.pair_lock(v_uid, p_receiver_id);
  -- Blocked, gone, hidden and never-existed all give the same answer.
  if not exists (select 1 from private.room_peers(v_uid) r where r.user_id = p_receiver_id) then
    return private.err('unavailable');
  end if;

  select ends_at into v_end from public.events where id = s.event_id;
  select first_name into v_name from public.profiles where id = p_receiver_id;
  insert into public.compliments
    (event_id, sender_id, receiver_id, receiver_name, template_id, template_text, expires_at)
  values (s.event_id, v_uid, p_receiver_id, v_name, p_template_id, v_text,
          least(now() + interval '24 hours', v_end + interval '12 hours'))
  returning * into mine;

  select * into theirs from public.compliments
   where sender_id = p_receiver_id and receiver_id = v_uid and event_id = s.event_id
     and status in ('pending', 'passed') and expires_at > now()
   for update;

  if theirs.id is not null then
    v_match := private.create_match(theirs);
  end if;

  if v_match is not null then
    perform private.signal('user:' || p_receiver_id::text);
    perform private.signal('user:' || v_uid::text);
  else
    perform private.signal('user:' || p_receiver_id::text);
  end if;
  perform private.notify(p_receiver_id);

  return private.ok(jsonb_build_object('matched', v_match is not null, 'match_id', v_match)
                    || private.allowance(v_uid, s.event_id));
end $$;

create function public.get_inbox_compliments()
returns table (id uuid, sender_id uuid, first_name text, age int, vibe_tags text[], photo_path text, text text)
language sql stable security definer set search_path = '' as $$
  select c.id, p.id, p.first_name, private.age_years(pp.date_of_birth), p.vibe_tags,
         private.primary_thumb(p.id), c.template_text
    from public.compliments c
    join public.profiles p on p.id = c.sender_id
    join public.profile_private pp on pp.user_id = p.id
   where c.receiver_id = private.uid()
     and c.status = 'pending'
     and c.expires_at > now()
     and private.is_live_account(c.sender_id)
     and private.is_live_account(c.receiver_id)
     and not private.blocked_between(c.sender_id, c.receiver_id)
     and not private.unmatched_between(c.sender_id, c.receiver_id)
   order by c.created_at desc
$$;

create function public.respond_to_compliment(p_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  c public.compliments;
  v_match uuid;
  v_sender uuid;
begin
  if p_accept is null then return private.err('invalid'); end if;
  select sender_id into v_sender from public.compliments where id = p_id and receiver_id = v_uid;
  if v_sender is null then return private.err('unavailable'); end if;
  perform private.pair_lock(v_uid, v_sender);
  select * into c from public.compliments where id = p_id for update;

  if c.status = 'matched' then
    select id into v_match from public.matches
     where user_a = least(v_uid, v_sender) and user_b = greatest(v_uid, v_sender) and ended_at is null;
    if p_accept and v_match is not null then
      return private.ok(jsonb_build_object('match_id', v_match));
    end if;
    return private.err('unavailable');
  end if;

  if not p_accept then
    if c.status = 'pending' then
      update public.compliments set status = 'passed', responded_at = now() where id = c.id;
    end if;
    return private.ok();
  end if;

  if c.status <> 'pending' or c.expires_at <= now()
     or private.blocked_between(v_uid, v_sender)
     or private.unmatched_between(v_uid, v_sender)
     or not private.is_live_account(v_sender)
     or not private.is_live_account(v_uid) then
    return private.err('unavailable');
  end if;

  v_match := private.create_match(c);
  if v_match is null then return private.err('unavailable'); end if;
  perform private.signal('user:' || v_sender::text);
  perform private.signal('user:' || v_uid::text);
  perform private.notify(v_sender);
  return private.ok(jsonb_build_object('match_id', v_match));
end $$;

-- Sent is all a sender ever learns unless it became a match.
create function public.get_sent_compliments()
returns table (id uuid, receiver_id uuid, receiver_name text, text text, state text, match_id uuid, this_event boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.receiver_id, c.receiver_name, c.template_text,
         case when c.status = 'matched' then 'matched' else 'sent' end,
         case when c.status = 'matched' then
           (select m.id from public.matches m
             where m.user_a = least(c.sender_id, c.receiver_id)
               and m.user_b = greatest(c.sender_id, c.receiver_id)
               and private.is_open_match(m.id, c.sender_id))
         end,
         c.event_id is not distinct from (private.active_session(c.sender_id)).event_id and c.event_id is not null
    from public.compliments c
   where c.sender_id = private.uid()
     and not private.is_removed(c.sender_id)
   order by c.created_at desc
$$;

-- ---------------------------------------------------------------------------
-- Matches and chat
-- ---------------------------------------------------------------------------
create function public.get_matches()
returns table (match_id uuid, other_id uuid, first_name text, age int, vibe_tags text[], photo_path text,
               compliment_text text, compliment_from_me boolean,
               last_body text, last_at timestamptz, last_from_me boolean, unread boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select private.uid() as id)
  select m.id, p.id, p.first_name, private.age_years(pp.date_of_birth), p.vibe_tags,
         private.primary_thumb(p.id),
         m.compliment_text, m.compliment_from = me.id,
         last.body, coalesce(last.created_at, m.created_at), last.sender_id = me.id,
         exists (select 1 from public.messages x
                  where x.match_id = m.id and x.sender_id <> me.id and not x.held
                    and x.created_at > coalesce(
                      (select r.last_read_at from public.match_reads r
                        where r.match_id = m.id and r.user_id = me.id), '-infinity'))
    from me
    join public.matches m on me.id in (m.user_a, m.user_b)
    join public.profiles p on p.id = case when m.user_a = me.id then m.user_b else m.user_a end
    join public.profile_private pp on pp.user_id = p.id
    left join lateral (
      select x.body, x.created_at, x.sender_id from public.messages x
       where x.match_id = m.id and (not x.held or x.sender_id = me.id)
       order by x.created_at desc limit 1) last on true
   where private.is_open_match(m.id, me.id)
   order by coalesce(last.created_at, m.created_at) desc
$$;

-- Bio, extra photos and intent: only after a match.
create function public.get_match_profile(p_match_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
      'user_id', p.id, 'first_name', p.first_name, 'age', private.age_years(pp.date_of_birth),
      'vibe_tags', to_jsonb(p.vibe_tags), 'bio', p.bio, 'intent', p.intent,
      'photo_paths', coalesce((select jsonb_agg(storage_path order by position) from public.profile_photos
                                where user_id = p.id and moderation_status = 'approved'), '[]'::jsonb))
    from public.matches m
    join public.profiles p
      on p.id = case when m.user_a = private.uid() then m.user_b else m.user_a end
    join public.profile_private pp on pp.user_id = p.id
   where m.id = p_match_id and private.is_open_match(m.id, private.uid())
$$;

create function public.send_message(p_match_id uuid, p_client_id uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
  msg public.messages;
  v_other uuid;
  v_check text;
begin
  if p_client_id is null then return private.err('invalid'); end if;
  perform private.user_lock('message:' || v_uid::text);
  if not private.is_open_match(p_match_id, v_uid)
     or (select status from public.profiles where id = v_uid) not in ('active', 'under_review') then
    return private.err('unavailable');
  end if;

  -- A retry returns the message already stored.
  select * into msg from public.messages where sender_id = v_uid and client_id = p_client_id;
  if msg.id is not null then
    if msg.match_id <> p_match_id then return private.err('invalid'); end if;
    return private.ok(jsonb_build_object('id', msg.id, 'created_at', msg.created_at));
  end if;

  if v_body = '' then return private.err('empty'); end if;
  if char_length(v_body) > 500 then return private.err('too_long'); end if;
  if (select count(*) from public.messages
       where sender_id = v_uid and created_at > now() - interval '1 minute') >= 30 then
    return private.err('rate_limited');
  end if;
  v_check := private.check_text(v_body);
  if v_check = 'block' then return private.err('not_allowed'); end if;

  -- While under review, a message looks sent but reaches nobody.
  insert into public.messages (match_id, sender_id, client_id, body, flagged, held)
  values (p_match_id, v_uid, p_client_id, v_body, v_check = 'flag',
          (select status from public.profiles where id = v_uid) = 'under_review')
  returning * into msg;
  if msg.held then
    return private.ok(jsonb_build_object('id', msg.id, 'created_at', msg.created_at));
  end if;

  select case when user_a = v_uid then user_b else user_a end into v_other
    from public.matches where id = p_match_id;
  perform private.signal('match:' || p_match_id::text);
  perform private.signal('user:' || v_other::text);
  perform private.notify(v_other);
  return private.ok(jsonb_build_object('id', msg.id, 'created_at', msg.created_at));
end $$;

create function public.mark_read(p_match_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  if not private.is_open_match(p_match_id, v_uid) then return private.err('unavailable'); end if;
  insert into public.match_reads (match_id, user_id) values (p_match_id, v_uid)
  on conflict (match_id, user_id) do update set last_read_at = now();
  return private.ok();
end $$;

create function public.unmatch(p_match_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  update public.matches set ended_at = now(), ended_by = v_uid
   where id = p_match_id and v_uid in (user_a, user_b) and ended_at is null;
  return private.ok();
end $$;
