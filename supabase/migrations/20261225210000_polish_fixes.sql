-- Reports, visibility history and the data download, after an attack review.

-- ---------------------------------------------------------------------------
-- Who can be reported: anyone you could have seen, even if they switched to Quiet afterwards.
-- ---------------------------------------------------------------------------
alter table public.room_sessions add column open_from timestamptz, add column open_until timestamptz;
update public.room_sessions set open_from = joined_at where visibility = 'open';

create function private.remember_open() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.visibility = 'open' then
    new.open_from := coalesce(new.open_from, now());
    new.open_until := null;
  elsif tg_op = 'UPDATE' and old.visibility = 'open' then
    new.open_until := now();
  end if;
  return new;
end $$;
create trigger aura_remember_open before insert or update of visibility on public.room_sessions
  for each row execute function private.remember_open();

create or replace function private.have_met(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.room_peers(a) r where r.user_id = b)
      or exists (select 1 from public.compliments c
                  where (c.sender_id = a and c.receiver_id = b) or (c.sender_id = b and c.receiver_id = a))
      or exists (select 1 from public.matches m
                  where m.user_a = least(a, b) and m.user_b = greatest(a, b)
                    and (m.ended_at is null or m.ended_at > now() - interval '30 days'))
      -- Both were in the same room while the other one was Open.
      or exists (select 1 from public.room_sessions x
                   join public.room_sessions y on y.event_id = x.event_id
                  where x.user_id = a and y.user_id = b and y.open_from is not null
                    and x.joined_at < least(coalesce(y.open_until, y.expires_at), coalesce(y.left_at, y.expires_at), y.expires_at)
                    and y.open_from < least(coalesce(x.left_at, x.expires_at), x.expires_at))
      or exists (select 1 from public.blocks k where k.blocker_id = a and k.blocked_id = b and k.met)
$$;

-- ---------------------------------------------------------------------------
-- Which reports may hide an account
--
-- The rule: each person can help to hide someone once. After a moderator has decided about that account, their next
-- reports still go to the queue, but hide nobody by themselves.
-- ---------------------------------------------------------------------------
-- hid:        this report is one of those that hid the account.
-- waiting:    made by someone who was hidden at the time. It takes effect if that person is restored.
-- spent:      a moderator has decided about the account since. Reporting again makes it count afresh, except:
-- used_alone: an urgent report that was decided about. This person's urgent reports no longer hide on their own.
-- used_voice: one of the reports that hid the account. This person is no longer one of the three.
-- An ordinary report never uses up the right to be heard at once in an emergency.
alter table public.reports add column hid boolean not null default false,
                           add column waiting boolean not null default false,
                           add column spent boolean not null default false,
                           add column used_alone boolean not null default false,
                           add column used_voice boolean not null default false;
update public.reports r set hid = true from public.profiles p
 where p.id = r.reported_id and p.status = 'under_review' and r.status = 'received' and r.counts;

-- One way codes of both addresses, kept exactly as long as the evidence, so that deleting an account
-- neither escapes a moderator nor traps someone who was hidden by mistake.
alter table private.report_evidence add column reported_hash text, add column reporter_hash text;
create index on private.report_evidence (reported_hash);
update private.report_evidence e
   set reported_hash = (select private.email_hash(u.email) from auth.users u where u.id = r.reported_id),
       reporter_hash = (select private.email_hash(u.email) from auth.users u where u.id = r.reporter_id)
  from public.reports r where r.id = e.report_id;
-- Which account a flag was decided about, so undoing that decision undoes only that one.
alter table private.email_flags add column about uuid;

