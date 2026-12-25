-- Findings of the final review.
begin;
select tests.clean();
select plan(28);
create temp table ctx as select tests.member('Vic') as v, tests.member('Bad', 'man') as bad, tests.member('Rep', 'man') as rep,
  tests.member('Mod') as admin, tests.event() as e;
grant select on ctx to authenticated;
insert into private.admins select admin from ctx;
select tests.enter(x, e) from ctx, unnest(array[v, bad, rep]) x;
create function pg_temp.status(u uuid) returns text language sql security definer as $$ select status from public.profiles where id = u $$;
grant execute on function pg_temp.status(uuid) to authenticated;

-- A banned person cannot hide anyone. Being blocked by someone does not stop a report working on them.
update public.profiles set status = 'banned' where id = (select bad from ctx);
select tests.login((select bad from ctx));
select is(public.report_user((select v from ctx), 'under_18')->>'ok', 'true', 'recorded');
select is(pg_temp.status((select v from ctx)), 'active', 'a banned account cannot hide its victim');
select is_empty('select * from public.get_sent_compliments()', 'and reads nothing');
select tests.login((select v from ctx));
select public.block_user((select rep from ctx));
select tests.login((select rep from ctx));
select is(public.report_user((select v from ctx), 'threats')->>'ok', 'true');
select is(pg_temp.status((select v from ctx)), 'under_review', 'blocking someone first does not protect you from their report');
select tests.logout();
select is((select count(*)::int from public.reports where reported_id = (select v from ctx) and not counts), 1, 'the banned one is queued, not counted');
update public.profiles set status = 'active' where id = (select v from ctx);
select tests.login((select admin from ctx), 'aal2');
select is((select count(*)::int from public.admin_report_queue() where reported_id = (select v from ctx)), 2, 'a moderator still sees them');

-- After a restore, the same reporter cannot hide them again alone.
select tests.login((select v from ctx));
select is(public.report_user((select bad from ctx), 'harassment')->>'ok', 'true');
select tests.logout();
update public.profiles set status = 'active' where id = (select bad from ctx);
select tests.login((select v from ctx));
select public.report_user((select bad from ctx), 'threats');
select is(pg_temp.status((select bad from ctx)), 'under_review', 'a first urgent report hides');
select tests.login((select admin from ctx), 'aal2');
select public.admin_user_action((select bad from ctx), 'restore', 'unfounded');
select public.admin_resolve_report(id, 'unfounded') from public.admin_report_queue() where reported_id = (select bad from ctx);
select tests.login((select v from ctx));
select is(public.report_user((select bad from ctx), 'threats')->>'ok', 'true');
select is(pg_temp.status((select bad from ctx)), 'active', 'the same reporter cannot re-hide');

-- Reporting again keeps the earlier copy and its photos.
select tests.logout();
update public.profiles set bio = 'ORIGINAL BIO' where id = (select bad from ctx);
delete from public.reports;
select tests.login((select v from ctx));
select public.report_user((select bad from ctx), 'fake_profile');
select tests.logout();
update public.profiles set bio = 'clean bio' where id = (select bad from ctx);
update public.profile_photos set storage_path = storage_path || '.new' where user_id = (select bad from ctx);
select tests.login((select v from ctx));
select public.report_user((select bad from ctx), 'fake_profile');
select tests.logout();
select ok((select snapshot::text like '%ORIGINAL BIO%' and snapshot::text like '%clean bio%' from private.report_evidence),
  'both versions are kept');
select ok((select snapshot->'profile'->'photo_paths' ? ((select bad from ctx)::text || '/main.jpg')
              and snapshot->'profile'->'photo_paths' ? ((select bad from ctx)::text || '/main.jpg.new') from private.report_evidence),
  'both photos stay protected');

