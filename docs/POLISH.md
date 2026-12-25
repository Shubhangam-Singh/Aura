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
| 12 | Fresh attack on the report functions | todo | |
| 13 | Found here: the web build downloads its QR reader from a third-party CDN | done | browser builds use code entry only (`Scan.tsx`) |
