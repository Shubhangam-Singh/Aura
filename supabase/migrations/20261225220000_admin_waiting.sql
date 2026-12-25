-- Moderators see how long people have been waiting, in every queue and on every tab.
drop function public.admin_photo_queue();
create function public.admin_photo_queue()
returns table (id uuid, user_id uuid, first_name text, path text, photo_position int, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select ph.id, ph.user_id, p.first_name, ph.storage_path, ph.position, ph.created_at
      from public.profile_photos ph join public.profiles p on p.id = ph.user_id
     where ph.moderation_status = 'pending' and p.verification_status = 'approved'
     order by ph.created_at
     limit 50;
end $$;
revoke execute on function public.admin_photo_queue() from public, anon, service_role;
grant execute on function public.admin_photo_queue() to authenticated;

create or replace function public.admin_counts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'verifications', (select count(*) from public.verification_requests where status = 'pending'),
    'photos', (select count(*) from public.profile_photos ph join public.profiles p on p.id = ph.user_id
                where ph.moderation_status = 'pending' and p.verification_status = 'approved'),
    'reports', (select count(*) from public.reports where status = 'received'),
    'urgent', (select count(*) from public.reports where status = 'received' and priority = 'urgent'),
    'flagged_messages', (select count(*) from public.messages where flagged),
    'oldest_verification', (select min(created_at) from public.verification_requests where status = 'pending'),
    'oldest_photo', (select min(ph.created_at) from public.profile_photos ph join public.profiles p on p.id = ph.user_id
                      where ph.moderation_status = 'pending' and p.verification_status = 'approved'),
    'oldest_report', (select min(created_at) from public.reports where status = 'received'),
    'oldest_flagged', (select min(created_at) from public.messages where flagged));
end $$;
