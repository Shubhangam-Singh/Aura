begin;
select tests.clean();
select plan(11);
create temp table ctx as select tests.event() as e, tests.member('Mod') as admin;
grant select on ctx to authenticated;
insert into private.admins select admin from ctx;
create temp table w as select tests.member('W' || g) as id from generate_series(1, 10) g;
create temp table men as select tests.member('M' || g, 'man') as id from generate_series(1, 9) g;
select tests.enter(id, (select e from ctx), 'quiet') from w;
select tests.enter(id, (select e from ctx)) from men;

select is((private.compute_event_metrics((select e from ctx))->>'joined')::int, 19);
select is((private.compute_event_metrics((select e from ctx))->>'peak_in_room')::int, 19);
select is(private.compute_event_metrics((select e from ctx))->'by_gender', 'null'::jsonb, 'no split when a group is under 10');
create temp table tenth as select tests.member('M10', 'man') as id;
select tests.enter(id, (select e from ctx)) from tenth;
select is((private.compute_event_metrics((select e from ctx))->'by_gender'->'woman'->>'quiet_share')::numeric, 1.000, 'split at 10 each');

-- A day after the event: totals stay, the record of who was there goes.
update public.events set starts_at = now() - interval '40 hours', ends_at = now() - interval '25 hours' where id = (select e from ctx);
update public.verification_requests set delete_after = now();
insert into public.verification_requests (user_id, pose_code, selfie_path, status, delete_after)
select id, 'thumbs_up', 'x/selfie.jpg', 'approved', now() - interval '1 minute' from tenth;
select private.run_maintenance();
select is((select count(*)::int from public.room_sessions where event_id = (select e from ctx)), 0, 'room history deleted');
select is((select (data->>'joined')::int from private.event_metrics where event_id = (select e from ctx)), 20, 'totals kept');
select is((select status from public.events where id = (select e from ctx)), 'ended');
select is((select count(*)::int from private.storage_deletions where path = 'x/selfie.jpg'), 1, 'selfie file queued');
select is((select count(*)::int from public.verification_requests where selfie_path is not null), 0);
select ok(exists(select 1 from cron.job where jobname = 'aura-maintenance'), 'job is scheduled');
select tests.login((select admin from ctx), 'aal2');
select is((public.admin_event_metrics((select e from ctx))->>'joined')::int, 20, 'admin reads stored totals');

select * from finish();
rollback;
