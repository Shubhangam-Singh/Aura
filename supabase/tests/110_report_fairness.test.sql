-- Attacks on reporting found in review. Each block is one attack.
begin;
select tests.clean();
select plan(29);
create temp table ctx as select tests.member('V') as v, tests.member('X') as x, tests.member('A') as a, tests.member('B') as b,
  tests.member('C') as c, tests.member('D') as d, tests.member('Mod') as admin, tests.event() as ev;
grant select on ctx to authenticated;
insert into private.admins select admin from ctx;
select tests.enter(u, ev) from ctx, unnest(array[v,x,a,b,c,d]) u;
-- Everyone came an hour ago: inside one test the clock stands still.
update public.room_sessions set joined_at = now() - interval '1 hour', open_from = now() - interval '1 hour';
create function pg_temp.id(n text) returns uuid language sql security definer as $$ select (to_jsonb(ctx)->>n)::uuid from ctx $$;
create function pg_temp.status(n text) returns text language sql security definer as $$ select status from public.profiles where id = pg_temp.id(n) $$;
create function pg_temp.report(who text, about text, why text, more text default '') returns text language plpgsql as $$
begin
  perform tests.login(pg_temp.id(who));
  return public.report_user(pg_temp.id(about), why, p_details => more)->>'ok';
end $$;
create function pg_temp.act(about text, what text) returns text language plpgsql as $$
begin
  perform tests.login(pg_temp.id('admin'), 'aal2');
  return public.admin_user_action(pg_temp.id(about), what, 'test')->>'ok';
end $$;
create function pg_temp.close(who text, about text, bad boolean) returns text language plpgsql as $$
declare v uuid;
begin
  perform tests.logout();
  select id into v from public.reports where reporter_id = pg_temp.id(who) and reported_id = pg_temp.id(about) and status = 'received';
  perform tests.login(pg_temp.id('admin'), 'aal2');
  return coalesce(public.admin_resolve_report(v, 'test', bad)->>'error', 'closed');
end $$;
create function pg_temp.reset() returns void language plpgsql as $$
begin
  perform tests.logout();
  delete from public.reports; delete from private.email_flags;
  update public.profiles set status = 'active';
  update public.room_sessions set left_at = null, visibility = 'open';
end $$;
grant execute on all functions in schema pg_temp to authenticated;

-- 1. An abuser reports first. The victim's own report must still work, at the latest when they are restored.
select pg_temp.report('x', 'v', 'under_18');
select pg_temp.report('v', 'x', 'threats');
select is(pg_temp.status('x'), 'active', 'a hidden reporter hides nobody by themselves');
select pg_temp.act('v', 'restore');
select is(pg_temp.status('x'), 'under_review', 'their report takes effect when they are restored');
select pg_temp.reset();
select pg_temp.report('v', 'x', 'harassment');
select pg_temp.report('a', 'x', 'under_18');
select pg_temp.act('x', 'restore');
select is(pg_temp.status('x'), 'active');
select pg_temp.report('v', 'x', 'threats');
select is(pg_temp.status('x'), 'under_review', 'a restore does not silence a reporter nobody judged');
select tests.logout();
select is((select count(*)::int from public.reports where reporter_id = pg_temp.id('v') and unfounded), 0);

-- A report made while banned never starts to count, whatever happens to the reporter later.
select pg_temp.reset();
update public.profiles set status = 'banned' where id = pg_temp.id('x');
select pg_temp.report('x', 'v', 'under_18');
select pg_temp.act('x', 'restore');
select pg_temp.report('a', 'x', 'under_18');
select pg_temp.act('x', 'restore');
select is(pg_temp.status('v'), 'active');

-- 2. Switching to Quiet does not make someone impossible to report, but a person never Open stays unreachable.
select pg_temp.reset();
select tests.login(pg_temp.id('x'));
select public.update_session('quiet', 'photo');
select is(pg_temp.report('v', 'x', 'other'), 'true', 'seen while Open');
select tests.logout();
update public.room_sessions set visibility = 'quiet', open_from = null, open_until = null where user_id = pg_temp.id('b');
select tests.login(pg_temp.id('v'));
select is(public.report_user(pg_temp.id('b'), 'other')->>'error', 'unavailable', 'never Open, never seen');
select tests.logout();
update public.room_sessions set open_from = joined_at - interval '2 hours', open_until = joined_at - interval '1 hour' where user_id = pg_temp.id('b');
select tests.login(pg_temp.id('v'));
select is(public.report_user(pg_temp.id('b'), 'other')->>'error', 'unavailable', 'Open only before I came');
select tests.logout();
update public.room_sessions set visibility = 'open', open_until = null;

