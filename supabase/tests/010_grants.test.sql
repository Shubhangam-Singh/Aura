begin;
select plan(12);

select is_empty($$ select schemaname || '.' || tablename from pg_tables
  where schemaname in ('public','private') and not rowsecurity $$, 'RLS is enabled on every table');

select is_empty($$ select table_schema || '.' || table_name || ' ' || privilege_type
  from information_schema.role_table_grants where grantee in ('anon','PUBLIC') and table_schema in ('public','private') $$,
  'anon has no table privileges');

select is_empty($$ select table_name || ' ' || privilege_type from information_schema.role_table_grants
  where grantee = 'authenticated' and table_schema in ('public','private') and privilege_type <> 'SELECT' $$,
  'authenticated can never insert, update or delete a table directly');

select is_empty($$ select table_name || '.' || column_name from information_schema.role_column_grants
  where grantee = 'authenticated' and table_schema = 'public' and privilege_type <> 'SELECT' $$,
  'no column level writes either');

select set_eq(
  $$ select distinct table_name::text from information_schema.role_column_grants
      where grantee = 'authenticated' and table_schema = 'public' $$,
  array['profiles','profile_private','profile_photos','verification_requests','room_sessions',
        'compliment_templates','match_reads','blocks','reports','push_tokens','messages'],
  'only these tables are readable at all');

select ok(not has_table_privilege('authenticated', 'public.compliments', 'select'), 'compliments: no direct access');
select ok(not has_table_privilege('authenticated', 'public.matches', 'select'), 'matches: no direct access');
select ok(not has_table_privilege('authenticated', 'public.events', 'select'), 'events: no listing');

select is_empty($$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public','private') and has_function_privilege('anon', p.oid, 'execute')
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') $$,
  'anon can execute nothing');

select is_empty($$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname like 'service\_%' and has_function_privilege('authenticated', p.oid, 'execute') $$,
  'service functions are not callable by the app');

select is_empty($$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and has_function_privilege('authenticated', p.oid, 'execute')
    and p.proname not in ('is_open_match','can_listen','email_proven') $$,
  'only the policy helpers are executable in private');

select is_empty($$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public','private') and p.prosecdef
    and not ('search_path=""' = any (coalesce(p.proconfig, '{}'))) $$,
  'every security definer function has an empty search_path');

select * from finish();
rollback;
