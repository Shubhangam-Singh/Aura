-- Account, onboarding, photos and selfie check.

create function public.get_me() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  p public.profiles;
  pp public.profile_private;
  v public.verification_requests;
begin
  select * into p from public.profiles where id = v_uid;
  if p.id is null then return jsonb_build_object('id', v_uid, 'state', 'gone'); end if;
  select * into pp from public.profile_private where user_id = v_uid;
  select * into v from public.verification_requests
   where user_id = v_uid and status <> 'cancelled' order by created_at desc limit 1;

  return jsonb_build_object(
    'id', v_uid,
    -- A report is never announced: under review looks like any other day.
    'state', case p.status when 'under_review' then 'active' else p.status end,
    'underage', exists (select 1 from private.age_blocks where user_id = v_uid),
    'first_name', p.first_name,
    'bio', p.bio,
    'vibe_tags', to_jsonb(p.vibe_tags),
    'intent', p.intent,
    'has_birth_date', pp.date_of_birth is not null,
    'age', case when pp.date_of_birth is null then null else private.age_years(pp.date_of_birth) end,
    'gender', pp.gender,
    'show_me', to_jsonb(pp.show_me),
    'terms_version', pp.terms_version,
    'verification_status', p.verification_status,
    'verification_note', case when v.status = 'rejected' then v.reject_reason end,
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'path', storage_path, 'position', position,
                                          'status', moderation_status) order by position)
        from public.profile_photos where user_id = v_uid), '[]'::jsonb)
  );
end $$;

