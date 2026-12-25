begin;
select tests.clean();
select plan(16);
create temp table ctx as select tests.member('Real') as r, tests.member('Demo') as d, tests.member('Fake') as f,
  tests.event() as e, tests.event() as demo;
grant select on ctx to authenticated;
update public.events set is_demo = true where id = (select demo from ctx);
insert into private.demo_accounts select d from ctx union all select f from ctx;
insert into private.app_settings values ('pilot_email_domain', 'vit.test') on conflict (key) do update set value = excluded.value;

-- A session that did not come from an emailed code can do nothing.
select set_config('request.jwt.claims', json_build_object('sub', (select r from ctx), 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'password')))::text, true);
select set_config('role', 'authenticated', true);
select throws_ok('select public.get_me()', '42501', 'not authenticated');
select throws_ok($$ select public.preview_event('ABCDEFGHJK') $$, '42501');
select is_empty('select id from public.messages');
select is(private.can_listen('user:' || (select r from ctx)), false);
select tests.logout();
select is((select encrypted_password from auth.users where id = (select r from ctx)) , '', 'passwords are never kept');
update auth.users set encrypted_password = 'hash' where id = (select r from ctx);
select is((select encrypted_password from auth.users where id = (select r from ctx)), '', 'nor added later');

-- The demo and the real world never touch.
create temp table codes as select tests.code(e) as real_code, tests.code(demo) as demo_code from ctx;
grant select on codes to authenticated;
select tests.login((select r from ctx));
select is(public.join_event((public.preview_event((select demo_code from codes))->>'ticket')::uuid, 'open', 'photo')->>'error',
  'unavailable', 'a real person cannot enter the demo');
select tests.login((select d from ctx));
select is(public.join_event((public.preview_event((select real_code from codes))->>'ticket')::uuid, 'open', 'photo')->>'error',
  'unavailable', 'the demo cannot enter a real event');
select is(public.join_event((public.preview_event((select demo_code from codes))->>'ticket')::uuid, 'open', 'photo')->>'ok',
  'true', 'the demo joins its own event without a college email');
select tests.logout();
select tests.enter((select r from ctx), (select demo from ctx));
select tests.enter((select f from ctx), (select demo from ctx));
select tests.login((select d from ctx));
select results_eq('select first_name from public.get_room_members((select demo from ctx))', array['Fake'],
  'even if a real session were in the demo, it stays invisible');
select is(public.send_compliment((select r from ctx), 1)->>'error', 'unavailable');

-- Crash reports keep no personal data.
select is(public.report_crash('android', '0.1.0', 'TypeError', E'RoomView\nCard a@b.com 98765')->>'ok', 'true');
select tests.logout();
select is((select place from private.crash_reports order by id desc limit 1), E'RoomView\nCardabcom', 'digits, spaces and symbols removed');
select hasnt_column('private', 'crash_reports', 'user_id', 'no user on a crash report');
select tests.login((select r from ctx));
select throws_ok('select * from public.admin_crashes()', '42501');
select throws_ok('select * from private.crash_reports', '42501');

select * from finish();
rollback;
