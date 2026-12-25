-- Removes the demo event, its invented people and the reviewer login.
begin;
delete from public.events where is_demo;
delete from auth.users where email like '%@review.invalid';
commit;
