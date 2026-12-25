# Decisions

Add only. Newest at the bottom.

## 2026-12-25

1. **Repo start.** The repo was empty, so the spec, autopilot and agent rules went to `main` as the one setup
   commit allowed by spec 2.1. All other work is on `ss2005/brave-dirac-82wnge` (the only branch this session
   was assigned) and reaches `main` through pull requests.
2. **Versions.** Expo SDK 58 (RN 0.88), Next 16, TypeScript 6.0 (typescript-eslint does not support 7 yet).
3. **Local Supabase runs.** Images pull from Docker Hub with `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`, so
   database tests run on real Supabase. The plain-Postgres fallback was not needed.
4. **No-access tables live in a `private` schema** the API does not expose (event secrets, evidence, moderation
   log, admins, hosts), instead of `public` with no grants. Spec 6 lists them; the access rule is unchanged.
5. **RPCs return `{ok, error}`** for refusals instead of raising, so failed QR attempts can be counted.
6. **Join codes.** One string (4 character event code + HMAC token) so it can be typed. `preview_event(code)`
   returns a single-use ticket bound to the user, valid 3 minutes, and `join_event(ticket, ...)` takes it.
   This replaces `(event_id, token)`: choosing options must not outlast a 30 second code. A forwarded
   screenshot is still useless after 60 seconds.
7. **`profiles.status` is not readable by the app.** `get_me` reports `under_review` as `paused`, so a report
   is never announced.
8. **Unmatched and blocked people are hidden from each other everywhere**, including rooms.
9. **Passing a Quiet person's compliment hides them again** from the person who passed.
10. **Preferences** are locked during a session and can change once per 24 hours after onboarding, to stop
    probing who is present.
11. **Changing the main photo** sets verification back to `none`: the old selfie is already deleted, so a new
    selfie check is needed.
12. **Room history is deleted 24 hours after an event** after computing totals (spec 8.1: no history of who was
    where). Matches keep the compliment text, not the event.
13. **Photos.** The app can only write to a throwaway `uploads` bucket. Edge functions strip all metadata and
    move files to `photos`/`selfies`, which the app cannot read or write. Signed links last 5 minutes and come
    only from `media-urls` after `authorize_media`.
14. **Pilot email domain** is the database setting `app_settings.pilot_email_domain`, enforced on every join,
    plus each event's own domain. Deployment must set it (docs/RUNBOOK.md). Sign-up itself is open.
15. **Account flags survive deletion** as a SHA-256 of the email (underage, under review, suspended, banned).
    A new email address gets around this; verification and the door ID check are the backstop.
16. **Edge functions use no packages**, only `fetch`.
