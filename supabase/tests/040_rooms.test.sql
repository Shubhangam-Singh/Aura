begin;
select tests.clean();
select plan(32);
create temp table ctx as select
  tests.member('Asha', 'woman', array['man','woman']) as a,
  tests.member('Bela', 'woman') as b,
  tests.member('Quin', 'man', array['woman']) as q,
  tests.member('Manu', 'man', array['man']) as m,
  tests.member('Aura', 'woman') as aura,
  tests.member('Out', 'man', array['woman']) as outsider,
  tests.event() as e, tests.event() as other;
grant select on ctx to authenticated;
select tests.enter(a, e), tests.enter(b, e), tests.enter(q, e, 'quiet'), tests.enter(m, e), tests.enter(aura, e, 'open', 'aura') from ctx;

create function pg_temp.sees(p_viewer uuid, p_event uuid) returns text[] language plpgsql as $$
declare v text[];
begin
  perform tests.login(p_viewer);
  select coalesce(array_agg(first_name order by first_name), '{}') into v from public.get_room_members(p_event);
  perform tests.logout();
  return v;
end $$;

select is(pg_temp.sees(a, e), array['Aura','Bela'], 'only open people who fit both ways; quiet hidden') from ctx;
select is(pg_temp.sees(m, e), '{}'::text[], 'preferences must be mutual') from ctx;
select is(pg_temp.sees(outsider, e), '{}'::text[], 'an outsider cannot list a room') from ctx;
select is(pg_temp.sees(a, other), '{}'::text[], 'cannot list a different event') from ctx;
select is(pg_temp.sees(q, e), array['Asha','Aura','Bela'], 'a quiet person can browse') from ctx;

select tests.login((select a from ctx));
select set_eq('select * from (select jsonb_object_keys(to_jsonb(r)) from public.get_room_members((select e from ctx)) r limit 5) x',
  array['user_id','first_name','age','vibe_tags','photo_path'], 'no birth date, gender, preferences or times');
select is((select photo_path from public.get_room_members((select e from ctx)) where first_name = 'Aura'), null,
  'aura only hides the photo path');
select is_empty($$ select * from public.authorize_media(array[(select aura from ctx)::text || '/main.jpg']) $$,
  'aura only photo cannot be fetched by the room');
select is((select count(*)::int from public.authorize_media(array[(select b from ctx)::text || '/main.jpg'])), 1,
  'an open photo can be fetched');
select is_empty($$ select * from public.authorize_media(array[(select b from ctx)::text || '/extra.jpg']) $$,
  'extra photos only after a match');
select is_empty($$ select * from public.authorize_media(array[(select q from ctx)::text || '/main.jpg']) $$,
  'a hidden person''s photo cannot be fetched');
select is_empty($$ select id from public.profiles where id <> auth.uid() $$, 'cannot read other profiles directly');

-- A quiet person becomes visible only to someone they compliment.
select tests.login((select q from ctx));
select is(public.send_compliment((select a from ctx), 1)->>'ok', 'true');
select tests.logout();
select is(pg_temp.sees(a, e), array['Aura','Bela','Quin'], 'the complimented person sees them') from ctx;
select is(pg_temp.sees(b, e), array['Asha','Aura'], 'nobody else does') from ctx;

-- Expiry works even if no scheduled job has run.
update public.room_sessions set expires_at = now() - interval '1 second' where user_id = (select b from ctx);
select is(pg_temp.sees(a, e), array['Aura','Quin'], 'an expired person disappears at once') from ctx;
select is(pg_temp.sees(b, e), '{}'::text[], 'an expired viewer sees nothing') from ctx;
select tests.login((select b from ctx));
select is(public.get_my_session(), null);
select is(public.send_compliment((select a from ctx), 1)->>'error', 'not_in_room');

-- Leaving takes effect immediately.
select tests.login((select aura from ctx));
select is(public.leave_event()->>'ok', 'true');
select tests.logout();
select is(pg_temp.sees(a, e), array['Quin'], 'gone after leaving') from ctx;

-- Accounts that are not active are invisible.
update public.profiles set status = 'under_review' where id = (select q from ctx);
select is(pg_temp.sees(a, e), '{}'::text[], 'under review is hidden') from ctx;

-- QR codes.
create temp table codes as select tests.code(e) as now_code, tests.code(e, -1) as previous, tests.code(e, -2) as old from ctx;
grant select on codes to authenticated;
select tests.login((select outsider from ctx));
select is(public.preview_event((select now_code from codes))->>'ok', 'true', 'current code works');
select is(public.preview_event(lower((select previous from codes)))->>'ok', 'true', 'previous window works, any case');
select is(public.preview_event((select old from codes))->>'error', 'invalid_code', 'old code fails');
select is(public.preview_event(left((select now_code from codes), 9) || 'Z')->>'error',
  case when right((select now_code from codes), 1) = 'Z' then null else 'invalid_code' end, 'altered code fails');
do $$ begin for i in 1..10 loop perform public.preview_event('ZZZZZZZZZZ'); end loop; end $$;
select is(public.preview_event((select now_code from codes))->>'error', 'too_many_attempts', 'failed tries are rate limited');
select tests.logout();
delete from private.rate_events;

-- Capacity, email domain and tickets.
create temp table more as select tests.event(p_capacity => 1) as tiny, tests.event(p_domain => 'vit.test') as dom;
grant select on more to authenticated;
create temp table tc as select tests.code(tiny) as tiny, tests.code(dom) as dom from more;
grant select on tc to authenticated;
select tests.login((select outsider from ctx));
create temp table tk as select (public.preview_event((select tiny from tc))->>'ticket')::uuid as t;
grant select on tk to authenticated;
select tests.login((select aura from ctx));
select is(public.join_event((select t from tk), 'open', 'photo')->>'error', 'scan_again', 'a ticket belongs to one person');
select tests.login((select outsider from ctx));
select is(public.join_event((select t from tk), 'open', 'photo')->>'ok', 'true', 'join works');
select tests.login((select aura from ctx));
select is(public.join_event((public.preview_event((select tiny from tc))->>'ticket')::uuid, 'open', 'photo')->>'error',
  'room_full', 'capacity holds');
select is(public.join_event((public.preview_event((select dom from tc))->>'ticket')::uuid, 'open', 'photo')->>'error',
  'wrong_email_domain', 'event domain is enforced');
select tests.logout();
insert into private.app_settings values ('pilot_email_domain', 'vit.test')
  on conflict (key) do update set value = excluded.value;
create temp table tc2 as select tests.code(other) as c from ctx;
grant select on tc2 to authenticated;
select tests.login((select aura from ctx));
select is(public.join_event((public.preview_event((select c from tc2))->>'ticket')::uuid, 'open', 'photo')->>'error',
  'wrong_email_domain', 'pilot domain is enforced for every event');

select * from finish();
rollback;
