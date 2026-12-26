# Polish checklist

From `FINAL_POLISH.md`. Status: todo, done, not run (with the reason).
Baseline on `5b1e26a`, clean database: 298 database, 10 API, 72 unit tests pass. After `api:test`, `db:test` fails (bug 2).

## Section 2: confirmed bugs
| # | Bug | Status | Test |
|---|---|---|---|
| 1 | Restored account hidden again by one report | done | db/100 |
| 2 | `db:test` fails after `api:test` | done | `tests.clean()`; run clean, after `api:test`, twice in a row |
| 3 | Rotating aura shows cut corners | done | app: corners at every 5° and five shapes |
| 4 | Match circles touch the edges at 320 px | done | app: margin at 280 to 800 px |
| 5 | Selfie preview below the fold | done | screenshot 320x640; frame fills the height left |
| 6 | Main buttons behave differently | done | `MainAction`; app: sign-in, onboarding |
| 7 | No way back in onboarding | done | app: Back keeps entries; screenshots |
| 8 | Tabs warnings, Android back | done | console clean; Android's Back from a chat, Me and Inbox: flow `06b-back`, section 7 |
| 9 | Placeholder support address in production | done | app and build guard: `readConfig`, `next.config.ts`, `app.config.ts` |
| 10 | Web: Sign out before sign-in, plain 404 | done | browser; checked again in section 4 |
| 11 | Open minor: web resend, host wake lock, email rule at sign-in, restricted download, full export, older messages, `supabaseApi` tests | done | app: `supabaseApi.test.ts`, download, email rule; db/100 export |
| 12 | Fresh attack on the report functions | done | 3 critical, 10 important, 11 minor found; db/110, db/120, API race and journey tests |
| 13 | Found here: the web build downloads its QR reader from a third-party CDN | done | browser builds use code entry only (`Scan.tsx`) |

### Section 2 review, round 1
Two fresh agents. Bug and safety: 24 findings. Fixed here: 1 to 8, 10 to 23. 9 is limited by the spec (30 messages): flagged ones are now kept first.
24 (no message when older chat messages fail to load) is fixed with the new chat screen in section 4.
Design: 17 findings. Fixed here: 1, 2, 7, 8, 9, 12, 13, 14, 15. The shared parts (3, 4, 5, 6, 10, 11, 16, 17) are fixed in section 3.

Round 2 (bug and safety): 7 important, 11 minor, no critical. All 18 fixed; the reporting rule was replaced by a simpler one
(`docs/DECISIONS.md`). Tests: db/110 (50 checks), app sign-in.

Round 3 (bug and safety): no critical, nothing that blocks a merge, one borderline and five minor. All fixed except one that
needs a report left unread for 180 days (its evidence is then gone, and a hidden account must be restored from the People tab).

## Section 3: visual foundation
| Item | Status | Where |
|---|---|---|
| Icons (Lucide, ISC, generated once for app and web) | done | `scripts/make-icons.mjs`, `packages/shared/src/icons.ts` |
| App identity: icon, adaptive, single colour, splash, notification, favicon | done | `scripts/make-app-icons.mjs`; looked at 48 px, round and single colour |
| Header, rows, sections, toast, skeletons, field, send bar, sheet | done | `apps/mobile/src/ui` |
| Rhythm: main button lowest on every screen, fade above it, no stranded last word | done | `MainAction`, `Screen`, `tidy` |
| Motion 150 to 250 ms, haptics on join, send and match, reduced motion | done | `theme.ts`, `haptics.ts`; haptics **not run** on a phone |
| Demo people drawn in code, every state opens from a link | done | `apps/mobile/src/demo` |

## Sections 4 and 5: every screen, every state
Looked at by hand at 390x844, 320x640, 430x932 and with text at 200% (390x844 and 320x640), 97 states each:
`node apps/mobile/e2e/capture.mjs <folder> 390x844,320x640 "" 1`. It also fails on console problems and sideways overflow.

| Screen | Status | States seen |
|---|---|---|
| Welcome, email, code | done | empty, wrong address, wrong code |
| Birth date, name, preferences, photos, vibes, intent, selfie, terms | done | first use, locked, two photos, rejected selfie, picture taken, sent, menu |
| Home | done | approved, waiting, photo refused, selfie refused, selfie needed, loading, offline |
| Scan, join | done | wrong code, bad link, room full, Open, Quiet, Aura only. The camera view itself is **not run** (needs a phone) |
| Room | done | many (300), few, one, empty, Quiet, long names, loading, time up, visibility sheet |
| Profile | done | photo, aura only, long name, sent, matched, gone, offline, menu |
| Compliment | done | chosen, limit reached, refused, sent |
| Inbox | done | many, one, long names, empty, loading, offline, server error |
| Match | done | filmed frame by frame |
| Chat | done | grouped, top, typing, failed, ended, blocked, loading, menu |
| Me, edit, safety centre, report | done | unsaved changes, delete, empty, offline, urgent, received |
| Suspended, banned, under 18, legal, missing page | done | |
| Website, host screen, moderator panel | done | 1280 px and phone, `apps/web/e2e/web-admin.mjs` |