-- One urgent report hides an account at once; ordinary ones need three different people.
create function private.hide_if_reported(p_target uuid) returns void
language plpgsql set search_path = '' as $$
declare v_ids uuid[];
begin
  with every as (
    -- The same person with a new account is the same person.
    select r.*, coalesce(e.reporter_hash, r.reporter_id::text) as who
      from public.reports r left join private.report_evidence e on e.report_id = r.id
     where r.reported_id = p_target
        -- What was decided about their earlier account still protects them.
        or e.reported_hash = (select private.email_hash(u.email) from auth.users u where u.id = p_target)
  ), pasts as (
    select r.id, bool_or(x.used_alone) as used_alone, bool_or(x.used_voice) as used_voice, bool_or(x.unfounded) as unfounded
      from every r join every x on x.who = r.who or x.reporter_id = r.reporter_id group by r.id
  ), valid as (
    select r.id, r.who, r.reporter_id,
           r.priority = 'urgent' and not past.used_alone as alone, not past.used_voice as voice
      from every r join pasts past using (id)
     where r.reported_id = p_target and r.status = 'received' and r.counts and not r.spent and not r.hid
       and not past.unfounded
       -- Someone hidden or removed since then cannot hide others, with or without their old account.
       and not exists (select 1 from public.profiles p where p.id = r.reporter_id
                        and p.status in ('under_review', 'suspended', 'banned'))
       and (exists (select 1 from public.profiles p where p.id = r.reporter_id)
            or not exists (select 1 from private.email_flags f where f.email_hash = r.who and f.flag <> 'underage'))
  )
  select coalesce(array_agg(id) filter (where alone),
                  case when least(count(distinct who) filter (where voice), count(distinct reporter_id) filter (where voice)) >= 3 then array_agg(id) filter (where voice) end)
    into v_ids from valid;
  if v_ids is null then return; end if;

  update public.profiles set status = 'under_review' where id = p_target and status = 'active';
  -- Recorded now, so it holds however the account is later removed. A decision clears it.
  if found then
    update public.reports set hid = true where id = any (v_ids);
    insert into private.email_flags (email_hash, flag, about)
    select private.email_hash(email), 'under_review', id from auth.users where id = p_target
    on conflict (email_hash) do nothing;
  end if;
end $$;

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
  v_waiting boolean;
  v_hash text := (select private.email_hash(email) from auth.users where id = private.uid());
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
  -- A report is always recorded for a moderator. It cannot hide anyone if the reporter is not in good standing.
  -- Being blocked by the reported person changes nothing: an abuser must not be able to buy that.
  v_counts := (select status from public.profiles where id = v_uid) = 'active';
  v_waiting := (select status from public.profiles where id = v_uid) = 'under_review';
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
                          -- The latest 30, and whatever the filter flagged, so filler cannot push it out.
                          order by (msg.flagged and msg.sender_id = p_reported_id
                                    and msg.id in (select f.id from public.messages f
                                                    where f.match_id = msg.match_id and f.flagged and f.sender_id = p_reported_id
                                                    order by f.created_at desc limit 10)) desc,
                                   msg.created_at desc limit 30) x))
    into v_snapshot
    from public.profiles p where p.id = p_reported_id;

  select id into v_report from public.reports
   where reporter_id = v_uid and reported_id = p_reported_id and reason = p_reason and status = 'received';
  if v_report is not null then
    -- Reporting again adds what has happened since. Earlier copies, and the photos they name, are kept.
    update public.reports
       set details = left(btrim(details || E'\n' || coalesce(p_details, ''), E'\n'), 1000),
           -- Something new was said, so it is a new voice again, whatever was decided before.
           counts = v_counts, waiting = v_waiting, spent = false
     where id = v_report;
    -- The whole text is kept here too, because the field above has a limit.
    if btrim(coalesce(p_details, '')) <> '' then
      v_snapshot := v_snapshot || jsonb_build_object('details', p_details);
    end if;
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
    insert into private.report_evidence (report_id, snapshot, delete_after, reported_hash, reporter_hash)
    values (v_report, v_snapshot, now() + interval '180 days',
            (select private.email_hash(email) from auth.users where id = p_reported_id), v_hash)
    on conflict (report_id) do update set snapshot = excluded.snapshot, delete_after = excluded.delete_after;
    perform private.hide_if_reported(p_reported_id);
    return private.ok();
  end if;

  if (select count(*) from public.reports
       where reporter_id = v_uid and created_at > now() - interval '24 hours') >= 10 then
    return private.err('rate_limited');
  end if;
  insert into public.reports (reporter_id, reported_id, context_type, context_id, reason, details, priority, counts, waiting)
  values (v_uid, p_reported_id, p_context_type, p_context_id, p_reason, coalesce(p_details, ''),
          case when v_urgent then 'urgent' else 'normal' end, v_counts, v_waiting)
  returning id into v_report;
  insert into private.report_evidence (report_id, snapshot, delete_after, reported_hash, reporter_hash)
  values (v_report, v_snapshot, now() + interval '180 days',
          (select private.email_hash(email) from auth.users where id = p_reported_id), v_hash);

  -- Hidden from everyone while a person looks. Their own screens do not change.
  perform private.hide_if_reported(p_reported_id);
  return private.ok();
