begin;
select tests.clean();
select plan(43);
create temp table ctx as select
  tests.member('Ana') as a, tests.member('Ben', 'man') as b, tests.member('Cat') as c, tests.member('Dev', 'man') as d,
  tests.member('Mod') as admin, tests.member('Str') as stranger, tests.event() as e;
grant select on ctx to authenticated;
insert into private.admins select admin from ctx;
select tests.enter(a, e), tests.enter(b, e), tests.enter(c, e), tests.enter(d, e) from ctx;

-- Block works in both directions, everywhere.
select tests.login((select b from ctx));
select public.send_compliment((select a from ctx), 1);
select tests.login((select a from ctx));
create temp table inbox as select id from public.get_inbox_compliments();
grant select on inbox to authenticated;
select is(public.block_user((select b from ctx))->>'ok', 'true');
select is_empty('select * from public.get_inbox_compliments()', 'pending compliment cancelled');
select is(public.respond_to_compliment((select id from inbox), true)->>'error', 'unavailable');
select is_empty($$ select * from public.get_room_members((select e from ctx)) where first_name = 'Ben' $$);
select is_empty($$ select * from public.authorize_media(array[(select b from ctx)::text || '/main.jpg']) $$);
select is(public.send_compliment((select b from ctx), 1)->>'error', 'unavailable');
select is((select first_name from public.get_blocked()), 'Ben');
select tests.login((select b from ctx));
select is_empty($$ select * from public.get_room_members((select e from ctx)) where first_name = 'Ana' $$, 'other direction');
select is_empty($$ select * from public.authorize_media(array[(select a from ctx)::text || '/main.jpg']) $$);
select is_empty('select * from public.blocks', 'the blocked person cannot see the block');

-- Reports.
select tests.login((select stranger from ctx));
select is(public.report_user((select a from ctx), 'threats')->>'error', 'unavailable', 'cannot report someone never encountered');
select tests.login((select a from ctx));
select is(public.report_user((select c from ctx), 'harassment', p_details => 'x')->>'ok', 'true');
select is(public.report_user((select c from ctx), 'harassment')->>'ok', 'true', 'repeat is accepted quietly');
select is((select count(*)::int from public.get_my_reports()), 1);
select is((select status from public.get_my_reports()), 'received');
select tests.logout();
select is((select status from public.profiles where id = (select c from ctx)), 'active', 'one normal report changes nothing');
select tests.login((select b from ctx));
select public.report_user((select c from ctx), 'spam_scam');
select tests.login((select d from ctx));
select public.report_user((select c from ctx), 'other');
select tests.logout();
select is((select status from public.profiles where id = (select c from ctx)), 'under_review', 'three people move it to review');
select tests.login((select c from ctx));
select is(public.get_me()->>'state', 'active', 'nothing tells the reported person');
select tests.login((select a from ctx));
select is(public.report_user((select d from ctx), 'under_18')->>'ok', 'true');
select tests.logout();
select is((select status from public.profiles where id = (select d from ctx)), 'under_review', 'urgent hides at once');
select is((select priority from public.reports where reason = 'under_18'), 'urgent');

-- Admin access needs the allowlist and MFA, checked on the server.
select tests.login((select a from ctx), 'aal2');
select throws_ok('select public.admin_counts()', '42501', 'admin access required', 'not on the list');
select throws_ok('select * from public.admin_report_queue()', '42501');
select throws_ok($$ select public.admin_user_action(auth.uid(), 'ban', 'x') $$, '42501');
select throws_ok('select * from private.admins', '42501');
select tests.login((select admin from ctx), 'aal1');
select throws_ok('select public.admin_counts()', '42501', 'admin access required', 'no MFA');
select tests.login((select admin from ctx), 'aal2');
select is((public.admin_counts()->>'urgent')::int, 1);
select is((select reason from public.admin_report_queue() limit 1), 'under_18', 'urgent first');
select ok(not (public.admin_get_user((select d from ctx))::text ~ '2000-01-01|gender|show_me'), 'no birth date or preferences');
select is(public.admin_user_action((select d from ctx), 'ban', '')->>'error', 'reason_required');
select is(public.admin_user_action((select d from ctx), 'ban', 'under age')->>'ok', 'true');
select is(public.admin_reveal_private((select b from ctx), gen_random_uuid(), 'x')->>'error', 'report_required');
select tests.logout();
select throws_ok('update private.moderation_actions set reason = ''edited''', 'P0001', 'moderation log is append-only');
select throws_ok('delete from private.moderation_actions', 'P0001');

-- Data download never reveals a pass or a block.
select tests.login((select b from ctx));
select is((select public.export_my_data()->'compliments_sent'->0->>'status'), 'Sent');
select ok(not (public.export_my_data()::text ~* 'cancelled|passed|under_review'), 'export shows nothing about being blocked');

-- A banned email stays banned after deleting and signing up again.
select tests.logout();
create temp table mail as select email from auth.users where id = (select d from ctx);
grant select on mail to authenticated;
select tests.login((select d from ctx));
select is(public.delete_my_account()->>'ok', 'true');
select tests.logout();
delete from auth.users where id = (select d from ctx);
create temp table back as select tests.user((select email from mail)) as id;
select is((select status from public.profiles where id = (select id from back)), 'banned', 'ban survives a new account');

-- Deleting removes everything except report evidence, and queues the files.
select tests.login((select b from ctx));
select public.delete_my_account();
select tests.logout();
select is((select count(*)::int from public.profiles where id = (select b from ctx)), 0);
select is((select count(*)::int from public.compliments where sender_id = (select b from ctx) or receiver_id = (select b from ctx)), 0);
select is((select count(*)::int from public.room_sessions where user_id = (select b from ctx)), 0);
select is((select count(*)::int from private.storage_deletions where path like (select b from ctx)::text || '/%'), 2, 'photos queued');
select ok((select count(*) from private.report_evidence) > 0, 'evidence is kept');

select * from finish();
rollback;