### Sections 3 to 5 review, round 1
Two fresh agents. Bug and safety: 5 important, 9 minor. Design: 7 important, about 20 minor. No critical. All important ones are fixed
with tests, among them: a held key approved several people, the confirm dialog had the dangerous button focused, a lost answer
to Join left someone visible while the app said otherwise, and a room that ended by itself gave no explanation.
Left as they are: hosts stay visible on event cards (few events in a pilot), and one line of vibes leaves a strip on some cards.

Round 2: bug and safety 3 important, 7 minor; design 2 important, 9 minor. No critical. All important ones fixed. The worst was a
fix from round 1 that never worked ("Leave without saving"): its unit test replaced the broken part, so there is now a browser
check too (`capture.mjs`, `edit-left`).

Round 3: 2 important, 5 minor, no critical, all fixed: a failed decision no longer moves the moderator's queue on, and while
Join has no answer Home says that it is checking. Requests now give up after 20 seconds instead of hanging.

## Section 6: end to end, break it, performance, accessibility
`pnpm e2e 3` runs every journey three times, in a real browser against the real local server. No retries anywhere.

| # | Journey | Status |
|---|---|---|
| 1 | New person, closed halfway, approval by itself on screen, join | done |
| 2 | Two people: compliment, accept, chat both ways, new message arrives by itself | done |
| 3 | Both at the same moment: one match | done |
| 4 | Pass, expire, no answer: identical to the sender. Block: identical to someone who left. Sent list, matches, a second try, profile, room and Inbox are compared | done |
| 5 | Quiet and Aura only: the server's own answers, and guessed photo addresses | done |
| 6 | Time runs out and the event ends while the room is open; the old code fails; second event | done |
| 7 | Block and unmatch while the others have the chat open: both read the same words. Report, and a suspension arrives by itself | done |
| 8 | Selfie rejected and redone, main photo changed in a room | done |
| 9 | Suspended, banned, restored; same account on two devices | done |
| 10 | Airplane mode while joining, complimenting, chatting and browsing; an answer that never comes, for Join and for a compliment | done |
| 11 | Delete from the app and from the web, sign up again after both | done |
| 12 | Host screen and moderator panel from creating an event to ending it | done (`apps/web/e2e/web-admin.mjs`) |

A journey fails on anything a page prints and on any server error. Break it (`13-break-it.test.mjs`): 22 addresses opened signed
out, waiting, suspended and in a room; every main button tapped twice (Join, Continue, Compliment, Say hi, Send, Report, Save,
Leave); going back during Join, Send, Report, Save and Delete; emoji, Hindi, Tamil, markup, 700 letters, only spaces; clocks two
hours fast and three slow in other time zones; keyboard only. **Not covered:** going back during a photo upload.

Bugs this found and fixed: a quick second tap on another button was swallowed, "Report undefined" from a link without a person,
a no-break space put into people's own messages, a hanging Join, and an R typed into the reject reason by the shortcut itself.

Performance, 300 people, processor slowed 4 times, demo release build in Chromium (`apps/mobile/e2e/perf.mjs`):

| | Before | After |
|---|---|---|
| Frames per second while flinging | 47.5 | 56 |
| Longest hitch | 167 ms | 117 ms |
| Memory before and after the scroll | 13.3 to 15.9 MB | 12.9 to 14.8 MB |
| Cards that exist at once | 36 of 300 | 36 of 300 |

A real phone is **not measured**. Off screen: a room that is not in front asks for nothing (measured by the reviewer: 0 requests in
22 seconds), a chat follows the same rule, and the turning aura stops (0 changes to the page in 4 seconds).

Accessibility: axe finds nothing on 17 website screens at 1280 px, sign-in and authenticator included, nor in 99 app states at 390
and 320 px (contrast included). For the app five rules are off, with the reasons in `capture.mjs`: three about headings and
landmarks of web pages, one about names that add punctuation to the visible words, one about scrolling with Tab.
Words over pictures measure 9:1 or more. By hand: a sheet keeps the focus, Escape closes it, and focus goes back.
TalkBack is **not run** (needs a phone).

Review: design found nothing critical or important, 12 minor (11 done). Bug and safety found no app bug that exposes, strands or
loses anything, but seven claims here that the tests did not prove. The tests now prove them, or the claim is narrower.

## Section 7: Android
Workflow: `.github/workflows/android.yml`, started by hand only, included runners only, with a time limit of 30 to 60 minutes for each job.

