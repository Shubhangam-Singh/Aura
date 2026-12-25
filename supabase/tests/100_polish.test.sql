begin;
select tests.clean();
select plan(7);
create temp table ctx as select tests.member('Tara') as t, tests.member('A') as a, tests.member('B') as b,
  tests.member('C') as c, tests.member('D') as d, tests.member('E') as e, tests.member('F') as f,
  tests.member('Mod') as admin, tests.event() as ev;
grant select on ctx to authenticated;
insert into private.admins select admin from ctx;
select tests.enter(x, ev) from ctx, unnest(array[t,a,b,c,d,e,f]) x;
create function pg_temp.status(u uuid) returns text language sql security definer as $$ select status from public.profiles where id = u $$;
grant execute on function pg_temp.status(uuid) to authenticated;

-- Three ordinary reports hide an account; a restore must really give a fresh start.
select tests.login((select a from ctx)); select public.report_user((select t from ctx), 'other');
select tests.login((select b from ctx)); select public.report_user((select t from ctx), 'other');
select tests.login((select c from ctx)); select public.report_user((select t from ctx), 'other');
select is(pg_temp.status((select t from ctx)), 'under_review', 'three people hide an account');
select tests.login((select admin from ctx), 'aal2');
select public.admin_user_action((select t from ctx), 'restore', 'nothing found');
select tests.login((select d from ctx));
select is(public.report_user((select t from ctx), 'other')->>'ok', 'true');
select is(pg_temp.status((select t from ctx)), 'active', 'one more ordinary report does not hide them again');
select tests.login((select a from ctx)); select public.report_user((select t from ctx), 'spam_scam');
select is(pg_temp.status((select t from ctx)), 'active', 'nor does one of the first three');
select tests.login((select e from ctx)); select public.report_user((select t from ctx), 'other');
select tests.login((select f from ctx)); select public.report_user((select t from ctx), 'other');
select is(pg_temp.status((select t from ctx)), 'under_review', 'three new people still do');

-- The export holds everything that is the person's own, and still reveals no ending.
select tests.logout();
insert into public.push_tokens (user_id, token, platform) select a, 'ExponentPushToken[secret]', 'android' from ctx;
insert into public.matches (user_a, user_b, compliment_text, compliment_from) select least(a, b), greatest(a, b), 'open one', a from ctx;
insert into public.matches (user_a, user_b, compliment_text, compliment_from, ended_at) select least(a, c), greatest(a, c), 'ended one', a, now() from ctx;
select tests.login((select a from ctx));
select is(public.export_my_data()->'matches', '[{"with": "B", "compliment": "open one"}]'::jsonb, 'current matches only');
select is(public.export_my_data()->'notifications', '["android"]'::jsonb, 'devices, without the token');

select * from finish();
rollback;
