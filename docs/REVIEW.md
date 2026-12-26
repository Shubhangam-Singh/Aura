# Requirements and review

Status: **verified** = a test or browser walkthrough that ran and passed here. **not verified** = built, but
never run where it matters (usually a phone or a hosted project). **owner** = needs you.

Tests: `db/NNN` = `supabase/tests/NNN_*`; `api/x` = `supabase/tests-api/x`; `app` = `apps/mobile/__tests__`;
`shared`, `web` = unit tests; `walk` = `apps/mobile/e2e/journeys` (`pnpm e2e`); `admin` = `apps/web/e2e/web-admin.mjs`;
`states` = `apps/mobile/e2e/capture.mjs`, 98 states with accessibility checks;
`emu` = `apps/mobile/.maestro` with `e2e/android.mjs` on an Android 14 emulator. How the finished look was checked: `docs/POLISH.md`.
An emulator is not a phone: nothing here has been tried on a real one.
`rooms` etc. under Where are folders in `apps/mobile/src/features`.

## Product rules (spec 1)
| Rule | Where | Test | Status |
|---|---|---|---|
| 1 Visible only by choice, with an end | rooms migration, `room_peers` | db/040, app (sign out leaves) | verified |
| 2 No location trail | no location code or permission; history purge | db/080; `app.config.ts` blocks location | verified |
| 3 No anonymous contact | `get_inbox_compliments` | db/050, walk | verified |
| 4 No free text before a match | templates; name lock | db/095 | verified |
| 5 No comments on bodies | seeded lines; bio filter | db/030, 095 | verified |
| 6 No scores or decks | random stable order, no counts, "New" in place of a number | db/040, review | verified |
| 7 Silent rejection | `get_sent_compliments`, export, signals only to the receiver | db/050, 070, 095, 120, walk 4 and 7 | verified |
| 8 18+ only | `set_birth_date`, `age_blocks`, +tag hash | db/030, 095 | verified |
| 9 Block and report in two taps | `SafetyMenu` | app, walk | verified |

## Screens (spec 4)
| Requirement | Where | Test | Status |
|---|---|---|---|
| Welcome, email code, resend, paste, legal links | `auth` | app, walk | verified (autofill: not verified) |
| Onboarding, one per screen, resumes | `onboarding` | app `steps`, walk (reload) | verified |
| 1 to 3 photos, tags, intent, terms | `onboarding`, account migration | db/030, walk | verified |
| Selfie in app camera with random pose | `SelfieStep` | walk, emu (made-up camera pictures) | verified; a real camera not verified |
| Home: scan, code, verification status | `room/Home` | app, walk | verified |
| Camera asked only on Scan | `room/Scan` | none | not verified |
| QR scanning | `room/Scan` | shared (code parsing), emu (the camera view opens) | **not verified**: every test types the code |
| Join sheet, nothing preselected first time | `room/Join` | app, walk | verified |
| Room grid, filter, New people pill, few people, no presence | `room/RoomView` | app, walk | verified (pill: unit test only) |
| Person sheet, menu | `room/Person` | app, walk | verified |
| Compliment, preview, remaining, limit time | `compliments/Compose` | db/050, walk | verified (haptic not verified) |
| Inbox, Say hi, Pass, auto match | `compliments/Inbox` | db/050, app, walk | verified |
| Match moment, pinned compliment, 500 chars, plain links | `MatchMoment`, `chat` | walk, db/060 | verified |
| Optimistic send, retry without duplicates, kept offline, older messages | `chat` | app, api/concurrency, walk | verified on web |
| Safety tip once, menu actions | `chat` | walk | verified |
| Safety centre, share plan, emergency dialler | `safety` | app, walk | verified (share sheet not verified) |
| Settings: edit, notifications, defaults, legal, support, export, delete | `settings` | walk, db/070, api/journey | export and delete verified; notifications **not verified** |
| Loading, empty, error, offline states | `ui/States`, `ui/Skeleton` | app, walk, states | verified, 98 states |

## Design (spec 5)
| Requirement | Status |
|---|---|
| Tokens, fonts bundled (both OFL), 4-point scale, 48 pt targets | verified in browser |
| Aura static in grid, animated on profile and match only | verified by reading code |
| Contrast 4.5:1, measured on real screens | verified (states with `AXE=1`, admin; words over photos 9:1 or more) |
| Text at 200%, names and roles, focus, reduced motion | verified in a browser; TalkBack **not verified** |
| App icon, splash, notification icon | generated and looked at as pictures; on a phone's launcher **not verified** |

