begin;
select tests.clean();
select plan(30);
create temp table ctx as select
  tests.member('Sam', 'man') as s,
  tests.member('P1') as p1, tests.member('P2') as p2, tests.member('P3') as p3, tests.member('P4') as p4,
  tests.member('P5') as p5, tests.member('P6') as p6, tests.event() as e;
grant select on ctx to authenticated;
select tests.enter(x, e) from ctx, unnest(array[s,p1,p2,p3,p4,p5,p6]) x;

select tests.login((select s from ctx));
select is(public.send_compliment(p1, 1)->>'ok', 'true') from ctx;
select is(public.send_compliment(p1, 2)->>'error', 'already_sent', 'one per person per event') from ctx;
select is(public.send_compliment(p2, 1)->>'ok', 'true') from ctx;
select is(public.send_compliment(p3, 1)->>'ok', 'true') from ctx;
select is(public.send_compliment(p4, 1)->>'ok', 'true') from ctx;
select is((public.send_compliment(p5, 1)->>'hour_left')::int, 0, 'fifth uses up the hour') from ctx;
select is(public.send_compliment(p6, 1)->>'error', 'hour_limit', 'sixth in an hour fails') from ctx;
select ok((public.get_compliment_allowance()->>'next_at') is not null, 'says when the next one unlocks');
select is(public.send_compliment(s, 1)->>'error', 'hour_limit') from ctx;
select throws_ok('select * from public.compliments', '42501');

-- Pass, expire, block, leave: four different fates, one look for the sender.
create function pg_temp.sent_view() returns jsonb language sql as $$
  select jsonb_object_agg(receiver_name, jsonb_build_object('state', state, 'match', match_id))
    from public.get_sent_compliments()
$$;
grant execute on function pg_temp.sent_view() to authenticated;
create temp table before_view as select pg_temp.sent_view() as v;
grant select on before_view to authenticated;

select tests.login((select p1 from ctx));
select is(public.respond_to_compliment((select id from public.get_inbox_compliments()), false)->>'ok', 'true', 'pass');
select is_empty('select * from public.get_inbox_compliments()', 'passed leaves the inbox at once');
select tests.logout();
update public.compliments set expires_at = now() - interval '1 minute' where receiver_id = (select p2 from ctx);
select tests.login((select p2 from ctx));
select is_empty('select * from public.get_inbox_compliments()', 'expired leaves the inbox');
select tests.login((select p3 from ctx));
select is(public.block_user((select s from ctx))->>'ok', 'true');
select tests.login((select p4 from ctx));
select is(public.report_user((select s from ctx), 'harassment', p_block => true)->>'ok', 'true');

select tests.login((select s from ctx));
select is(pg_temp.sent_view(), (select v from before_view), 'sender cannot tell passed, expired, blocked, reported and pending apart');
select set_eq('select jsonb_object_keys(to_jsonb(x)) from public.get_sent_compliments() x',
  array['id','receiver_id','receiver_name','text','state','match_id','this_event'], 'no status or response time exposed');

-- Mutual compliments match automatically, and accepting is idempotent.
select tests.logout();
delete from public.compliments where sender_id = (select s from ctx) and receiver_id in (select p6 from ctx);
update public.compliments set created_at = now() - interval '2 hours' where sender_id = (select s from ctx);
select tests.login((select p6 from ctx));
select is(public.send_compliment((select s from ctx), 3)->>'matched', 'false');
select tests.login((select s from ctx));
select is(public.send_compliment((select p6 from ctx), 3)->>'matched', 'true', 'the second direction matches');
select is((select count(*)::int from public.get_matches()), 1);

select tests.login((select p5 from ctx));
create temp table c5 as select id from public.get_inbox_compliments();
grant select on c5 to authenticated;
select tests.login((select p1 from ctx));
select is(public.respond_to_compliment((select id from c5), true)->>'error', 'unavailable', 'only the receiver can respond');
select tests.logout();
-- The room has closed, the 24 hour window has not.
update public.room_sessions set left_at = now();
select tests.login((select p5 from ctx));
create temp table m5 as select public.respond_to_compliment((select id from c5), true) as j;
select is((select j->>'ok' from m5), 'true', 'accept works after the room closes');
select is(public.respond_to_compliment((select id from c5), true)->>'match_id', (select j->>'match_id' from m5), 'double tap: same match');
select is(public.respond_to_compliment((select id from c5), false)->>'error', 'unavailable');
select tests.logout();
select is((select count(*)::int from public.matches where user_a = least(s, p5) and user_b = greatest(s, p5)), 1) from ctx;

-- A pass cannot be turned into an accept, and the per event limit holds.
select tests.logout();
create temp table c1 as select id from public.compliments where receiver_id = (select p1 from ctx);
grant select on c1 to authenticated;
select tests.login((select p1 from ctx));
select is(public.respond_to_compliment((select id from c1), true)->>'error', 'unavailable', 'passed cannot be accepted');
select tests.logout();
select tests.enter(x, e) from ctx, unnest(array[s,p1,p2,p3,p4,p5,p6]) x;
insert into public.compliments (event_id, sender_id, receiver_id, receiver_name, template_id, template_text, created_at, expires_at)
select e, s, tests.member('X' || g), 'X', 1, 't', now() - interval '3 hours', now() + interval '1 hour'
  from ctx, generate_series(1, 9) g;
create temp table last as select tests.member('Last') as id;
grant select on last to authenticated;
select tests.enter(id, (select e from ctx)) from last;
select tests.login((select s from ctx));
select is(public.send_compliment((select id from last), 1)->>'error', 'event_limit', '15 per event');

-- Blocked and gone look the same to someone sending.
select is(public.send_compliment((select p3 from ctx), 1)->>'error', 'already_sent');
select tests.logout();
create temp table g as select tests.member('Gone') as gone, tests.member('Blocker') as blocker, tests.member('Newbie', 'man') as n;
grant select on g to authenticated;
select tests.enter(blocker, e), tests.enter(n, e) from g, ctx;
select tests.login((select blocker from g));
select public.block_user((select n from g));
select tests.login((select n from g));
select is(public.send_compliment((select blocker from g), 1), public.send_compliment((select gone from g), 1),
  'blocked and left give the identical answer');
select is(public.send_compliment((select blocker from g), 1)->>'error', 'unavailable');

select * from finish();
rollback;