create function public.set_birth_date(p_date date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  perform private.user_lock('dob:' || v_uid::text);
  if exists (select 1 from private.age_blocks where user_id = v_uid) then
    return private.err('underage');
  end if;
  if exists (select 1 from public.profile_private where user_id = v_uid and date_of_birth is not null) then
    return private.err('already_set');
  end if;
  if p_date is null or p_date > current_date or p_date < date '1900-01-01' then
    return private.err('invalid');
  end if;
  if private.age_years(p_date) < 18 then
    -- Keep the block, not the date.
    insert into private.age_blocks (user_id) values (v_uid);
    insert into private.email_flags (email_hash, flag)
    select private.email_hash(email), 'underage' from auth.users where id = v_uid
    on conflict (email_hash) do nothing;
    return private.err('underage');
  end if;
  update public.profile_private set date_of_birth = p_date where user_id = v_uid;
  return private.ok();
end $$;

create function public.update_profile(
  p_first_name text default null,
  p_bio text default null,
  p_vibe_tags text[] default null,
  p_intent text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  v_name text := btrim(p_first_name);
  v_bio text := btrim(p_bio);
begin
  if exists (select 1 from private.age_blocks where user_id = v_uid) then
    return private.err('underage');
  end if;
  if v_name is not null
     and v_name is distinct from (select first_name from public.profiles where id = v_uid) then
    -- A reviewer checks the name with the selfie. After that it cannot be used to send messages.
    if exists (select 1 from public.profiles where id = v_uid
                and (status <> 'onboarding' or verification_status in ('pending', 'approved'))) then
      return private.err('name_locked');
    end if;
    if char_length(v_name) not between 1 and 30 then return private.err('invalid_name'); end if;
    -- Letters of any script, up to three words: no digits, symbols or emoji.
    if v_name ~ '[0-9!"#$%&()*+,/:;<=>?@\[\]\\^_`{|}~]'
       or v_name ~ '[\u200E-\u2BFF\U0001F000-\U0001FFFF]'
       or cardinality(regexp_split_to_array(v_name, '\s+')) > 3
       or private.check_text(v_name) <> 'ok' then
      return private.err('name_not_allowed');
    end if;
  end if;
  if v_bio is not null then
    if char_length(v_bio) > 120 then return private.err('bio_too_long'); end if;
    if private.check_text(v_bio) <> 'ok' or private.has_phone_number(v_bio) then
      return private.err('bio_not_allowed');
    end if;
  end if;
  if p_vibe_tags is not null and (
       cardinality(p_vibe_tags) <> 3
       or (select count(distinct t) from unnest(p_vibe_tags) t) <> 3
       or not p_vibe_tags <@ array['music','dance','foodie','chai','gamer','bookish',
                                   'sporty','artsy','techie','film','comedy','outdoors']) then
    return private.err('invalid_tags');
  end if;
  if p_intent is not null and p_intent not in ('dating', 'friends', 'open') then
    return private.err('invalid');
  end if;

  update public.profiles
     set first_name = coalesce(v_name, first_name),
         bio = coalesce(v_bio, bio),
         vibe_tags = coalesce(p_vibe_tags, vibe_tags),
         intent = coalesce(p_intent, intent)
   where id = v_uid;
  return private.ok();
end $$;

create function public.set_preferences(p_gender text, p_show_me text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  pp public.profile_private;
  v_status text;
begin
  -- Same lock as join_event, so preferences cannot change while joining.
  perform private.user_lock('session:' || v_uid::text);
  if exists (select 1 from private.age_blocks where user_id = v_uid) then
    return private.err('underage');
  end if;
  if p_gender is null or p_gender not in ('woman', 'man', 'nonbinary')
     or p_show_me is null or cardinality(p_show_me) = 0
     or not p_show_me <@ array['woman', 'man', 'nonbinary'] then
    return private.err('invalid');
  end if;
  if (private.active_session(v_uid)).id is not null then
    return private.err('in_room');
  end if;
  select * into pp from public.profile_private where user_id = v_uid;
  select status into v_status from public.profiles where id = v_uid;
  if pp.gender is not distinct from p_gender
     and pp.show_me <@ p_show_me and p_show_me <@ pp.show_me then
    return private.ok();
  end if;
  -- Stops probing who is in a room by flipping preferences back and forth.
  if v_status <> 'onboarding' and pp.preferences_changed_at > now() - interval '24 hours' then
    return private.err('changed_recently');
  end if;
  update public.profile_private
     set gender = p_gender, show_me = p_show_me,
         preferences_changed_at = case when v_status = 'onboarding' then null else now() end
   where user_id = v_uid;
  return private.ok();
end $$;

create function public.accept_terms(p_version text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.uid();
begin
  if p_version is null or char_length(p_version) not between 1 and 20 then
    return private.err('invalid');
  end if;
  update public.profile_private set terms_version = p_version, terms_accepted_at = now()
   where user_id = v_uid;
  return private.ok();
end $$;

create function public.complete_onboarding() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  p public.profiles;
  pp public.profile_private;
  v_missing text[] := '{}';
begin
  if exists (select 1 from private.age_blocks where user_id = v_uid) then
    return private.err('underage');
  end if;
  select * into p from public.profiles where id = v_uid for update;
  select * into pp from public.profile_private where user_id = v_uid;

  if pp.date_of_birth is null then v_missing := array_append(v_missing, 'birth_date'); end if;
  if p.first_name is null then v_missing := array_append(v_missing, 'name'); end if;
  if pp.gender is null or cardinality(pp.show_me) = 0 then v_missing := array_append(v_missing, 'preferences'); end if;
  if not exists (select 1 from public.profile_photos where user_id = v_uid and position = 1) then
    v_missing := array_append(v_missing, 'photo');
  end if;
  if cardinality(p.vibe_tags) <> 3 then v_missing := array_append(v_missing, 'tags'); end if;
  if p.intent is null then v_missing := array_append(v_missing, 'intent'); end if;
  if p.verification_status not in ('pending', 'approved') then v_missing := array_append(v_missing, 'selfie'); end if;
  if pp.terms_accepted_at is null then v_missing := array_append(v_missing, 'terms'); end if;

  if cardinality(v_missing) > 0 then
    return private.err('incomplete', jsonb_build_object('missing', to_jsonb(v_missing)));
  end if;
  update public.profiles set status = case
      when exists (select 1 from private.email_flags f, auth.users u
                    where u.id = v_uid and f.email_hash = private.email_hash(u.email) and f.flag = 'under_review')
      then 'under_review' else 'active' end
   where id = v_uid and status = 'onboarding';
  return private.ok();
end $$;

-- ---------------------------------------------------------------------------
-- Photos. Files are written only by the register-photo edge function, which strips
-- metadata first, so these two writes are not callable by the app.
-- ---------------------------------------------------------------------------
create function private.require_new_selfie(p_user uuid) returns void
language plpgsql set search_path = '' as $$
begin
  update public.verification_requests
     set status = 'cancelled', delete_after = now()
   where user_id = p_user and status in ('awaiting_upload', 'pending');
  update public.profiles set verification_status = 'none'
   where id = p_user and verification_status <> 'none';
  update public.room_sessions set left_at = now() where user_id = p_user and left_at is null;
end $$;

create function private.queue_photo_files(p_user uuid, p_position int) returns void
language sql set search_path = '' as $$
  insert into private.storage_deletions (bucket, path)
  select 'photos', f from public.profile_photos ph, unnest(array[ph.storage_path, ph.thumb_path]) f
   where ph.user_id = p_user and ph.position = p_position and f is not null
$$;

create function public.service_add_photo(p_user uuid, p_path text, p_position int, p_thumb text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
  v_position int;
  v_id uuid;
begin
  perform private.user_lock('photo:' || p_user::text);
  if exists (select 1 from private.age_blocks where user_id = p_user)
     or not exists (select 1 from public.profiles where id = p_user) then
    return private.err('unavailable');
  end if;
  if (select count(*) from private.rate_events
       where user_id = p_user and kind = 'photo' and created_at > now() - interval '1 day') >= 30 then
    return private.err('rate_limited');
  end if;
  insert into private.rate_events (user_id, kind) values (p_user, 'photo');
  select count(*) into v_count from public.profile_photos where user_id = p_user;
  v_position := least(greatest(coalesce(p_position, v_count + 1), 1), least(v_count + 1, 3));

  perform private.queue_photo_files(p_user, v_position);
  delete from public.profile_photos where user_id = p_user and position = v_position;

  insert into public.profile_photos (user_id, storage_path, thumb_path, position)
  values (p_user, p_path, p_thumb, v_position) returning id into v_id;

  if v_position = 1 and v_count > 0 then
    perform private.require_new_selfie(p_user);
  end if;
  return private.ok(jsonb_build_object('id', v_id, 'position', v_position));
end $$;

create function public.delete_photo(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  ph public.profile_photos;
begin
  perform private.user_lock('photo:' || v_uid::text);
  select * into ph from public.profile_photos where id = p_id and user_id = v_uid;
  if ph.id is null then return private.err('unavailable'); end if;
  if (select count(*) from public.profile_photos where user_id = v_uid) <= 1 then
    return private.err('last_photo');
  end if;
  perform private.queue_photo_files(v_uid, ph.position);
  delete from public.profile_photos where id = p_id;
  update public.profile_photos set position = position - 1
   where user_id = v_uid and position > ph.position;
  if ph.position = 1 then
    perform private.require_new_selfie(v_uid);
  end if;
  return private.ok();
end $$;

-- ---------------------------------------------------------------------------
-- Selfie check
-- ---------------------------------------------------------------------------
create function public.start_verification() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.uid();
  v public.verification_requests;
  v_poses text[] := array['left_cheek', 'thumbs_up', 'peace_sign', 'hand_on_head', 'cover_one_eye', 'touch_nose'];
begin
  perform private.user_lock('photo:' || v_uid::text);
  if exists (select 1 from private.age_blocks where user_id = v_uid) then
    return private.err('underage');
  end if;
  if not exists (select 1 from public.profile_photos where user_id = v_uid and position = 1) then
    return private.err('photo_first');
  end if;
  if (select verification_status from public.profiles where id = v_uid) in ('pending', 'approved') then
    return private.err('already_done');
  end if;
  -- Reuse the open request so a person cannot reroll until they get an easy pose.
  select * into v from public.verification_requests
   where user_id = v_uid and status = 'awaiting_upload' order by created_at desc limit 1;
  if v.id is null then
    if (select count(*) from public.verification_requests
         where user_id = v_uid and created_at > now() - interval '24 hours') >= 5 then
      return private.err('rate_limited');
    end if;
    insert into public.verification_requests (user_id, pose_code)
    values (v_uid, v_poses[1 + floor(random() * cardinality(v_poses))::int])
    returning * into v;
  end if;
  return private.ok(jsonb_build_object('id', v.id, 'pose_code', v.pose_code));
end $$;

create function public.service_submit_selfie(p_user uuid, p_request uuid, p_path text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.user_lock('photo:' || p_user::text);
  update public.verification_requests
     set status = 'pending', selfie_path = p_path
   where id = p_request and user_id = p_user and status = 'awaiting_upload';
  if not found then return private.err('unavailable'); end if;
  update public.profiles set verification_status = 'pending' where id = p_user;
  return private.ok();
end $$;