end $$;

-- ---------------------------------------------------------------------------
-- Moderators
-- ---------------------------------------------------------------------------
-- Decisions are taken one at a time, so two moderators can neither contradict nor block each other.
create or replace function public.admin_resolve_report(p_id uuid, p_reason text, p_unfounded boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_target uuid;
  v_hash text;
begin
  if coalesce(btrim(p_reason), '') = '' then return private.err('reason_required'); end if;
  perform private.user_lock('moderation');
  select r.reported_id, e.reported_hash into v_target, v_hash
    from public.reports r left join private.report_evidence e on e.report_id = r.id where r.id = p_id;
  if v_target is null then return private.err('already_reviewed'); end if;
  perform private.user_lock('reported:' || v_target::text);
  -- Closing the last report must not leave the account hidden with nothing left to review.
  if exists (select 1 from public.reports r join public.profiles p on p.id = r.reported_id
              where r.id = p_id and r.status = 'received' and p.status = 'under_review'
                and not exists (select 1 from public.reports o
                                 where o.reported_id = r.reported_id and o.status = 'received' and o.id <> r.id)) then
    return private.err('decide_account_first');
  end if;
  update public.reports set status = 'reviewed', reviewed_at = now(), unfounded = unfounded or coalesce(p_unfounded, false)
   where id = p_id and status = 'received';
  if not found then return private.err('already_reviewed'); end if;
  if not exists (select 1 from public.profiles where id = v_target) then
    perform private.release_address(v_hash);
  end if;
  perform private.log_action(v_admin, v_target,
    case when p_unfounded then 'report_unfounded' else 'report_reviewed' end, p_reason);
  return private.ok();
end $$;

-- Someone is visible again: what they reported while hidden was only queued, or an abuser could silence them by
-- reporting first. Now it counts.
create function private.hear_again(p_user uuid) returns void
language plpgsql set search_path = '' as $$
declare v_other uuid;
begin
  if (select status from public.profiles where id = p_user) is distinct from 'active' then return; end if;
  update public.reports set counts = true, waiting = false where reporter_id = p_user and waiting;
  for v_other in select distinct reported_id from public.reports
                  where reporter_id = p_user and status = 'received' and not spent order by 1 loop
    perform private.hide_if_reported(v_other);
  end loop;
end $$;

-- An address stays under review only while some report about it is still open. When the last one about a deleted
-- account is closed, nobody signing up with it again may stay hidden with nothing left for anyone to look at.
create function private.release_address(p_hash text) returns void
language plpgsql set search_path = '' as $$
declare v_free uuid;
begin
  if p_hash is null or exists (select 1 from public.reports r join private.report_evidence e on e.report_id = r.id
                                where e.reported_hash = p_hash and r.status = 'received') then
    return;
  end if;
  delete from private.email_flags where email_hash = p_hash and flag = 'under_review';
  for v_free in
    update public.profiles p set status = 'active' from auth.users u
     where u.id = p.id and p.status = 'under_review' and private.email_hash(u.email) = p_hash returning p.id
  loop
    perform private.hear_again(v_free);
  end loop;
end $$;

create or replace function public.admin_user_action(p_user_id uuid, p_action text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_status text;
  v_was text;
  v_hash text;
  v_accounts uuid[] := array[p_user_id];
  v_other uuid;
begin
  if p_action is null or p_action not in ('suspend', 'ban', 'restore') then return private.err('invalid'); end if;
  if coalesce(btrim(p_reason), '') = '' then return private.err('reason_required'); end if;
  perform private.user_lock('moderation');
  -- A report this person is sending right now is either seen here, or sees what was decided.
  perform private.user_lock('report:' || p_user_id::text);
  perform private.user_lock('reported:' || p_user_id::text);

  select status into v_was from public.profiles where id = p_user_id;
  if v_was is not null then
    select private.email_hash(email) into v_hash from auth.users where id = p_user_id;
  else
    -- They deleted the account. The decision follows the address, and the account it has now.
    select e.reported_hash into v_hash from public.reports r join private.report_evidence e on e.report_id = r.id
     where r.reported_id = p_user_id and e.reported_hash is not null order by r.created_at desc limit 1;
    if v_hash is null then return private.err('unavailable'); end if;
    select coalesce(array_agg(p.id), '{}') into v_accounts
      from auth.users u join public.profiles p on p.id = u.id
     where private.email_hash(u.email) = v_hash
       and case when p_action = 'restore' then
             -- Only what this older account caused is undone, never a decision about the new one.
             (p.status = 'under_review' and not exists (select 1 from public.reports r
                                                         where r.reported_id = p.id and r.status = 'received'))
             or (p.status in ('suspended', 'banned')
                 and exists (select 1 from private.email_flags f where f.email_hash = v_hash and f.about = p_user_id))
           else p.status <> 'banned' end;
  end if;

  if p_action = 'restore' then
    update public.profiles p set status = case
        when not exists (select 1 from public.profile_private x where x.user_id = p.id and x.terms_accepted_at is not null)
          then 'onboarding'
        -- Somebody reported the account they have now, and nobody has looked at that yet.
        when v_was is null and exists (select 1 from public.reports r
                                        where r.reported_id = p.id and r.status = 'received' and not r.spent) then 'under_review'
        else 'active' end
     where p.id = any (v_accounts) returning status into v_status;
    -- What was held while they were hidden is delivered. Lifting a suspension or ban delivers nothing.
    if coalesce(v_was, 'under_review') = 'under_review' then
      update public.messages set held = false where sender_id = any (v_accounts) and held;
    end if;
    delete from private.email_flags where email_hash = v_hash and flag <> 'underage'
       and (v_was is not null or about = p_user_id or flag = 'under_review');
  else
    v_status := case p_action when 'suspend' then 'suspended' else 'banned' end;
    update public.profiles set status = v_status where id = any (v_accounts);
    update public.room_sessions set left_at = least(now(), expires_at) where user_id = any (v_accounts) and left_at is null;
    insert into private.email_flags as f (email_hash, flag, about) values (v_hash, v_status, p_user_id)
    on conflict (email_hash) do update set flag = excluded.flag,
         -- A decision already made about the account the address has now is not taken over by this older one.
         about = case when v_was is not null or f.flag = 'under_review' then excluded.about else f.about end
      where v_was is not null or f.flag <> 'banned';
  end if;
  update public.reports
     set spent = true, used_alone = used_alone or priority = 'urgent', used_voice = used_voice or hid
   where reported_id = p_user_id;

  if p_action = 'restore' then
    for v_other in select unnest(v_accounts) loop
      perform private.hear_again(v_other);
    end loop;
  end if;

  perform private.log_action(v_admin, p_user_id, p_action, p_reason);
  for v_other in select unnest(v_accounts) loop
    perform private.signal('user:' || v_other::text);
  end loop;
  return private.ok(jsonb_build_object('status', coalesce(v_status, 'deleted')));
end $$;

-- For a deleted account: which account the address has now, so nobody decides without knowing.
create or replace function public.admin_get_user(p_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if not exists (select 1 from public.profiles where id = p_user_id) then
    return jsonb_build_object('deleted', true,
      'now', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'first_name', p.first_name, 'status', p.status)), '[]'::jsonb)
                from auth.users u join public.profiles p on p.id = u.id
               where private.email_hash(u.email) in (
                 select e.reported_hash from public.reports r join private.report_evidence e on e.report_id = r.id
                  where r.reported_id = p_user_id)));
  end if;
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

