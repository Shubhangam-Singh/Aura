-- One or more assertions for every finding of the first independent review.
begin;
select tests.clean();
select plan(56);
create temp table ctx as select tests.member('Ana') as ana, tests.member('Ben', 'man') as ben, tests.member('Cat') as cat,
  tests.member('Mod') as admin, tests.event() as e;
grant select on ctx to authenticated;
insert into private.admins select admin from ctx;
select tests.enter(x, e) from ctx, unnest(array[ana, ben, cat]) x;

create function pg_temp.match(a uuid, b uuid) returns uuid language plpgsql as $$
begin
  perform tests.login(a); perform public.send_compliment(b, 1);
  perform tests.login(b); perform public.send_compliment(a, 2);
  perform tests.logout();
  return (select id from public.matches where user_a = least(a, b) and user_b = greatest(a, b));
end $$;
create temp table m as select pg_temp.match(ana, ben) as ab, pg_temp.match(ana, cat) as ac from ctx;
grant select on m to authenticated;

-- A current match is not complimented again, and "Sent" belongs to one event.
select tests.login((select ben from ctx));
select public.send_message((select ab from m), gen_random_uuid(), 'hello from ben');
select is((select this_event from public.get_sent_compliments() limit 1), true, 'sent in this room');
select is(public.send_compliment((select ana from ctx), 1)->>'error', 'already_sent');
select public.leave_event();
select is((select this_event from public.get_sent_compliments() limit 1), false, 'not this room once left');

-- A removed person loses the chat, and their victim can still block and report them.
select tests.logout();
update public.profiles set status = 'banned' where id = (select ben from ctx);
select tests.login((select ben from ctx));
select is_empty('select * from public.get_matches()', 'banned person has no chats');
select is_empty('select id from public.messages', 'and no messages');
select is(public.get_match_profile((select ab from m)), null);
select is_empty($$ select * from public.authorize_media(array[(select ana from ctx)::text || '/main.jpg']) $$, 'and no photos of others');
select tests.login((select ana from ctx));
select is((select count(*)::int from public.get_matches()), 1, 'the victim no longer sees the chat');
select is((select first_name from public.get_past_matches()), 'Ben', 'but can find them in the safety centre');
select is(public.report_user((select ben from ctx), 'harassment', p_block => true)->>'ok', 'true');
select tests.logout();
update public.profiles set status = 'active' where id = (select ben from ctx);
select tests.login((select ana from ctx));
select public.unblock_user((select ben from ctx));
select is((select count(*)::int from public.get_matches()), 1, 'a block ended the match for good');
select tests.logout();
select tests.enter(ben, e) from ctx;
select tests.login((select ana from ctx));
select is_empty($$ select * from public.get_room_members((select e from ctx)) where first_name = 'Ben' $$,
  'unmatched people stay hidden after unblocking');

-- An urgent report hides quietly.
select tests.login((select ana from ctx));
select is(public.report_user((select cat from ctx), 'threats')->>'ok', 'true');
select tests.login((select cat from ctx));
select is(public.get_me()->>'state', 'active', 'no sign of the report');
select ok(public.get_my_session() is not null, 'still in the room');
select is_empty($$ select * from public.get_room_members((select e from ctx)) $$, 'but sees nobody');
select is(public.send_message((select ac from m), gen_random_uuid(), 'why did you')->>'ok', 'true', 'looks sent');
select is((select count(*)::int from public.messages), 1, 'the sender sees their own');
select tests.logout();
create temp table cc as select tests.code(e) as c from ctx;
grant select on cc to authenticated;
select tests.login((select cat from ctx));
select is(public.join_event((public.preview_event((select c from cc))->>'ticket')::uuid, 'open', 'photo')->>'ok', 'true', 'joining looks normal');
select tests.login((select ana from ctx));
select is_empty($$ select id from public.messages where body = 'why did you' $$, 'and reaches nobody');
select is((select last_body from public.get_matches() where match_id = (select ac from m)), null);
select is_empty($$ select * from public.get_room_members((select e from ctx)) where first_name = 'Cat' $$, 'hidden from the room');

