-- Store review demo. Demo accounts and demo events never meet real ones.
--
-- 1. In the Supabase dashboard, Authentication > Users > Add user:
--    email demo@review.invalid, a long random password, "Auto confirm user" on.
-- 2. Run this whole file in the SQL editor.
-- 3. The last result is the code for the sample QR: aura://join?code=<code>
-- 4. Give reviewers the email, the password and the QR. Run review-demo-off.sql when review ends.
begin;
do $$
declare
  v_reviewer uuid;
  v_event uuid;
  v_user uuid;
  v_token text := private.code_from_bytes(extensions.gen_random_bytes(16), 16);
  v_names text[] := array['Riya','Kabir','Ananya','Arjun','Meera','Dev','Isha','Rohan','Tara','Nikhil','Sana','Vikram'];
  v_tags text[] := array['music','dance','foodie','chai','gamer','bookish','sporty','artsy','techie','film','comedy','outdoors'];
begin
  select id into v_reviewer from auth.users where email = 'demo@review.invalid';
  if v_reviewer is null then raise exception 'Create demo@review.invalid first (step 1).'; end if;

  insert into public.events (short_code, name, venue_label, starts_at, ends_at, status, join_mode, is_demo)
  values (private.code_from_bytes(extensions.gen_random_bytes(4), 4), 'Review Demo', 'Sample venue',
          now() - interval '1 hour', now() + interval '60 days', 'live', 'poster', true)
  returning id into v_event;
  insert into private.event_secrets (event_id, poster_token_hash)
  values (v_event, encode(extensions.digest(v_token, 'sha256'), 'hex'));

  for i in 0..12 loop
    if i = 0 then
      v_user := v_reviewer;
    else
      v_user := gen_random_uuid();
      insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at,
                              confirmation_token, recovery_token, email_change_token_new, email_change,
                              raw_app_meta_data, raw_user_meta_data)
      values ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated',
              'demo-person-' || i || '@review.invalid', now(), now(), now(), '', '', '', '',
              '{"provider":"email","providers":["email"]}', '{}');
    end if;
    insert into private.demo_accounts (user_id) values (v_user) on conflict do nothing;
    update public.profiles set first_name = case when i = 0 then 'Reviewer' else v_names[i] end, intent = 'open',
           status = 'active', verification_status = 'approved',
           vibe_tags = array[v_tags[1 + i % 12], v_tags[1 + (i + 4) % 12], v_tags[1 + (i + 8) % 12]]
     where id = v_user;
    update public.profile_private set date_of_birth = coalesce(date_of_birth, date '2000-01-01'),
           gender = case when i % 2 = 0 then 'man' else 'woman' end, show_me = array['woman','man','nonbinary'],
           terms_version = '1', terms_accepted_at = now()
     where user_id = v_user;
    insert into public.profile_photos (user_id, storage_path, position, moderation_status)
    select v_user, 'demo/' || v_user::text || '.jpg', 1, 'approved'
     where not exists (select 1 from public.profile_photos where user_id = v_user and position = 1);
    if i > 0 then
      insert into public.room_sessions (event_id, user_id, expires_at, visibility, photo_mode)
      values (v_event, v_user, now() + interval '60 days', 'open', 'aura');
    end if;
  end loop;
  -- One compliment waiting, so a reviewer can reach accept, chat, block and report.
  insert into public.compliments (event_id, sender_id, receiver_id, receiver_name, template_id, template_text, expires_at)
  select v_event, s.user_id, v_reviewer, 'Reviewer', t.id, t.text, now() + interval '60 days'
    from (select user_id from public.room_sessions where event_id = v_event limit 1) s,
         (select id, text from public.compliment_templates where active order by id limit 1) t;
  perform set_config('aura.demo_code', (select short_code from public.events where id = v_event) || v_token, true);
end $$;
select current_setting('aura.demo_code') as sample_qr_code;
commit;
