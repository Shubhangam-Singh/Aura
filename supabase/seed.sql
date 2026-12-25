-- Local development only: one live event with 60 invented people, shown as auras.
-- No real people and no photos of real people.
do $$
declare
  v_event uuid;
  v_user uuid;
  v_names text[] := array['Riya','Kabir','Ananya','Arjun','Meera','Dev','Isha','Rohan','Tara','Nikhil',
                          'Sana','Vikram','Divya','Aditya','Kavya','Farhan','Pooja','Karthik','Neha','Imran'];
  v_tags text[] := array['music','dance','foodie','chai','gamer','bookish','sporty','artsy','techie','film','comedy','outdoors'];
begin
  insert into public.events (short_code, name, venue_label, starts_at, ends_at, status, capacity, allowed_email_domain)
  values ('SEED', 'Demo Fest', 'Main lawn', now() - interval '1 hour', now() + interval '12 hours', 'live', 500, 'college.test')
  returning id into v_event;
  insert into private.event_secrets (event_id) values (v_event);

  for i in 1..60 loop
    v_user := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change,
                            raw_app_meta_data, raw_user_meta_data)
    values ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated',
            'seed' || i || '@college.test', now(), now(), now(), '', '', '', '',
            '{"provider":"email","providers":["email"]}', '{}');
    update public.profiles set first_name = v_names[1 + (i - 1) % 20], intent = 'open', status = 'active',
           verification_status = 'approved',
           vibe_tags = array[v_tags[1 + i % 12], v_tags[1 + (i + 4) % 12], v_tags[1 + (i + 8) % 12]]
     where id = v_user;
    update public.profile_private set date_of_birth = date '2002-01-01' + i, gender = case when i % 2 = 0 then 'man' else 'woman' end,
           show_me = array['woman','man','nonbinary'], terms_version = '1', terms_accepted_at = now()
     where user_id = v_user;
    insert into public.profile_photos (user_id, storage_path, position, moderation_status)
    values (v_user, 'seed/' || i || '.jpg', 1, 'approved');
    insert into public.room_sessions (event_id, user_id, expires_at, visibility, photo_mode)
    values (v_event, v_user, now() + interval '12 hours', 'open', 'aura');
  end loop;
end $$;
