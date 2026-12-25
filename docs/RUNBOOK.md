# Runbook

## One-time setup (owner). Steps marked (paid?) may cost money.
1. Create a Supabase project in the region nearest the event. (paid? Free tier pauses when idle and has
   low limits; use a paid plan for the event.)
2. `pnpm exec supabase link`, then `pnpm exec supabase db push` and `pnpm exec supabase functions deploy`.
   Never run `seed.sql` against it.
3. Dashboard, Authentication:
   - Email provider on, **Confirm email on**, OTP expiry 600 s. Anonymous and social providers off.
   - Email templates "Magic link" and "Confirm signup": paste `supabase/templates/otp.html`.
   - SMTP: your provider's `SMTP_*` values (paid? free tiers have daily limits: allow 2 to 3 emails per person).
   - Rate limits: emails per hour at least 600 for a 100 to 300 person event; OTP verifications likewise.
   - MFA: TOTP on.
4. Dashboard, Realtime settings: turn **"Allow public access" off**.
5. SQL editor, set the pilot domain (without this, only each event's own domain is enforced):
   `insert into private.app_settings values ('pilot_email_domain', 'your.college.domain');`
6. Function secrets: `APP_ENV=production`, and `PUSH_PROVIDER=expo` only if you want notifications. That sends
   push tokens and the text "You have something new" to Expo. Notifications also need `EAS_PROJECT_ID` in the
   app build (README).
7. Schedule the maintenance function every minute. **Without it, selfies and removed photos are never deleted
   from storage.** Make a random secret (`openssl rand -hex 32`), set it as the function secret
   `MAINTENANCE_SECRET`, and in the SQL editor (with `pg_net` enabled):
   `select vault.create_secret('<the same secret>', 'maintenance_secret');`
   `select cron.schedule('aura-files', '* * * * *', $$ select net.http_post(
      url := 'https://<ref>.supabase.co/functions/v1/maintenance',
      headers := jsonb_build_object('authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'maintenance_secret'))) $$);`
   **Then check it works** (not tested: there is no hosted project yet). After two minutes:
   `select status_code from net._http_response order by id desc limit 3;` must show 200.
8. Deploy `apps/web` (any Next.js host) with the `NEXT_PUBLIC_*` values. Put its address in
   `EXPO_PUBLIC_WEB_BASE_URL`. (paid? domain)
9. Set your support email and bundle ID in `packages/shared/src/identity.json`. **Production builds of the app and
   the website refuse to build or start while these are placeholders.** Set `EXPO_PUBLIC_PILOT_EMAIL_DOMAIN` to the
   same domain as in step 5, so people are told at sign-in.
10. Each moderator signs up in the app, then in the SQL editor:
    `insert into private.admins select id from auth.users where email = '<their email>';`
    They then open `/admin` and set up their authenticator.

## Before the event
- Open registration 5 days ahead. Clear the selfie queue daily; check the word filter with Hindi and Tamil speakers.
- Create the event (status draft), add the host's email, set it live on the day.
- Test the host screen on the actual display, and one phone join, on the venue network.

## Event night
| Role | Name | Phone |
|---|---|---|
| Moderator on duty (whole event) | ________ | ________ |
| Second moderator | ________ | ________ |
| Host screen owner | ________ | ________ |
| Door staff: ID check, 18+ | ________ | ________ |
| Campus security / student welfare contact | ________ | ________ |

- Door staff check ID and do not record or photograph it.
- Moderator keeps `/admin` open (it refreshes every 20 s; there is no sound). Urgent reports: act within
  minutes, all reports within 1 hour.
- Nobody shares screenshots of the admin panel.

## If something goes wrong
| Situation | Do |
|---|---|
| Someone appeals or was hidden by mistake | `/admin` > People: find them, then Restore with a reason. |
| Someone is in danger | Call 112 and campus security first. Then suspend in `/admin`. |
| "Seems under 18" | Check "Right now" in the report queue. If it says Still visible, suspend first. Find them with event staff, check ID, ban if under 18. |
| Intimate images or child abuse material | Do not copy or forward. Ban, preserve the report, contact cybercrime.gov.in or 1930. |
| Harassment in the venue | Moderator suspends; security handles the person. |
| Room abused or leaked code | `/admin` > Events > End now. Create a new event (new code secret). |
| Host screen offline | It hides the code by itself. Fix the network; do not photograph and share a code. |
| App down | Announce it. Nothing needs cleaning up: rooms expire by themselves. |
| A secret key leaked | Rotate it in the Supabase dashboard at once, then update function and cron secrets. |
| Data breach suspected | Rotate keys, save logs, tell the owner; the law may require notice within a deadline (ask the lawyer). |

## After the event
Room history is deleted and totals kept automatically a day later. Read totals in `/admin` > Events > Totals.
