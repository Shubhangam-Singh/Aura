begin;
select tests.clean();
select plan(9);
create temp table ctx as select tests.member('Asha') as a, tests.event() as e;
grant select on ctx to anon;
select tests.anon();

select throws_ok('select * from public.profiles', '42501');
select throws_ok('select * from public.profile_private', '42501');
select throws_ok('select * from public.messages', '42501');
select throws_ok('select * from public.events', '42501');
select throws_ok('select * from public.compliment_templates', '42501');
select throws_ok('select public.get_me()', '42501');
select throws_ok('select * from public.get_room_members(gen_random_uuid())', '42501');
select throws_ok($$ select public.preview_event('ABCDEFGHJK') $$, '42501');
select is_empty($$ select 1 from storage.objects $$, 'no storage objects are visible');

select * from finish();
rollback;
