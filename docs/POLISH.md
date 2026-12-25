# Polish checklist

From `FINAL_POLISH.md`. Status: todo, done, not run (with the reason).
Baseline on `5b1e26a`, clean database: 298 database, 10 API, 72 unit tests pass. After `api:test`, `db:test` fails (bug 2).

## Section 2: confirmed bugs
| # | Bug | Status | Test |
|---|---|---|---|
| 1 | Restored account hidden again by one report | done | db/100 |
| 2 | `db:test` fails after `api:test` | done | `tests.clean()`; run clean, after `api:test`, twice in a row |
| 3 | Rotating aura shows cut corners | todo | |
| 4 | Match circles touch the edges at 320 px | todo | |
| 5 | Selfie preview below the fold | todo | |
| 6 | Main buttons behave differently | todo | |
| 7 | No way back in onboarding | todo | |
| 8 | Tabs warnings, Android back | todo | |
| 9 | Placeholder support address in production | todo | |
| 10 | Web: Sign out before sign-in, plain 404 | todo | |
| 11 | Open minor: web resend, host wake lock, email rule at sign-in, restricted download, full export, older messages, `supabaseApi` tests | todo | |
| 12 | Fresh attack on the report functions | todo | |
| 13 | Found here: the web build downloads its QR reader from a third-party CDN | todo | |