-- Closing the last report needs a decision about a hidden account.
select tests.login((select admin from ctx), 'aal2');
select is(public.admin_resolve_report((select id from public.admin_report_queue() where reported_id = (select cat from ctx)), 'seen')->>'error',
  'decide_account_first');
select is((select count(*)::int from public.admin_find_users() where status = 'under_review'), 1, 'hidden accounts are listed');

-- Reporting again adds to the evidence; evidence photos survive deletion.
select tests.logout();
update public.profiles set status = 'active' where id = (select cat from ctx);
insert into public.messages (match_id, sender_id, client_id, body) select (select ac from m), cat, gen_random_uuid(), 'worse now' from ctx;
select tests.login((select ana from ctx));
select is(public.report_user((select cat from ctx), 'threats', p_details => 'it got worse')->>'ok', 'true');
select is((select count(*)::int from public.get_my_reports() where reason = 'threats'), 1, 'not counted twice');
select tests.logout();
select ok((select snapshot::text like '%worse now%' from private.report_evidence e join public.reports r on r.id = e.report_id
            where r.reported_id = (select cat from ctx)), 'the new message is kept');
select tests.login((select cat from ctx));
select public.delete_photo((select id from public.profile_photos where position = 2));
select tests.logout();
select is_empty($$ select 1 from public.service_storage_deletions() where path = (select cat from ctx)::text || '/extra.jpg' $$,
  'evidence files are not deleted');
select tests.login((select admin from ctx), 'aal2');
select is((select count(*)::int from public.authorize_media(array[(select cat from ctx)::text || '/extra.jpg'])), 1,
  'and a moderator can still see them');
select tests.login((select admin from ctx), 'aal1');
select is_empty($$ select * from public.authorize_media(array[(select cat from ctx)::text || '/extra.jpg']) $$, 'only with MFA');

-- A stranger's id is not enough, even after blocking it. A block never depends on the report.
select tests.logout();
create temp table far as select tests.member('Farah') as id;
grant select on far to authenticated;
select tests.login((select ana from ctx));
select is(public.report_user((select id from far), 'threats', p_block => true)->>'error', 'unavailable');
select is((select first_name from public.get_blocked() where user_id = (select id from far)), 'Someone', 'no name for a stranger');
select is(public.report_user((select id from far), 'threats')->>'error', 'unavailable', 'a block is not an encounter');
select tests.logout();
select is((select status from public.profiles where id = (select id from far)), 'active');
create temp table passer as select tests.member('Passer', 'man') as id;
grant select on passer to authenticated;
select tests.enter(id, (select e from ctx)) from passer;
update public.room_sessions set left_at = now() + interval '1 second' where user_id = (select id from passer);
select tests.login((select ana from ctx));
select is(public.report_user((select id from passer), 'spam_scam')->>'ok', 'true', 'seen in the room, then left');
select tests.logout();
insert into public.reports (reporter_id, reported_id, context_type, reason)
select (select ana from ctx), gen_random_uuid(), 'profile', 'other' from generate_series(1, 10);
create temp table late as select tests.member('Late', 'man') as id;
grant select on late to authenticated;
select tests.enter(id, (select e from ctx)) from late;
select tests.login((select ana from ctx));
select is(public.report_user((select id from late), 'harassment', p_block => true)->>'error', 'rate_limited');
select ok(exists(select 1 from public.blocks where blocked_id = (select id from late)), 'blocked anyway');

-- First names are not a message channel.
select tests.logout();
create temp table fresh as select tests.user('fresh@college.test') as id;
grant select on fresh to authenticated;
select tests.login((select id from fresh));
select is(public.update_profile(p_first_name => 'insta:sam_x')->>'error', 'name_not_allowed');
select is(public.update_profile(p_first_name => 'meet at gate two now')->>'error', 'name_not_allowed');
select is(public.update_profile(p_first_name => 'प्रिया')->>'ok', 'true', 'other scripts work');
select is(public.update_profile(p_first_name => 'Mary-Jo O''Neil')->>'ok', 'true');
select is(public.update_profile(p_bio => 'sexy')->>'error', 'bio_not_allowed', 'borderline bios are refused too');
select tests.login((select ana from ctx));
select is(public.update_profile(p_first_name => 'Gate Two')->>'error', 'name_locked');

