# Aura

The dating app for tonight's event. Scan a code, see who is there and open to meeting, send one kind
compliment. Adults only. "Aura" is a working name: change it in `packages/shared/src/identity.json`.

**Code complete is not ready for real people.** Read `docs/PILOT.md` first.

## What you need
- Node 22 (`.nvmrc`) and pnpm 10.28 (`corepack enable`)
- Docker, running (for local Supabase)
- `psql` for `scripts/make-admin.sh`
- For a phone: the same Wi-Fi as your computer, and Expo's free tooling

## From clone to running app

    pnpm install
    pnpm db:start          # first run downloads images; prints URLs and keys
    pnpm db:reset          # applies migrations and 60 invented people

If images fail to download from public.ecr.aws: `export SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.

Create the two env files using the `API_URL` and `PUBLISHABLE_KEY` (or `ANON_KEY`) printed by `db:start`
(see `.env.example`):

    apps/mobile/.env      EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, EXPO_PUBLIC_WEB_BASE_URL,
                          EXPO_PUBLIC_PILOT_EMAIL_DOMAIN=college.test
    apps/web/.env.local   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
                          NEXT_PUBLIC_PILOT_EMAIL_DOMAIN=college.test

(A live event must be limited to an email domain; this prefills it in the admin panel.)

Then:

    pnpm --filter @aura/mobile web      # the app in a browser, http://localhost:8081
    pnpm --filter @aura/web dev         # admin, host and legal pages, http://localhost:3000

Sign-in codes arrive in the local inbox at http://127.0.0.1:54324 (nothing is really emailed).
The seeded "Demo Fest" admits only `@college.test` addresses, so sign up as `you@college.test`.

## Become an admin, and run an event
1. Sign up once **in the app** with your address.
2. `scripts/make-admin.sh you@college.test`
3. Open http://localhost:3000/admin, set up the authenticator step, then approve selfies and create events.
4. Add yourself as host, open the event's code screen, and in the app choose **Enter code instead**.

## On your phone
Set `EXPO_PUBLIC_SUPABASE_URL=http://<your computer's LAN address>:54321` in `apps/mobile/.env`, then:

    pnpm --filter @aura/mobile exec expo start --go    # scan the QR with Expo Go (SDK 58)

To show the app with no server at all (made-up data, development only):

    EXPO_PUBLIC_DEMO_MODE=1 pnpm --filter @aura/mobile exec expo start --go     # event code: PARTYNGHT7

Android screenshot blocking and notifications need a development build (needs a free Expo account):

    cd apps/mobile && npx eas build --profile development --platform android

For push notifications also run `npx eas init`, set the printed id as `EAS_PROJECT_ID` when building, set up
Android credentials when EAS asks, and set the function secret `PUSH_PROVIDER=expo`. Not tested.

## Checks

    pnpm typecheck && pnpm lint && pnpm test    # app, shared, web
    pnpm db:test                                # database rules (pgTAP)
    pnpm api:test                               # journey, races and sign-in through the real API
    pnpm secrets:scan
    # Browser walkthroughs need Playwright once: pnpm add -w -D playwright && pnpm exec playwright install chromium
    node apps/mobile/e2e/web-journey.mjs /tmp/shots     # needs `pnpm --filter @aura/mobile web`
    node apps/web/e2e/web-admin.mjs /tmp/shots          # admin walkthrough (needs `pnpm --filter @aura/web dev`)
    node scripts/load-test.mjs 300 300                  # 300 people over 5 minutes

## Map
| Path | What |
|---|---|
| `apps/mobile` | Expo app. Routes in `app/`, everything else in `src/` |
| `apps/web` | Next.js admin panel, host screen, legal pages, account deletion |
| `packages/shared` | Constants, validation, aura generator, legal text, DB types |
| `supabase` | Migrations (all the rules), edge functions, tests, seed, review demo |
| `docs` | DECISIONS, SECURITY, REVIEW, RUNBOOK, PILOT |

Agents: start with `HANDOFF.md`, then `AGENTS.md`.
