begin;
select tests.clean();
select plan(27);
create temp table ctx as select tests.member('Ana') as a, tests.member('Ben', 'man') as b,
  tests.member('Eve') as x, tests.event() as e;
grant select on ctx to authenticated;
select tests.enter(a, e), tests.enter(b, e), tests.enter(x, e) from ctx;
select tests.login((select a from ctx));
select public.send_compliment((select b from ctx), 1);
select tests.login((select b from ctx));
select public.send_compliment((select a from ctx), 2);
create temp table m as select match_id as id from public.get_matches();
grant select on m to authenticated;

select is(public.send_message((select id from m), '00000000-0000-0000-0000-000000000001', '  hi there  ')->>'ok', 'true');
select is(public.send_message((select id from m), '00000000-0000-0000-0000-000000000001', 'hi there')->>'ok', 'true', 'retry');
select is((select count(*)::int from public.messages), 1, 'retry creates no duplicate');
select is((select body from public.messages), 'hi there', 'trimmed');
select throws_ok('insert into public.messages (match_id, sender_id, client_id, body) values (gen_random_uuid(), auth.uid(), gen_random_uuid(), ''x'')', '42501');
select is(public.send_message((select id from m), gen_random_uuid(), '   ')->>'error', 'empty');
select is(public.send_message((select id from m), gen_random_uuid(), repeat('a', 501))->>'error', 'too_long');
select is(public.send_message((select id from m), gen_random_uuid(), 'i will kill you')->>'error', 'not_allowed', 'threats are refused visibly');
select is(public.send_message((select id from m), gen_random_uuid(), 'जान से मार दूंगा')->>'error', 'not_allowed', 'Hindi script too');
select is(public.send_message((select id from m), gen_random_uuid(), 'you look sexy')->>'ok', 'true', 'borderline is delivered');
select tests.logout();
select is((select count(*)::int from public.messages where flagged), 1, 'and flagged for review');

-- A third person.
select tests.login((select x from ctx));
select is_empty('select id from public.messages', 'a third person cannot read');
select is(public.send_message((select id from m), gen_random_uuid(), 'hello')->>'error', 'unavailable', 'or send');
select is(public.get_match_profile((select id from m)), null);
select is_empty('select * from public.get_matches()');
select is(public.unmatch((select id from m))->>'ok', 'true');
select tests.login((select a from ctx));
select is((select count(*)::int from public.get_matches()), 1, 'a stranger cannot end a match');
select ok(public.get_match_profile((select id from m)) ? 'bio', 'bio is visible after a match');
select is((select count(*)::int from public.authorize_media(array[(select b from ctx)::text || '/extra.jpg'])), 1,
  'extra photos after a match');

-- Unmatch hides it from both, keeps the messages for reports, and is permanent.
select is(public.unmatch((select id from m))->>'ok', 'true');
select tests.login((select b from ctx));
select is_empty('select id from public.messages', 'gone for the other person');
select is(public.send_message((select id from m), gen_random_uuid(), 'hello?')->>'error', 'unavailable');
select is((select first_name from public.get_past_matches()), 'Ana', 'can still be reported for 30 days');
select is(public.report_user((select a from ctx), 'harassment', 'chat')->>'ok', 'true');
select tests.logout();
select is((select jsonb_array_length(snapshot->'messages') from private.report_evidence), 2, 'evidence keeps the messages');
select is((select count(*)::int from public.messages), 2);
update public.matches set ended_at = now() - interval '31 days';
select private.run_maintenance();
select is((select count(*)::int from public.messages), 0, 'deleted after 30 days');

select * from finish();
rollback;