| Part | Result |
|---|---|
| Demo APK | built in 33 minutes (run 51859580259), 61 MB, 28 MB as a zip. The check found the right name and bundle ID and no server address or key. No location, microphone or overlay permission. Not yet installed on a phone |
| Attaching it to a release | **not done**: `HTTP 403: Resource not accessible by integration`. It is downloaded from the run's page |
| App for the emulator | built in 16 minutes, same run |
| Emulator run 1 and 2 | stopped by the setup: disk full (`No space left on device`), then the first load of the code took too long |
| Emulator run 3 | the app runs and Welcome is complete; the development warning bar about reduced motion covered "Get started" |
| Emulator run 4 | Android's own System UI froze while the code compiled beside it. It now compiles before the emulator starts |
| Emulator run 5 | sign-up passes. At the birth date the first box did not have the cursor, so the typed digits were lost. A flaw of the app, see run 7 |
| Emulator run 6 | onboarding, photo picker, closing and reopening, selfie camera and approval pass. Joining failed because the runner fetched the 30-second code too early; it now hands over a fresh one |
| Emulator run 7 | joining and the compliment pass. The first fix for the cursor (asking again later) did not work and was removed. Cause: `Settle` ignores taps for 350 ms, and when that ends Android folded the view away and rebuilt the step; `collapsable={false}` keeps it. Chat failed because the runner froze during a flow, so nobody could answer |
| Emulator run 8 | the phone's System UI froze while starting, before the app was opened. Fewer pixels, filming only once it is calm |
| Emulator run 9 (51873573122) | **all flows pass**, Android 14: sign-up with the keyboard open, code, birth date with the cursor in the first box, the phone's Back button, photo picker, closing and reopening, selfie camera, scan view, typed code, room, compliment, chat both ways, a sheet closed with Back, report, leave, delete. No crash or error in the phone's log |
| Emulator run 10 (51879889327), stricter checks | everything passes up to the room, safe areas and the whole phone log included. At the birth date the keyboard was closed (see run 11). The screenshot check expected a black picture, but the phone gives none |
| Emulator run 11 (51882541264) | **every flow passes**, with Back from a chat, Me and Inbox, safe areas on Home, the room and a chat, screenshots blocked in the room and a chat, and no crash or error in the whole phone log. Two checks failed, both the test's own doing: the code screen counts down every second and could not be read, and typed key presses look like a plugged-in keyboard, so Android opens none on the next screen (`ReactEditText.kt`, `isInTouchMode`). Now the last digit is touched on the on-screen keyboard. React Native's source does show that a field that goes closes the keyboard, so `useFirstFocus` lets the next field wait for that |
| First start of the exact demo APK (51879873273) | **crashed at once**, while loading React Native's own native code (`SoLoader`). The emulator, not the app (confirmed by run 51883975562: `couldn't find DSO to load: libreactnative.so`, looked for in `lib/x86_64`, installed as `arm64-v8a`): `SoLoader` looks only in the folder of the first processor type a device lists, the emulator lists x86_64 first, and the file held only code for phones. Now it holds x86_64 too, so the emulator runs the very file people download, and the build checks that every folder has its code. The phones' own part of that code has still never run anywhere |
| Emulator run 12 (51886079446, commit ef3a488) | **every flow and every check passes**: the last digit of the code touched on the on-screen keyboard, cursor and keyboard ready for the code, the birth date, the first name and the event code; Back from a chat, Me and Inbox; screenshots possible at the birth date, blocked in the room and a chat; 82,391 lines of the phone's log without a crash or an error of the app |
| First walk through an exact demo file (51886064791) | **it opens and works**: sign-up, code, birth date and name with the keyboard open, photo picker, selfie camera, scan view, no crash or error in 84,567 lines of the phone's log. It stopped at the event code because the flow looked for an ordinary space where the app has a no-break one |
| Second walk (51892462351), the **final demo file** (build 51888219632, artifact 17889408966) | passes up to and with the room: event code, joining, safe areas, screenshots blocked, no crash or error in 67,604 lines of the phone's log. It stopped after the compliment because the flow looked for "You said", which the demo replaces by "Open chat" after five seconds; the flow now waits for that |
| Third walk (51894347451), the **final demo file** | **passes every flow from sign-up to two chats**: the compliment, Kabir's hi and his answer, Riya's compliment; no crash or error in 66,521 lines of the phone's log. The safe area check failed by its own mistake: Android also lists bars from before the screen size was changed, and the check took the first. Its passes in run 12 and in the second walk were measured against such old bars and count for nothing; those in runs 10 and 11 fit the screen. It now compares only bars that fit |
| Fourth walk (51896369093), the **final demo file**, corrected check | **everything passes**: every flow from sign-up to two chats, cursor and keyboard for the code, the birth date and the first name, safe areas in the room and a chat (720 x 1600, bars at 42 and 1558), screenshots blocked, no crash or error in 72,739 lines of the phone's log |
| Last emulator run (51896872487, commit 5a1bad1) | **everything passes**: every flow; cursor and keyboard for the code, the birth date, the first name and the event code; safe areas on Home, the room and a chat (720 x 1600, bars at 42 and 1558); screenshots possible at the birth date, blocked in the room and a chat; Back from a chat, Me and Inbox; the account gone from the server; no crash or error in 101,709 lines of the phone's log |
| Two runs without a result | 51895275222 was stopped because its safe area check was wrong; 51896367377 never started the phone, because another connection on GitHub's machine had the database's port (`address already in use`). The workflows now keep those ports free |
| Pictures and video of the emulator | **not looked at**: artifact downloads come from `*.blob.core.windows.net`, which this session may not reach. The app blocks screenshots of the room, profiles, Inbox and chats, so those frames are black for the owner too |
| **Not verified by any run** | how fonts, icon and splash look on Android; scanning a real QR code; haptics; notifications; TalkBack; a real phone |

Review: bug and safety found 5 important and 9 minor, design 3 important and 10 minor, none critical. The important ones: the demo APK
had never been started; the crash check missed native crashes and most errors, and read only the end of the log; Back was not checked
from tabs; safe areas were neither checked nor listed; a test would fail once the real identity is filled in; friends could not reach
the demo; the demo promised a reviewer it does not have. Run 9's "no crash" was therefore only as strong as the old check.

Second round, design: nothing critical, 4 important, 5 minor, all fixed. The demo still said "Send for checking" and "Checked"; steps
for friends started with a zip they do not have; a sheet on a small phone was cut off above an empty strip; two of the pictures for
the final report did not compare like with like.

Found by the second walk: a person's aura kept turning behind their photo, unseen, for as long as the profile was open. Now it turns
only when it is what people see (`Portrait.tsx`, app test). The final demo file is older than this one line.

Second round, code: nothing critical, 4 important, 6 minor, all fixed. Two were flaws of the app and the website, made on the same day:
"Ask me each time" lasted for one event only (now `ask` in `prefs.ts`, app test), and in the moderator panel the page jumped up every
20 seconds while someone was writing (now only the row of tabs moves; journey 12 writes a note and waits for the refresh). Two were weak
tests: the crash check passed when the phone's log stopped early (now it must reach an end marker), and a website test would have
failed once the real identity is filled in. Limit: in the demo, a release build, React Native does not report rejected promises, so
its walk cannot see those; the emulator test, a development build, can.

Third round, one fresh agent for code and wording: all eight important findings of round 2 are fixed. One new important one, older than
this section: the Me tab stays in memory and went on showing the choice from before a join, and changing one thing there could save
*Open* over *Quiet*. It now reads the choice again on every return (app test, journey 13). Minor and fixed: the demo warned of leaving
the room when a photo is replaced, which it does not do; the Android scripts had the placeholder bundle ID written into them.

Found by the last accessibility run: the turning circle in a busy button had no name for screen readers, seen only when a picture fell
into that half second. Every spinner is now skipped by them, because what it stands in already says that it is busy (`Spinner.tsx`), and
a busy button is one of the photographed states (`email-busy`; it fails without the fix).

## Section 9: the stop list
Checked on 2026-12-26 on a fresh clone of commit a0cdcc4. After it, only documents changed.

| Item | Result |
|---|---|
| Every bug in section 2 fixed, with a test | done, table in section 2 |
| Every screen and every state | done, tables in sections 4 and 5; 99 states photographed at two sizes |
| All 12 journeys, three times in a row | pass: 22 tests, 66 of 66, and the website journey 3 of 3 |
| Typecheck, lint, secret scan | pass |
| Unit tests | pass: 129 (shared 25, website 5, app 99) |
| Database and server tests, in any order | pass: 371 and 11; on the data the journeys left behind, after a reset, and in turns |
| Accessibility rules | pass: 99 app states at 390 and 320 px, 17 website screens |
| Android emulator | passes: run 51896872487 on commit 5a1bad1. After it, only what a screen reader hears of a busy button changed |
| Demo APK | can be downloaded (link in `README.md`); run 51896369093 opened that very file and passed. It is older than the last two small fixes |
| Reviewers | nothing critical or important open. The last important finding was fixed after the third and last round: tested, not reviewed again |
| Placeholders, icons, console | none left by us. On purpose: the support address and the legal drafts, which are the owner's; a store build refuses the placeholder address |
| Documents | `README.md`, `HANDOFF.md`, `docs/REVIEW.md`, `docs/PILOT.md` match the app |

**Not verified:** any real phone or iPhone, real email and notifications, a hosted server, scanning a printed or projected QR code, TalkBack,
haptics, and how it looks on Android (the emulator's pictures could not be opened from the coding session).
