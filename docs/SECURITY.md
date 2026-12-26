# Security model

## Principle
The app is never trusted. A modified client can call anything the publishable key and a signed-in session
allow, so every rule is in the database or an edge function.

- Every table has RLS on. `authenticated` has **no insert, update or delete** on any table.
- Writes go through `security definer` functions with an empty `search_path`; the user comes from the session.
- `anon` can execute nothing. Tables with no client access are in the `private` schema, which the API does not expose.
- **Only an emailed code proves an address.** Confirmations are on, a trigger discards every password, and
  `private.uid()` rejects sessions that did not start with a code (migration 007).
- Room visibility has one definition: `private.room_peers`. Compliments, photo access and reports use it.
- Photos: the app writes only to `uploads`; functions strip metadata and move files to buckets the app cannot
  read or write. Links are signed for 5 minutes after `authorize_media`.
- Admin functions need the allowlist **and** MFA (`aal2`), checked on every call. Actions are logged, append-only.
- Realtime: private channels, receive only, empty payloads.
- A report is never announced. An account under review can sign in, join and type as usual, but sees nobody,
  is seen by nobody, and its messages are held on the server.
- Suspended and banned accounts lose every read. Their victims keep them in the Safety centre to report.

## Threats (spec 8.1)
| Threat | Defence | Proven by |
|---|---|---|
| Stalker joins from outside | 30 s rotating code, approval before entry, email domain, door ID check | 040 (old, altered, rate limit, domain, not approved) |
| Tracking movements | No GPS, no join times returned, room history deleted after 24 h | 040 (returned columns), 080 (purge) |
| Compliment spam | 5/hour, 15/event, one per person, preset lines | 050, concurrency "20 parallel" |
| Learning you were rejected | One sent state at API level; ended chats, the download and live signals give nothing away | 050 "sender cannot tell ... apart", 120, journeys 4 and 7 |
| Banned or reported person returns | Email-hash flags; a decision follows a deleted account | 070 "ban survives a new account", 110 |
| Ex wants to monitor | Quiet, Aura only, instant leave, block | 040 |
| Orientation exposed | Preferences never returned, mutual filter, locked in a session, once a day | 030, 040 |
| Fake or stolen photos | Selfie with random pose, human review, main-photo change re-checks | journey test, 030 |
| Reports as a weapon | Human decides, no automatic bans, rate limit, relationship required, each person can help hide someone once | 070, 110 |
| Reporting first to silence a victim | Their own report waits, and counts once they are cleared | 110 |
| Modified app calls the API | All of the above enforced server side | 010, 020, auth.test |

Test numbers are files in `supabase/tests`; "journey", "concurrency" and "auth" are in `supabase/tests-api`.

## Manual checks before real people (not automatable here)
- [ ] Hosted Supabase: **Confirm email is on**, anonymous and social sign-in off, MFA (TOTP) on.
- [ ] Realtime settings: **"Allow public access" off**. Not testable locally.
- [ ] Only the publishable key is in the app and web builds.
- [ ] On an Android phone, screenshots of room, profile and chat are blocked. iOS is not protected; do not claim it.
- [ ] A lock-screen notification shows only "You have something new".

## Known limits
- A new email address (not a `+tag` of the old one) gets around an underage or ban flag. Approval and the door check are the backstop.
- A live rotating code relayed in real time (a video call) still works. Approval, domain and door checks limit it.
- A signed photo link already issued stays valid up to 5 minutes after a block, and a viewed photo can stay in
  the device cache.
- Screenshots on iOS and photos of a screen cannot be prevented.
- A harasser who deletes their account removes their chat messages; only already-filed evidence remains.
- A person under review could guess it, because the room stays empty. They are not told, or by whom.
- A bio can change after review. It is filtered and shown only to matches.
- Someone can notice that a person has disappeared from a room. It looks the same as leaving.
- Database and server logs at the hosting provider include IP addresses; check retention there.