-- 4. After a suspension is lifted, the old reports do not count again.
select pg_temp.reset();
select pg_temp.report('a', 'v', 'other'); select pg_temp.report('b', 'v', 'other'); select pg_temp.report('c', 'v', 'other');
select pg_temp.act('v', 'suspend'); select pg_temp.act('v', 'restore');
select pg_temp.report('d', 'v', 'other');
select is(pg_temp.status('v'), 'active', 'one report after an appeal does not hide again');
select tests.logout();
select is((select count(*)::int from public.reports where reported_id = pg_temp.id('v') and unfounded), 0, 'an appeal judges no report');

-- 5. Closing the false report before restoring does not leave its reporter able to do it again.
select pg_temp.reset();
select pg_temp.report('x', 'v', 'under_18'); select pg_temp.report('a', 'v', 'other');
select is(pg_temp.close('x', 'v', false), 'closed');
select pg_temp.act('v', 'restore');
select pg_temp.report('x', 'v', 'threats');
select is(pg_temp.status('v'), 'active', 'the same reporter cannot hide them alone again');
select pg_temp.report('a', 'v', 'threats');
select is(pg_temp.status('v'), 'under_review', 'someone nobody judged still can');

-- 8. Deleting the account neither escapes a moderator nor traps an innocent person.
select pg_temp.reset();
create temp table mail as select email from auth.users where id = pg_temp.id('v');
select pg_temp.report('a', 'v', 'other');
select tests.login(pg_temp.id('v')); select public.delete_my_account(); select tests.logout();
delete from auth.users where id = pg_temp.id('v');
select is(pg_temp.act('v', 'ban'), 'true', 'a deleted account can be banned');
select tests.logout();
create temp table again as select tests.user((select email from mail)) as id;
select is((select status from public.profiles where id = (select id from again)), 'banned');
select is(pg_temp.act('v', 'restore'), 'true', 'and the ban lifted');
select tests.logout();
select is((select status from public.profiles where id = (select id from again)), 'onboarding', 'on the account the address has now');
create temp table mailx as select email from auth.users where id = pg_temp.id('x');
select pg_temp.report('a', 'x', 'under_18');
select tests.login(pg_temp.id('x')); select public.delete_my_account(); select tests.logout();
delete from auth.users where id = pg_temp.id('x');
select is((select count(*)::int from private.email_flags where flag = 'under_review'), 1);
select is(pg_temp.close('a', 'x', true), 'closed');
select tests.logout();
select is((select count(*)::int from private.email_flags where flag = 'under_review'), 0, 'an unfounded report frees the address');

-- 10. Reports by people who were since banned stop counting.
select pg_temp.reset();
select pg_temp.report('a', 'd', 'other'); select pg_temp.report('b', 'd', 'other');
select pg_temp.act('a', 'ban'); select pg_temp.act('b', 'ban');
select pg_temp.report('c', 'd', 'other');
select is(pg_temp.status('d'), 'active', 'banned reporters do not add up');

-- 14. A judged reporter with a new account is not a new voice.
select pg_temp.reset();
create temp table maila as select email from auth.users where id = pg_temp.id('a');
select pg_temp.report('a', 'd', 'under_18'); select pg_temp.act('d', 'restore');
select tests.login(pg_temp.id('a')); select public.delete_my_account(); select tests.logout();
delete from auth.users where id = pg_temp.id('a');
update ctx set a = tests.member('A2'); update auth.users set email = (select email from maila) where id = pg_temp.id('a');
select tests.enter(pg_temp.id('a'), ev) from ctx;
select is(pg_temp.report('a', 'd', 'under_18'), 'true');
select is(pg_temp.status('d'), 'active', 'the new account cannot hide them either');

select is_empty($$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'execute') $$, 'no private function is open to everyone');

-- 9, 15, 16. Evidence.
select pg_temp.reset();
insert into public.matches (id, user_a, user_b, compliment_text, compliment_from)
select '00000000-0000-0000-0000-0000000000aa', least(c, d), greatest(c, d), 'hi', c from ctx;
insert into public.messages (match_id, sender_id, client_id, body, flagged, created_at)
select '00000000-0000-0000-0000-0000000000aa', pg_temp.id('d'), gen_random_uuid(), case when n = 0 then 'the threat' else 'filler ' || n end, n = 0,
       now() - interval '1 hour' + n * interval '1 second' from generate_series(0, 45) n;
select pg_temp.report('c', 'd', 'harassment', repeat('a', 1000));
select tests.logout();
select ok((select snapshot::text like '%the threat%' from private.report_evidence), 'filler does not push out a flagged message');
select is((select jsonb_array_length(snapshot->'messages') from private.report_evidence), 30, 'still 30 at most');
select pg_temp.report('c', 'd', 'harassment', 'second story');
select tests.logout();
select is((select snapshot->>'details' from private.report_evidence), 'second story', 'nothing said in a second report is lost');
delete from private.report_evidence;
select pg_temp.report('c', 'd', 'harassment', 'third story');
select tests.logout();
select is((select snapshot->>'details' from private.report_evidence), 'third story', 'expired evidence is taken afresh');

select * from finish();
rollback;
