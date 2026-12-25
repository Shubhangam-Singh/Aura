-- Shared helpers, created once per test run. Local and CI only: never part of a migration.
create extension if not exists pgtap with schema extensions;
drop schema if exists tests cascade;
create schema tests;

create function tests.user(p_email text) returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', v, 'authenticated', 'authenticated', p_email, now(), now(), now());
  return v;
end $$;

-- An approved adult with an approved main photo.
create function tests.member(p_name text, p_gender text default 'woman',
                             p_show text[] default array['woman','man','nonbinary'],
                             p_domain text default 'college.test') returns uuid language plpgsql as $$
declare v uuid := tests.user(lower(p_name) || '-' || left(gen_random_uuid()::text, 8) || '@' || p_domain);
begin
  update public.profiles set first_name = p_name, vibe_tags = array['music','chai','film'], intent = 'open',
         status = 'active', verification_status = 'approved', bio = 'bio of ' || p_name where id = v;
  update public.profile_private set date_of_birth = date '2000-01-01', gender = p_gender, show_me = p_show,
         terms_version = '1', terms_accepted_at = now() where user_id = v;
  insert into public.profile_photos (user_id, storage_path, position, moderation_status)
  values (v, v::text || '/main.jpg', 1, 'approved'), (v, v::text || '/extra.jpg', 2, 'approved');
  return v;
end $$;

create function tests.event(p_capacity int default 500, p_domain text default null,
                            p_mode text default 'rotating') returns uuid language plpgsql as $$
declare v uuid;
begin
  insert into public.events (short_code, name, venue_label, starts_at, ends_at, status, capacity, join_mode, allowed_email_domain)
  values (private.code_from_bytes(extensions.gen_random_bytes(4), 4), 'Fest', 'Quad',
          now() - interval '1 hour', now() + interval '6 hours', 'live', p_capacity, p_mode, p_domain)
  returning id into v;
  insert into private.event_secrets (event_id) values (v);
  return v;
end $$;

create function tests.code(p_event uuid, p_window_offset int default 0) returns text language sql as $$
  select e.short_code || private.window_token(e.id, private.current_window() + p_window_offset)
    from public.events e where e.id = p_event
$$;

-- Puts someone straight into a room (the QR path has its own tests).
create function tests.enter(p_user uuid, p_event uuid, p_visibility text default 'open',
                            p_photo text default 'photo') returns void language plpgsql as $$
begin
  update public.room_sessions set left_at = now() where user_id = p_user and left_at is null;
  insert into public.room_sessions (event_id, user_id, expires_at, visibility, photo_mode)
  values (p_event, p_user, now() + interval '3 hours', p_visibility, p_photo);
end $$;

create function tests.login(p_user uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aal', p_aal,
                      'amr', json_build_array(json_build_object('method', 'otp')))::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create function tests.logout() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

create function tests.anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end $$;

-- Each file starts from an empty database inside its own transaction, and rolls back at the end.
-- So the files pass in any order, after the API tests, with or without the seed.
create function tests.clean() returns void language plpgsql as $$
begin
  delete from public.events;
  delete from auth.users;
  delete from public.reports;
  delete from private.email_flags;
  delete from private.app_settings;
  delete from private.rate_events;
  delete from private.crash_reports;
  delete from private.storage_deletions;
end $$;

grant usage on schema tests to anon, authenticated;
grant execute on all functions in schema tests to anon, authenticated;

begin;
select plan(1);
select has_schema('tests');
select * from finish();
rollback;
