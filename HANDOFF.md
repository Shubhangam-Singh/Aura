# Handoff

Updated: 2026-12-25 UTC by Claude Code
Branch: ss2005/brave-dirac-82wnge   Phase: database (spec phases 2, 5-7 server side)   Pull request: none

## Next step
Build the mobile app in `apps/mobile` (routes in `app/`, logic in `src/`), against `packages/shared`.

## Status
- Done: workspace; Supabase schema, rules, storage, realtime, jobs (`supabase/migrations`); 5 edge functions;
  pgTAP (`supabase/tests`), API journey and race tests (`supabase/tests-api`); shared package with tests.
- Not started: mobile app, web app (admin, host, legal), CI, docs (SECURITY, RUNBOOK, PILOT, REVIEW), review agents.

## Checks
| Check | Result | When |
|---|---|---|
| Typecheck (shared) | pass | 2026-12-25 |
| Lint | pass | 2026-12-25 |
| Shared tests | 20 pass | 2026-12-25 |
| Database tests (pgTAP, real local Supabase) | 198 pass | 2026-12-25 |
| API journey and race tests | 5 pass | 2026-12-25 |
| Tried on a real phone | not run | |

## Faked or temporary
- `supabase/seed.sql` is a placeholder.
- `packages/shared/src/identity.json` has a placeholder support email and bundle ID.

## Known problems
- `public.ecr.aws` and `ghcr.io` are unreachable here. Use `export SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.
- `npx expo install` needs `EXPO_OFFLINE=1` here (api.expo.dev is blocked).
- Docker must be started by hand in this container: `dockerd &`.

## Waiting on the owner
Nothing blocking yet.

## Run it
    pnpm install
    pnpm db:start && pnpm db:reset && pnpm db:test && pnpm api:test
    pnpm typecheck && pnpm lint && pnpm test && pnpm secrets:scan

## Recent decisions
See docs/DECISIONS.md, items 6, 12, 13, 14.
