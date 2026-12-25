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
