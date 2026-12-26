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
4. Add yourself as host, open the event's code screen, and in the app choose **Type the code**.

## Try it on an Android phone, without a computer
**Aura Demo** is a separate app with made-up people. It has no server, no keys, and sends nothing anywhere.

1. In the phone's browser, sign in to GitHub (the repository is private) and open the newest demo build:
   https://github.com/Shubhangam-Singh/Aura/actions/runs/51888219632/artifacts/17889408966
   It downloads `aura-demo-apk.zip` (40 MB, the app itself is 93 MB). The link works until 26 March 2027.
2. Open the zip in the phone's **Files** app (tap **Extract** if it asks) and tap `aura-demo.apk`. Android asks once whether Files
   may install apps: allow it, go back and tap **Install**.
3. If Play Protect warns that it does not know the app, choose **More details**, then **Install anyway**. It is signed with a test key.
4. Open **Aura Demo**. The screens tell you what to type: any email, any six digits, and the event code `PARTY NGHT7`.

To build it again: **Actions > Android > Run workflow**, choose `demo` and leave the second box empty. The run is called **Demo app**
and takes about 45 minutes of GitHub's free time. The file is at the bottom of its page, under **Artifacts**. Use it only when
**Start the demo app** is green too: that job opens the very file on an emulator and walks through it.

## On your phone, with your own computer
Set `EXPO_PUBLIC_SUPABASE_URL=http://<your computer's LAN address>:54321` in `apps/mobile/.env`, then:

    pnpm --filter @aura/mobile exec expo start --go    # scan the QR with Expo Go (SDK 58)

To see the app with no server at all (development only; `apps/mobile/src/demo/scenarios.ts` lists links to every state):

    EXPO_PUBLIC_DEMO_MODE=1 pnpm --filter @aura/mobile exec expo start --web    # event code: PARTYNGHT7

Android screenshot blocking and notifications need a build of your own (needs a free Expo account):

    cd apps/mobile && npx eas build --profile development --platform android

For push notifications also run `npx eas init`, set the printed id as `EAS_PROJECT_ID` when building, set up
Android credentials when EAS asks, and set the function secret `PUSH_PROVIDER=expo`. Not tested.

## Checks

    pnpm typecheck && pnpm lint && pnpm test    # app, shared, web
    pnpm db:test                                # database rules (pgTAP)
    pnpm api:test                               # journey, races and sign-in through the real API
    pnpm secrets:scan
    # These need Playwright once: npm install -g playwright && playwright install chromium
    pnpm e2e 3                                  # all 12 journeys and the break-it list, three times, real local server
    AXE=1 node apps/mobile/e2e/capture.mjs /tmp/shots 390x844,320x640   # pictures and accessibility of 98 states (demo server on 8082)
    node apps/mobile/e2e/perf.mjs               # 300 people on a slow processor
    node scripts/load-test.mjs 300 300          # 300 people over 5 minutes, server side

The Android emulator run is **Actions > Android > Run workflow**, `test`. Neither Android job ever starts by itself.

## Map
| Path | What |
|---|---|
| `apps/mobile` | Expo app. Routes in `app/`, everything else in `src/` |
| `apps/web` | Next.js admin panel, host screen, legal pages, account deletion |
| `packages/shared` | Constants, validation, aura generator, legal text, DB types |
| `supabase` | Migrations (all the rules), edge functions, tests, seed, review demo |
| `docs` | DECISIONS, SECURITY, REVIEW, RUNBOOK, PILOT |

Agents: start with `HANDOFF.md`, then `AGENTS.md`.
