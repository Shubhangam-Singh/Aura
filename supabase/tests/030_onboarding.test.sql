begin;
select tests.clean();
select plan(33);
create temp table ctx as select tests.user('kid@college.test') as kid, tests.user('new@college.test') as n,
  tests.member('Ravi', 'man') as r, tests.event() as e;
grant select on ctx to authenticated;

-- Under 18 is refused by the server, the block is kept and the date is not.
select tests.login((select kid from ctx));
select is(public.set_birth_date((current_date - interval '17 years')::date)->>'error', 'underage', 'under 18 refused');
select is(public.set_birth_date(date '1990-01-01')->>'error', 'underage', 'cannot retry with another date');
select is(public.update_profile(p_first_name => 'Kid')->>'error', 'underage', 'cannot continue');
select is(public.start_verification()->>'error', 'underage');
select is(public.complete_onboarding()->>'error', 'underage');
select tests.logout();
select is((select date_of_birth from public.profile_private where user_id = (select kid from ctx)), null, 'date not stored');
select ok(exists(select 1 from private.age_blocks where user_id = (select kid from ctx)), 'block stored');
delete from auth.users where id = (select kid from ctx);
create temp table again as select tests.user('kid@college.test') as id;
grant select on again to authenticated;
select tests.login((select id from again));
select is(public.set_birth_date(date '1990-01-01')->>'error', 'underage', 'same email is still blocked');

-- Birth date is write-once; status and verification are never writable.
select tests.login((select n from ctx));
select is(public.set_birth_date((current_date - interval '18 years')::date)->>'ok', 'true', 'exactly 18 allowed');
select is(public.set_birth_date(date '1990-01-01')->>'error', 'already_set');
select throws_ok('update public.profile_private set date_of_birth = ''1990-01-01''', '42501');
select throws_ok('update public.profiles set status = ''active''', '42501');
select throws_ok('update public.profiles set verification_status = ''approved''', '42501');
select throws_ok('insert into public.profile_photos (user_id, storage_path, position) values (auth.uid(), ''x'', 1)', '42501');
select throws_ok('select status from public.profiles', '42501');
select throws_ok('select public.service_add_photo(auth.uid(), ''x'', 1)', '42501');

select is(public.complete_onboarding()->>'error', 'incomplete', 'cannot skip steps');
select is(public.update_profile(p_first_name => 'Meera 98765 43210')->>'error', 'name_not_allowed', 'no phone numbers in names');
select is(public.update_profile(p_bio => 'call 9876543210')->>'error', 'bio_not_allowed');
select is(public.update_profile(p_bio => 'send nudes')->>'error', 'bio_not_allowed');
select is(public.update_profile(p_vibe_tags => array['music','music','film'])->>'error', 'invalid_tags');
select is(public.update_profile(p_vibe_tags => array['music','film','abs'])->>'error', 'invalid_tags', 'fixed list only');
select is(public.update_profile(p_first_name => 'Meera', p_vibe_tags => array['music','chai','film'], p_intent => 'open')->>'ok', 'true');
select is(public.set_preferences('woman', array['man'])->>'ok', 'true');
select is(public.accept_terms('1')->>'ok', 'true');
select tests.logout();
select public.service_add_photo((select n from ctx), 'n/1.jpg', 1);
select tests.login((select n from ctx));
create temp table v as select public.start_verification() as j;
select is((select j->>'ok' from v), 'true', 'selfie check can start');
select is(public.start_verification()->>'pose_code', (select j->>'pose_code' from v), 'pose cannot be rerolled');
select tests.logout();
select public.service_submit_selfie((select n from ctx), (select (j->>'id')::uuid from v), 'n/s.jpg');
select tests.login((select n from ctx));
select is(public.complete_onboarding()->>'ok', 'true', 'all steps done');
select is(public.get_me()->>'verification_status', 'pending');

-- Entry before approval is not allowed.
select tests.logout();
create temp table t as select tests.code((select e from ctx)) as c;
grant select on t to authenticated;
select tests.login((select n from ctx));
select is(public.join_event((public.preview_event((select c from t))->>'ticket')::uuid, 'open', 'photo')->>'error',
  'not_approved', 'cannot join before approval');

-- Preferences are locked in a room, and cannot be flipped repeatedly.
select tests.logout();
select tests.enter((select r from ctx), (select e from ctx));
select tests.login((select r from ctx));
select is(public.set_preferences('man', array['man'])->>'error', 'in_room', 'locked during a session');
select public.leave_event();
select is(public.set_preferences('man', array['man'])->>'ok', 'true', 'one change is fine');
select is(public.set_preferences('man', array['woman'])->>'error', 'changed_recently', 'a second change waits a day');

select * from finish();
rollback;
