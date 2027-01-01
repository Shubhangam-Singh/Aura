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

17. **Under review is silent** (changes spec 6's "hide" into hide-from-others): the person signs in, joins and
    types as usual, sees nobody, and their messages are held. Showing "paused" revealed who reported them
    (rule 7). Suspended and banned people are told, as spec 8.4 says.
18. **First names lock** once the selfie is sent, allow letters of any script (max three words) and are checked
    by the reviewer, so a name cannot carry free text (rules 4 and 5).
19. **Approval covers only the photos the reviewer was shown.**
20. **"Met"** means: visible to you now, shared a room while they were Open, a compliment either way, or a recent
    match. Only then can you report someone; a block always works.
21. **Grid thumbnails are made on the server** with jpeg-js 0.4.4 copied into `supabase/functions/_shared/vendor`
    (BSD-3), so a thumbnail cannot differ from the reviewed photo and functions need no downloads.
22. **Account email cannot be changed**, and `+tag` addresses share their flags.
23. **Queries run even when the phone reports offline**, so every screen can say so. Loaded content stays in
    memory; nothing about other people is written to the phone, so a relaunch without network shows the offline
    state rather than old data (spec 10, partly met).
24. **Gender totals** follow spec 14 literally: shown only when every group present has at least 10.
25. **The review loop was run twice on the whole app**, not once per phase, to limit cost (AUTOPILOT 4).
26. **Who can hide someone with one report:** any reporter in good standing, including one the reported person
    has blocked (otherwise an abuser could block first and stay visible). Only a moderator marking their report
    "unfounded", or restoring a hidden account, takes that away. The cost: someone blocked but not yet
    moderated can hide the blocker once, until a moderator closes it.

## Polish: after the attack on reports

- **What hides an account.** One urgent report, or ordinary reports from three different people in good standing. Each
  person can help to hide someone once: after a moderator has decided about that account (restore, suspend or ban), their
  next reports go to the queue, marked urgent when they are, but hide nobody by themselves. The one exception is a first
  urgent report from someone who had only made ordinary ones. This favours a person who was cleared over one who reports
  the same person again; a moderator is never bypassed, only the automatic hiding is. A new account with the same address
  is the same person.
- **Reports by someone who is hidden** are queued but hide nobody until that person is restored. Letting them hide at once
  would let an abuser hit back; ignoring them would let an abuser silence a victim by reporting first. Moderators see them
  marked urgent either way.
- **Deleting an account** does not end a review. The evidence keeps a one way code of both addresses for as long as the
  evidence itself (180 days), and a decision follows the address. When the last open report about a deleted account is
  closed, the address is free again. Undoing an old decision never lifts a newer one about a later account.
- **Chat signals go only to the receiver's own channel.** A signal on the shared chat channel let a hidden sender notice
  that a message had been held.
- **The college address rule at sign-in** can be passed with "I already have an account", because moderators, hosts and
  people who want their data back must get in. The door is still checked on the server when joining.
- **Anyone you could have seen can be reported**, even after they switch to Quiet. The room remembers from when until when
  someone was Open, and forgets it with the rest of the visit, a day after the event.
- **Evidence holds 30 messages** as the spec says. Messages the filter flagged come first, so filler cannot push them out. A
  threat the filter does not catch can still be buried by 30 later messages: report early, or describe it in the report.
- **Sent and the data download show an ended chat as "Sent"**, never as matched. A day after the event it disappears with the
  others. The download lists only what the app itself shows now, because a longer list would reveal blocks and reports.

## Polish: look and feel

- **Sections 3, 4 and 5 are one pull request.** Every screen was rebuilt on the new shared parts, so splitting them would
  have left `main` with half the app in each style.
- **A main button that is waiting is an outline**, not a faded marigold, with a line above saying what is missing.
- **One preview card.** The card shown when joining is the same component as in the room, so it cannot promise something else.
- **"New", not a number**, marks unread chats, and the Inbox tab has a dot. Nothing in the app counts attention.
- **Web pages use the app's fonts from our own server**, so opening a page tells nobody else about it.
- **The moderator panel opens on Reports** and shows how long the oldest item in each queue has waited.
- **The join screen remembers the last choice** (spec: only the first join starts empty). "Ask me each time" under Me stops that for
  good: nothing is filled in and nothing is remembered until they choose something there again.
- **The demo app says what really happens to a picture**: it stays on the phone and nobody checks it. Only the demo app shows these lines.
- **The Android workflow is started by hand** and makes no release: the demo file is a run artifact. It holds x86_64 code besides the
  code for phones, so that the emulator can open the very file people download.
- **App ID `in.auratonight.app`**: chosen for the owner, neutral, and free to change until the app is in a store. Testers share `gmail.com`.
- **The live server's address and publishable key are in `apps/mobile/live.env`**, in git: both are public by design and inside every copy of
  the app. The secret scan flags the key, so that one line carries `gitleaks:allow`. Secret keys never go into the project.
- **Aura light (`Glow`)** only behind titles and portraits, and as strong as bone words allow for every vibe (`contrast.test.ts`, 0.36).
  It stands still. The waves around someone alone in a room move only while that tab is open, and not at all for Quiet.
- **Names on the picture in room cards**, so faces get the space. With large text they go under it, or they would cover the face.
- **A poster code stays visible before the event**, because posters are printed early, but the host screen says that it does not work yet.