-- ---------------------------------------------------------------------------
-- What a sender and the download may show: only what the app itself shows now
-- ---------------------------------------------------------------------------
create function private.open_match_between(a uuid, b uuid) returns uuid
language sql stable set search_path = '' as $$
  select m.id from public.matches m
   where m.user_a = least(a, b) and m.user_b = greatest(a, b) and private.is_open_match(m.id, a)
$$;

create or replace function public.get_sent_compliments()
returns table (id uuid, receiver_id uuid, receiver_name text, text text, state text, match_id uuid, this_event boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.receiver_id, c.receiver_name, c.template_text,
         -- An ended match looks like any other compliment: sent.
         case when c.status = 'matched' and o.match_id is not null then 'matched' else 'sent' end,
         case when c.status = 'matched' then o.match_id end,
         c.event_id is not distinct from (private.active_session(c.sender_id)).event_id and c.event_id is not null
    from public.compliments c
    left join lateral (select private.open_match_between(c.sender_id, c.receiver_id) as match_id) o on true
   where c.sender_id = private.uid()
     and not private.is_removed(c.sender_id)
     -- A day after the event only open chats are left, so an ended one must not stand out by staying.
     and (c.event_id is not null or o.match_id is not null)
   order by c.created_at desc
$$;

select cron.schedule('aura-old-compliments', '17 * * * *', $job$ select private.forget_old() $job$);
create function private.forget_old() returns void
language sql set search_path = '' as $$
  delete from public.compliments c using public.matches m
   where c.event_id is null and m.user_a = least(c.sender_id, c.receiver_id) and m.user_b = greatest(c.sender_id, c.receiver_id)
     and m.ended_at < now() - interval '30 days';
  -- A review that outlived its evidence has nothing left to decide on.
  delete from private.email_flags f
   where f.flag = 'under_review'
     and not exists (select 1 from private.report_evidence e where e.reported_hash = f.email_hash)
     and not exists (select 1 from auth.users u join public.profiles p on p.id = u.id where private.email_hash(u.email) = f.email_hash);
$$;

-- ---------------------------------------------------------------------------
-- A removed person's chat ends like any other: it can be reported for 30 days, and is then forgotten.
-- ---------------------------------------------------------------------------
alter table public.profiles add column removed_at timestamptz;
update public.profiles set removed_at = now() where status in ('suspended', 'banned');
create function private.remember_removal() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status not in ('suspended', 'banned') then new.removed_at := null;
  elsif old.status not in ('suspended', 'banned') then new.removed_at := now();
  end if;
  return new;
end $$;
create trigger aura_remember_removal before update of status on public.profiles
  for each row execute function private.remember_removal();

create or replace function public.get_past_matches()
returns table (match_id uuid, other_id uuid, first_name text)
language sql stable security definer set search_path = '' as $$
  select m.id, p.id, p.first_name
    from public.matches m
    join public.profiles p on p.id = case when m.user_a = private.uid() then m.user_b else m.user_a end
   where private.uid() in (m.user_a, m.user_b)
     and least(m.ended_at, p.removed_at) > now() - interval '30 days'
   order by least(m.ended_at, p.removed_at) desc
$$;

-- The sender could listen to the chat's channel, where a held message was the only one without a signal.
-- Now only the receiver's own channel is told, and a sender sees the same for both.
create or replace function private.signal(p_topic text) returns void
language plpgsql set search_path = '' as $$
begin
  if p_topic like 'match:%' then return; end if;
  perform realtime.send('{}'::jsonb, 'changed', p_topic, true);
exception when others then
  raise warning 'realtime signal failed';
end $$;

-- The download holds everything that is the person's own.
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
                  from public.compliments where sender_id = me.id
                   and (event_id is not null or private.open_match_between(sender_id, receiver_id) is not null)),
    'compliments_received', (select coalesce(jsonb_agg(jsonb_build_object('from', p.first_name,
                  'text', c.template_text, 'at', c.created_at) order by c.created_at), '[]'::jsonb)
                  from public.compliments c join public.profiles p on p.id = c.sender_id
                 where c.receiver_id = me.id
                   -- Only those the Inbox and the open chats show now. Listing the others would reveal a block,
                   -- a removal, or that the person downloading this has been reported.
                   and (c.id in (select i.id from public.get_inbox_compliments() i)
                        or (c.status = 'matched' and private.open_match_between(c.sender_id, c.receiver_id) is not null))),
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

-- Functions made here follow the same rule as the rest: nothing is callable unless it is on the list.
revoke execute on all functions in schema private from public, anon;
revoke execute on function private.hide_if_reported(uuid), private.open_match_between(uuid, uuid), private.remember_open(),
  private.release_address(text), private.hear_again(uuid), private.forget_old(), private.remember_removal()
  from authenticated, service_role;
