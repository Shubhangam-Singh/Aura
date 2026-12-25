# Handoff

Updated: 2026-12-25 UTC by Claude Code
Branch: polish/e2e   Phase: FINAL_POLISH section 6   Pull requests: 2 and 3 are merged

## Next step
Sections 2 to 5 are on `main`. This branch holds section 6 (journeys, performance, accessibility) and the first version of the Android workflow. Review, merge, then start the workflow (section 7) with `gh api`.

## Status
- Phases 0 to 8 are on `main`. The polish pass (`FINAL_POLISH.md`) is in progress.
- Done: baseline and the section 2 bugs (`docs/POLISH.md` lists the test for each).
- `pnpm e2e [times]` runs all journeys. `apps/mobile/e2e/capture.mjs` takes pictures of 97 states from the demo (`AXE=1` adds accessibility checks).

## Checks
| Check | Result | When |
|---|---|---|
| Typecheck, lint | pass | 2026-12-25, fresh clone |
| Unit tests (shared 25, web 4, mobile 88) | pass | 2026-12-25, fresh clone |
| Database tests (pgTAP, local Supabase) | 371 pass, also after the API tests | 2026-12-25 |
| API tests (journey, races, sign-in, cleanup) | 11 pass | 2026-12-25 |
| All 12 journeys and the break-it list, real local server | pass, 3 times in a row | 2026-12-25 |
| Accessibility (axe), app and website | clean | 2026-12-25 |
| Android JavaScript bundle | compiles in CI | 2026-12-25 |
| Load test, 300 joins in 5 minutes, local | p95 join 34 ms, no errors | 2026-12-25 |
| Secret scan | clean | 2026-12-25 |
| Maestro flows, real phone, EAS build, hosted project | **not run** | |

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
