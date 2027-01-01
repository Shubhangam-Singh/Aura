# Handoff

Updated: 2027-01-01 UTC by Claude Code
Branch: polish/after-first-event   Phase: the real app in a private test on 4 to 5 Android phones, led by the owner

## Next step
The hosted server works: the owner signed up on a phone, is moderator, made an event and joined it. **Every merge into `main` changes the
live database and the live website (Vercel).** Ask the owner before each merge. `identity.json` holds the real support email and app ID;
`apps/mobile/live.env` the public server values. Workflow "Android": `what=real` builds the real app and opens it without sending an email.
This branch: a warmer look (`Glow`, `Halo`, names on the room cards) and fixes from the first event: the host screen says when a code does
not work yet, a long poster code no longer covers the QR code, a new event starts now. No database change. Open: the owner's OK to merge
pull request 8.

The real app with the new look: run 53197217421 (artifact 18425830676, until 1 April 2027), built from 05f7996. Later commits only stop the
welcome aura behind the sign-in screens. It installs over the one before: same app ID, and the same key, which is the public debug key of
the Expo template. That is fine for a private test and never for a store. Later the owner wants iOS, built by someone with an Apple account.

Supabase's GitHub link does read `config.jsonc`: it made the tables and deployed the functions (`maintenance` answers 200 every minute).

The final demo app is run 51888219632 (artifact 17889408966, linked in `README.md`, until 26 March 2027).

Network block, reported and not worked around: GitHub keeps workflow artifacts on `*.blob.core.windows.net`, which the coding
session may not reach. Job logs can be read, but the emulator's pictures and video cannot be opened from there. The owner can
download `emulator-run` from the run's page, or allow the host. A job that copied them to a release was removed for this reason.

The workflow may not create releases either (`403 Resource not accessible by integration`), so the demo APK is a run artifact.

Emulator: every flow and check passes with the new look (run 53197219900). Earlier runs are listed in `docs/POLISH.md` section 7.
First fields on Android: the lost cursor came from `Settle` (`collapsable={false}`), the closed keyboard from the field before (`useFirstFocus`).

## Status
- Phases 0 to 8 and the polish pass (`FINAL_POLISH.md`) are on `main`. `docs/POLISH.md` lists every item with its test.
- `pnpm e2e [times]` runs all journeys. `apps/mobile/e2e/capture.mjs` takes pictures of 99 states from the demo (`AXE=1` adds accessibility checks).

## Checks
| Check | Result | When |
|---|---|---|
| Typecheck, lint, secret scan | pass | 2027-01-01 |
| Unit tests (shared 25, web 7, mobile 112) | pass | 2027-01-01 |
| Database and API tests (371 and 11) | pass | 2027-01-01 in CI |
| All 12 journeys and the break-it list, real local server | 22 of 22 and the website, once (three times on 2026-12-26) | 2027-01-01 |
| Accessibility (axe), 99 app states at two sizes | clean | 2027-01-01 |
| Accessibility (axe), 17 website screens | clean | 2026-12-26 |
| Android flows on an emulator, Android 14 | pass | 2027-01-01 |
| The real APK, opened up to the email on the emulator | pass | 2027-01-01 |
| The demo APK, opened and walked through on the emulator | pass | 2026-12-26 |
| Load test, 300 joins in 5 minutes, local | p95 join 34 ms, no errors | 2026-12-25 |
| Hosted server, real email, an Android phone | works, by the owner's word; the new look has not been seen on a phone | 2027-01-01 |
| iPhone, EAS build, notifications, TalkBack | **not run** | |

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
Done: Supabase, email through a Gmail account, web hosting, the settings and secrets of `docs/RUNBOOK.md`.
For a real event: an email service (Gmail is only for the test), a domain, Apple and Google developer accounts,
`EAS_PROJECT_ID` if push is wanted. People: moderators, door staff, a lawyer, Hindi and Tamil reviewers for
the word filter. Phone tests in `docs/PILOT.md`.

## Run it
See README.md. Short form:

    pnpm install && pnpm db:start && pnpm db:reset
    pnpm typecheck && pnpm lint && pnpm test && pnpm db:test && pnpm api:test && pnpm secrets:scan

## Recent decisions
`docs/DECISIONS.md` items 17 (quiet under review), 18 (locked names), 23 (offline cache), 26 (who can hide).
