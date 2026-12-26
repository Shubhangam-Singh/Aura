# Handoff

Updated: 2026-12-25 UTC by Claude Code
Branch: polish/android   Phase: FINAL_POLISH section 7   Pull requests 2, 3 and 4 are merged

## Next step
Pull request 5. Both second reviews are fixed, and the full emulator test passes (run 51886079446, commit ef3a488; run it once more on
`main` at the end, because the app's JavaScript changed a little after it). The **final demo build is run 51888219632** (commit
a28ad47). An earlier demo file opened and worked on the emulator up to the event code
(51886064791; the flow's mistake, fixed). When the final build is done, walk through that very file: `what=demo`,
`build_from=51888219632`. Only when that passes: put its link in `README.md`, merge, work through `FINAL_POLISH.md` section 9 on a
fresh clone, and send the final report. The owner has the untested build of run 51879873273 and knows it.

Network block, reported and not worked around: GitHub keeps workflow artifacts on `*.blob.core.windows.net`, which the coding
session may not reach. Job logs can be read, but the emulator's pictures and video cannot be opened from there. The owner can
download `emulator-run` from the run's page, or allow the host. A job that copied them to a release was removed for this reason.

The workflow may not create releases either (`403 Resource not accessible by integration`), so the demo APK is a run artifact.

Emulator, run 9: all flows passed, with a weaker log check than now. Results are in `docs/POLISH.md` section 7.
First fields on Android: the lost cursor came from `Settle` (`collapsable={false}`), the closed keyboard from the field before (`useFirstFocus`).

## Status
- Phases 0 to 8 are on `main`. The polish pass (`FINAL_POLISH.md`) is in progress.
- Done: baseline and the section 2 bugs (`docs/POLISH.md` lists the test for each).
- `pnpm e2e [times]` runs all journeys. `apps/mobile/e2e/capture.mjs` takes pictures of 97 states from the demo (`AXE=1` adds accessibility checks).

## Checks
| Check | Result | When |
|---|---|---|
| Typecheck, lint | pass | 2026-12-25, fresh clone |
| Unit tests (shared 25, web 5, mobile 96) | pass | 2026-12-25, fresh clone |
| Database tests (pgTAP, local Supabase) | 371 pass, also after the API tests | 2026-12-25 |
| API tests (journey, races, sign-in, cleanup) | 11 pass | 2026-12-25 |
| All 12 journeys and the break-it list, real local server | pass, 3 times in a row | 2026-12-25 |
| Accessibility (axe), app and website | clean | 2026-12-25 |
| Android JavaScript bundle | compiles in CI | 2026-12-25 |
| Load test, 300 joins in 5 minutes, local | p95 join 34 ms, no errors | 2026-12-25 |
| Secret scan | clean | 2026-12-25 |
| Android flows on an emulator, Android 14 (run 12) | pass | 2026-12-26 |
| Real phone, iPhone, EAS build, hosted project | **not run** | |

## Faked or temporary
- `packages/shared/src/identity.json`: placeholder support email and bundle ID.
- Demo mode (`EXPO_PUBLIC_DEMO_MODE=1`) is in-memory and refuses to start in a production build.
- Push: `PUSH_PROVIDER=fake` only when `APP_ENV=development`. Real push is untested.
- Legal pages are drafts marked for a lawyer.

## Known problems
- None open that are critical or important. Minor ones and unverified items: `docs/REVIEW.md`.
- The last review round's fixes (report counting) are tested but were not re-reviewed.
- Here only: `public.ecr.aws` is blocked (`export SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`), `expo install`
  needs `EXPO_OFFLINE=1`, and Docker is started with `dockerd &`.

## Waiting on the owner
Accounts and money: Supabase, email (SMTP) provider, domain, web hosting, Apple and Google developer accounts.
Settings: `PILOT_EMAIL_DOMAIN` (database row, see runbook), support email, bundle ID, `MAINTENANCE_SECRET`,
`EAS_PROJECT_ID` if push is wanted. People: moderators, door staff, a lawyer, Hindi and Tamil reviewers for
the word filter. Phone tests in `docs/PILOT.md`.

## Run it
See README.md. Short form:

    pnpm install && pnpm db:start && pnpm db:reset
    pnpm typecheck && pnpm lint && pnpm test && pnpm db:test && pnpm api:test && pnpm secrets:scan

## Recent decisions
`docs/DECISIONS.md` items 17 (quiet under review), 18 (locked names), 23 (offline cache), 26 (who can hide).
