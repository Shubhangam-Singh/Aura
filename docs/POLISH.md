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
| 8 | Tabs warnings, Android back | done | console clean; Android back is checked in section 7 |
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