-- Only the photos the reviewer saw are approved.
select tests.logout();
create temp table nu as select tests.user('nu@college.test') as id;
grant select on nu to authenticated;
select public.service_add_photo(id, id::text || '/1.jpg', 1) from nu;
insert into public.verification_requests (user_id, pose_code, selfie_path, status) select id, 'thumbs_up', 's', 'pending' from nu;
create temp table seen as select array_agg(id) as ids from public.profile_photos where user_id = (select id from nu);
grant select on seen to authenticated;
select public.service_add_photo(id, id::text || '/2.jpg', 2) from nu;
create temp table req as select id from public.verification_requests where user_id = (select id from nu) and status = 'pending';
grant select on req to authenticated;
select tests.login((select admin from ctx), 'aal2');
select is(public.admin_review_verification((select id from req), true, null, '{}')->>'error', 'photos_changed');
select is(public.admin_review_verification((select id from req), true, null, (select ids from seen))->>'ok', 'true');
select tests.logout();
select is((select moderation_status from public.profile_photos where storage_path like '%/2.jpg' and user_id = (select id from nu)),
  'pending', 'the later photo stays unreviewed');
select public.service_add_photo(id, id::text || '/new.jpg', 1) from nu;
select is((select verification_status from public.profiles where id = (select id from nu)), 'none', 'a new main photo needs a new selfie');

-- Addresses, expiry, limits, tickets, events and exports.
select is(private.email_hash('kid+2@college.test'), private.email_hash('KID@college.test'), '+tag shares the flag');
update public.compliments set expires_at = now() - interval '1 minute';
insert into public.compliments (event_id, sender_id, receiver_id, receiver_name, template_id, template_text, expires_at, status)
select e, passer.id, ana, 'Ana', 1, 't', now() - interval '1 minute', 'pending' from ctx, passer;
create temp table old as select id from public.compliments where sender_id = (select id from passer);
grant select on old to authenticated;
select tests.login((select ana from ctx));
select is(public.respond_to_compliment((select id from old), true)->>'error', 'unavailable', 'expired cannot be accepted');
select tests.logout();
insert into public.messages (match_id, sender_id, client_id, body)
select (select ac from m), ana, gen_random_uuid(), 'x' from ctx, generate_series(1, 30);
select tests.login((select ana from ctx));
select is(public.send_message((select ac from m), gen_random_uuid(), 'one more')->>'error', 'rate_limited', '30 a minute');
select tests.logout();
insert into private.join_tickets (id, user_id, event_id, expires_at)
select '00000000-0000-0000-0000-00000000aaaa', ana, e, now() - interval '1 second' from ctx;
select tests.login((select ana from ctx));
select is(public.join_event('00000000-0000-0000-0000-00000000aaaa', 'open', 'photo')->>'error', 'scan_again', 'old ticket');
select tests.logout();
update public.compliments set status = 'passed' where receiver_id = (select passer.id from passer) or sender_id = (select ana from ctx);
select tests.login((select ana from ctx));
select is((select count(*)::int from jsonb_array_elements(public.export_my_data()->'compliments_sent') x where x->>'status' <> 'Sent'), 0,
  'a pass is exported as Sent');
select tests.logout();
update public.events set ends_at = now() - interval '1 second', starts_at = now() - interval '2 hours' where id = (select e from ctx);
select tests.login((select ana from ctx));
select is(public.get_my_session(), null, 'no session once the event is over, before any job runs');
select tests.logout();
update public.events set ends_at = now() + interval '1 hour' where id = (select e from ctx);
select tests.login((select admin from ctx), 'aal2');
select is(public.admin_end_event((select e from ctx))->>'ok', 'true');
select tests.logout();
select is_empty($$ select 1 from public.room_sessions where event_id = (select e from ctx) and left_at is null $$, 'ending empties the room');
select tests.login((select admin from ctx), 'aal2');
select is(public.admin_save_event(null, 'N', 'V', now(), now() + interval '1 hour', 'live', 10, 'rotating', '', 60)->>'error',
  'domain_required', 'a live event must be limited to a domain');

select * from finish();
rollback;
