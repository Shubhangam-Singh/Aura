-- Neither the Sent list nor the download may show how something ended.
begin;
select tests.clean();
select plan(8);
create temp table ctx as select tests.member('Me') as me, tests.member('Cat') as cat, tests.member('Rita') as rita,
  tests.member('Ben') as ben, tests.member('Zed') as zed, tests.event() as ev;
grant select on ctx to authenticated;
select tests.enter(u, ev) from ctx, unnest(array[me,cat,rita,ben,zed]) u;
insert into public.compliments (event_id, sender_id, receiver_id, receiver_name, template_id, template_text, expires_at)
select ev, s, me, 'Me', 1, 'hello', now() + interval '1 hour' from ctx, unnest(array[cat,rita,ben]) s;
create function pg_temp.names() returns text language sql as $$
  select string_agg(x->>'from', ',' order by x->>'from') from jsonb_array_elements(public.export_my_data()->'compliments_received') x $$;
grant execute on function pg_temp.names() to authenticated;

select tests.login((select me from ctx));
select is(pg_temp.names(), 'Ben,Cat,Rita');
select tests.login((select rita from ctx)); select public.block_user((select me from ctx));
select tests.logout(); update public.profiles set status = 'suspended' where id = (select ben from ctx);
select tests.login((select me from ctx));
select is(pg_temp.names(), 'Cat', 'a block and a removal do not show in the download');
select is(pg_temp.names(), (select string_agg(first_name, ',') from public.get_inbox_compliments()), 'the same as the Inbox');
select tests.logout(); update public.profiles set status = 'under_review' where id = (select me from ctx);
select tests.login((select me from ctx));
select is(coalesce(pg_temp.names(), ''), coalesce((select string_agg(first_name, ',') from public.get_inbox_compliments()), ''),
  'being reported does not make the two differ');
select tests.logout(); update public.profiles set status = 'active';

-- Accepted, then blocked: looks the same as one that was never answered.
insert into public.compliments (event_id, sender_id, receiver_id, receiver_name, template_id, template_text, expires_at, status)
select ev, me, r, 'x', 1, 'hello', now() + interval '1 hour', st from ctx, (values ((select cat from ctx), 'matched'), ((select zed from ctx), 'pending')) t(r, st);
insert into public.matches (user_a, user_b, compliment_text, compliment_from) select least(me, cat), greatest(me, cat), 'hello', me from ctx;
select tests.login((select me from ctx));
select is((select state from public.get_sent_compliments() where receiver_id = (select cat from ctx)), 'matched');
select tests.login((select cat from ctx)); select public.block_user((select me from ctx));
select tests.login((select me from ctx));
select is((select count(*)::int from public.get_sent_compliments() where state = 'sent' and match_id is null), 2, 'both just say sent');
select tests.logout();
update public.events set ends_at = now() - interval '25 hours', starts_at = now() - interval '30 hours';
select private.run_maintenance();
select tests.login((select me from ctx));
select is((select count(*)::int from public.get_sent_compliments()), 0, 'nothing is left standing out a day later');
select is(public.export_my_data()->'compliments_sent', '[]'::jsonb);
select * from finish();
rollback;
