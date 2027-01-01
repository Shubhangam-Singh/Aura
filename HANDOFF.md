# Handoff

Updated: 2027-01-01 UTC by Claude Code
Branch: polish/after-first-event   Phase: the real app in a private test on 4 to 5 Android phones, led by the owner

## Next step
The hosted server works: the owner signed up on a phone, is moderator, made an event and joined it. **Every merge into `main` changes the
live database and the live website (Vercel).** Ask the owner before each merge. `identity.json` holds the real support email and app ID;
`apps/mobile/live.env` the public server values. Workflow "Android": `what=real` builds the real app and opens it without sending an email.
This branch: a warmer look (`Glow`, `Halo`, names on the room cards) and fixes from the first event: the host screen says when a code does
not work yet, a long poster code no longer covers the QR code, a new event starts now. No database change. Open: the owner's OK to merge.
Checked here on 2027-01-01: typecheck, lint, unit tests, 22 journeys, website journey, 99 app states at 390 and 320 px (axe at 320).

The final demo app is run 51888219632 (artifact 17889408966, linked in `README.md`, until 26 March 2027).

Network block, reported and not worked around: GitHub keeps workflow artifacts on `*.blob.core.windows.net`, which the coding
session may not reach. Job logs can be read, but the emulator's pictures and video cannot be opened from there. The owner can
download `emulator-run` from the run's page, or allow the host. A job that copied them to a release was removed for this reason.

The workflow may not create releases either (`403 Resource not accessible by integration`), so the demo APK is a run artifact.

Emulator: every flow and check passes (run 51896872487). All runs are listed in `docs/POLISH.md` section 7.
First fields on Android: the lost cursor came from `Settle` (`collapsable={false}`), the closed keyboard from the field before (`useFirstFocus`).

## Status
- Phases 0 to 8 and the polish pass (`FINAL_POLISH.md`) are on `main`. `docs/POLISH.md` lists every item with its test.
- `pnpm e2e [times]` runs all journeys. `apps/mobile/e2e/capture.mjs` takes pictures of 99 states from the demo (`AXE=1` adds accessibility checks).

## Checks
| Check | Result | When |
|---|---|---|
| Typecheck, lint, secret scan | pass | 2026-12-26, fresh clone |
| Unit tests (shared 25, web 5, mobile 99) | pass | 2026-12-26, fresh clone |
| Database tests (pgTAP, local Supabase) | 371 pass, before and after the others | 2026-12-26, fresh clone |
| API tests (journey, races, sign-in, cleanup) | 11 pass | 2026-12-26, fresh clone |
| All 12 journeys and the break-it list, real local server | 66 of 66, website 3 of 3, three times in a row | 2026-12-26, fresh clone |
| Accessibility (axe), 99 app states at two sizes, 17 website screens | clean | 2026-12-26, fresh clone |
| Android flows on an emulator, Android 14 | pass | 2026-12-26 |
| The demo APK, opened and walked through on the emulator | pass | 2026-12-26 |
| Load test, 300 joins in 5 minutes, local | p95 join 34 ms, no errors | 2026-12-25 |
| Real phone, iPhone, EAS build, hosted project, real email | **not run** | |

## Faked or temporary
- Demo mode (`EXPO_PUBLIC_DEMO_MODE=1`) is in-memory and refuses to start in a production build.
- Push: `PUSH_PROVIDER=fake` only when `APP_ENV=development`. Real push is untested.
- Legal pages are drafts marked for a lawyer.

## Known problems
- None open that are critical or important. Minor ones and unverified items: `docs/REVIEW.md`.
- The very last fixes (the choice shown in the Me tab, the spinner) are tested but were not reviewed again.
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