-- A flagged account that signs up again looks ordinary until it has finished.
update public.profiles set status = 'under_review' where id = (select rep from ctx);
create temp table mail as select email from auth.users where id = (select rep from ctx);
-- The app's deletion removes the profile first, then the login.
delete from public.profiles where id = (select rep from ctx);
delete from auth.users where id = (select rep from ctx);
create temp table back as select tests.user((select email from mail)) as id;
grant select on back to authenticated;
select tests.login((select id from back));
select is(public.get_me()->>'state', 'onboarding', 'starts like anyone');
select is(public.update_profile(p_first_name => 'Rep', p_vibe_tags => array['music','chai','film'], p_intent => 'open')->>'ok', 'true');
select public.set_birth_date(date '2000-01-01');
select public.set_preferences('man', array['woman']);
select public.accept_terms('1');
select tests.logout();
select public.service_add_photo(id, id::text || '/1.jpg', 1) from back;
update public.profiles set verification_status = 'pending' where id = (select id from back);
select tests.login((select id from back));
select is(public.complete_onboarding()->>'ok', 'true', 'can finish');
select is(public.get_me()->>'state', 'active');
select tests.logout();
select is(pg_temp.status((select id from back)), 'under_review', 'and the review follows them');

-- Smaller ones.
insert into public.matches (user_a, user_b, compliment_text, compliment_from)
select least(v, id), greatest(v, id), 't', v from ctx, back;
insert into public.messages (match_id, sender_id, client_id, body, held)
select m.id, back.id, gen_random_uuid(), 'held one', true from public.matches m, back where back.id in (m.user_a, m.user_b);
select tests.login((select admin from ctx), 'aal2');
select public.admin_user_action((select id from back), 'restore', 'cleared');
select tests.logout();
select is((select held from public.messages where body = 'held one'), false, 'restore releases held messages');
create temp table far as select tests.member('Farah') as id;
grant select on far to authenticated;
select tests.login((select v from ctx));
select public.block_user((select id from far));
select ok(not (public.export_my_data()->>'blocked' like '%Farah%'), 'export names no stranger');
select tests.logout();
select is(private.check_text(E'send nu\u200Bdes'), 'block', 'hidden characters do not help');
select ok(private.has_phone_number('call ९८७६५४३२१०'), 'Devanagari digits');
select ok(private.has_phone_number('98765/43210'), 'slashes');
create temp table ghost as select tests.user('ghost@college.test') as id;
grant select on ghost to authenticated;
delete from public.profiles where id = (select id from ghost);
select tests.login((select id from ghost));
select is(public.get_me()->>'state', 'gone', 'a deleted account is told so');

-- The flag is written when the account is hidden, and cleared by a restore.
select tests.logout();
create temp table t as select tests.member('Tia') as id;
grant select on t to authenticated;
select tests.enter(id, (select e from ctx)) from t;
select tests.enter(v, e) from ctx;
delete from public.blocks;
select tests.login((select v from ctx));
select public.report_user((select id from t), 'threats');
select tests.logout();
select ok(exists(select 1 from private.email_flags f, auth.users u, t
                  where u.id = t.id and f.email_hash = private.email_hash(u.email) and f.flag = 'under_review'), 'flag recorded at once');
select tests.login((select admin from ctx), 'aal2');
select public.admin_user_action((select id from t), 'restore', 'fine');
select tests.logout();
select ok(not exists(select 1 from private.email_flags f, auth.users u, t
                      where u.id = t.id and f.email_hash = private.email_hash(u.email)), 'and cleared by a restore');

-- An upheld report does not use up the reporter's voice; restoring a suspension is not "unfounded".
select tests.logout();
delete from public.reports;
delete from public.blocks;
create temp table u as select tests.member('Uma') as id, tests.member('Zed', 'man') as z;
grant select on u to authenticated;
select tests.enter(x, (select e from ctx)) from u, unnest(array[id, z]) x;
-- The clock stands still inside a transaction, so give the visit some length.
update public.room_sessions set joined_at = now() - interval '1 hour' where user_id in (select id from u union all select z from u);
select tests.login((select id from u));
select public.report_user((select z from u), 'harassment');
select tests.login((select admin from ctx), 'aal2');
select is((select reported_status from public.admin_report_queue() where reported_id = (select z from u)), 'active',
  'the queue says whether they are hidden');
select public.admin_user_action((select z from u), 'suspend', 'upheld');
select public.admin_resolve_report(id, 'upheld') from public.admin_report_queue() where reported_id = (select z from u);
select public.admin_user_action((select z from u), 'restore', 'served');
select tests.login((select id from u));
select public.report_user((select z from u), 'threats');
select is(pg_temp.status((select z from u)), 'under_review', 'an upheld reporter can still hide them');

select * from finish();
rollback;