## Data, server, safety (spec 6 to 8)
| Requirement | Test | Status |
|---|---|---|
| RLS everywhere, no direct writes, grants | db/010, 020 | verified |
| Only an emailed code proves an address | api/auth, db/090 | verified locally; **owner**: keep Confirm email on |
| Constraints (6) | db/030 to 095 | verified |
| RPC rules (7), limits, races, capacity | db/040, 050, api/concurrency | verified |
| Rotating and poster codes, rate limit | db/040, admin | rotating verified; poster printing not verified |
| Realtime private, signals only | api/journey | verified locally; **owner**: turn off public access when hosted |
| Scheduled jobs | db/080, api/maintenance | verified; hosted schedule **not verified** |
| Threat table 8.1 | docs/SECURITY.md | verified |
| Selfie review, `VerificationProvider`, 7 day deletion | db/080, admin | verified |
| EXIF stripped and checked, private buckets, signed links | shared, api/journey | verified |
| Android screenshot block | emu | verified for the room and a chat; the birth date can be pictured, as intended |
| Reports, urgent hide, three reporters, evidence, appeals, deleted accounts | db/070, 095, 100, 110, api (two moderators at once) | verified |
| Text filter Hindi, Hinglish, Tamil | db/060 | starter list; **owner**: native review |
| Delete account, web deletion page, export | api/journey, admin | verified |
| Session tokens in secure storage (chunked) | app, emu (closed, opened again, still signed in) | verified on the emulator |
| No names, messages or tokens in logs | reading code | verified by review |
| Lock screen text | shared | text verified; delivery **not verified** |
| Legal drafts marked for a lawyer | admin | **owner** |

## Admin, host, performance, tests, stores (spec 9 to 14)
| Requirement | Test | Status |
|---|---|---|
| Allowlist and MFA on every request | db/070, admin | verified |
| Queues with shortcuts and counts, user view, actions, events | admin | verified |
| Host screen: rotating QR, count, never an expired code | admin, web | verified (QR not scanned by a phone) |
| 300 in a room smooth on mid-range Android | `perf.mjs` | 56 frames a second in a browser slowed 4 times; phone **not verified** |
| Join under 3 s on 4G | | **not verified** |
| 300 joins over 5 minutes | `scripts/load-test.mjs` | verified locally, see below |
| Cached content when offline | | partly: in memory only (DECISIONS 23) |
| pgTAP list in spec 11 | db/ | verified |
| Android: every flow, Back button, keyboard, safe areas, phone log | emu | verified on the emulator, see `docs/POLISH.md` section 7 |
| Seed: 60 invented people, no real photos | `seed.sql` | verified |
| Store requirements (13) | docs/STORE.md | Apple checked; Google **not re-checked**; **owner** |
| Pilot totals (14) | db/080 | verified |
| Phone testing of anything | docs/PILOT.md | **owner** |

## Load test (local machine, no network delay, 2026-12-25)
300 people joined over 300 s, each refreshing the room every 25 s. 300 in the room, no errors.
Join: p50 25 ms, p95 34 ms, max 55 ms. Room list: 2304 calls, p50 23 ms, p95 36 ms, max 52 ms.
This says nothing about 4G, the hosted plan's limits or photo delivery.

## Reviews
Done on the whole app with separate agents that saw the spec and code, not the author's reasoning
(not once per phase: DECISIONS 25).

**Round 1** (backend attack, and spec and client compliance): 8 critical and 30 important findings between
them, with overlap. All critical and important ones were fixed with tests (`db/095`, `api`, `app`), except the
items listed as open below. Highlights: a banned person kept their victim's chat; an urgent report revealed the
reporter; first names were free text; approval covered unseen photos; a second account on one phone saw the
first one's chats; signing out left you visible.

**Round 2** (whole-app attack): no critical, 6 important, all fixed with tests (`db/096`, `app`, `shared`):
re-registering under review got stuck and looked different; banned accounts could hide their victim; a restore
could be undone at once; reporting again overwrote evidence; a failed switch to Quiet still said Quiet; the
runbook's cleanup job would always have been refused.

**Round 3** (check of those fixes): 1 critical and 1 important, both in the new report-counting rule (an abuser
could block first and stay visible; any closed report silenced that reporter). Both fixed with tests, plus its
four minor points. **Three rounds is the limit in AUTOPILOT 4, so these last fixes are covered by tests but
were not re-reviewed by a separate agent.** They are in `report_user`, `admin_resolve_report` and
`admin_user_action`.

**Polish pass** (`docs/POLISH.md`): two fresh agents after each section, up to three rounds. The report functions were attacked
again three times, which replaced the counting rule and closed the open point above. What was found and fixed is listed there.

## Open, minor
- Thumbnail and photo processing time on the hosted function limit is unmeasured.
- Gender totals are hidden if any one group is under 10 (by design, DECISIONS 24).
- A threat the word filter does not catch can be pushed out of the evidence by 30 later messages (the spec's limit).
- A report left unread for 180 days loses its evidence; a hidden account must then be restored from the People tab.
- The maintenance function's dedicated secret is unit tested; only the service-key path ran against the stack.
- Going back during a photo upload is not tested.
