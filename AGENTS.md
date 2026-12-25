# Aura: rules for every coding agent

Read in this order: `HANDOFF.md`, this file, `AURA_SPEC.md` (the parts that matter),
and **`AUTOPILOT.md`, which replaces every "stop and wait" rule in the spec**. Where the two
disagree, `AUTOPILOT.md` wins. **`FINAL_POLISH.md` reopened the work**: its section 9 says when to stop, and
`docs/POLISH.md` tracks each item.

## Nine product rules (never break)
1. Visible only by choice, and visibility always has an end time.
2. No location trail: no GPS, distance, direction or map.
3. No anonymous contact: the receiver always sees who sent a compliment.
4. No free text before a match. Compliments come from a server list.
5. No comments on bodies.
6. No scores, rankings, popularity counts or swipe decks.
7. Rejection is silent: passed, expired, blocked and reported look identical to the sender, at API level.
8. 18+ only.
9. Block and report are at most two taps from any profile, compliment or chat, and never paid.

## Layout
    apps/mobile/     Expo app (app/ = routes only; src/features, src/ui, src/lib)
    apps/web/        Next.js admin panel, host QR screen, legal pages
    packages/shared/ constants, zod schemas, DB types, aura generator
    supabase/        migrations, functions, tests (pgTAP), tests-api, seed.sql
    docs/            DECISIONS, SECURITY, REVIEW, RUNBOOK, PILOT

## Commands
    pnpm install
    pnpm typecheck && pnpm lint && pnpm test
    pnpm db:start && pnpm db:reset && pnpm db:test && pnpm api:test
    pnpm secrets:scan

## Conventions
- TypeScript strict. Boring, readable code. No abstractions for features we do not have.
- Every rule lives in the database. The app is never trusted.
- `security definer` functions: `set search_path = ''`, qualified names, user from `auth.uid()`,
  execute revoked from public/anon.
- Every database change is a new migration. Never edit a merged one.
- Never log names, messages, photo URLs, tokens or emails.
- Write the security test before the feature. Never weaken or delete a test to pass.

## Handoff
Update `HANDOFF.md` in the same commit as each finished task, keep it under 150 lines,
record failed attempts, never include secrets or real names. Push after every commit.
Add choices to `docs/DECISIONS.md` (add only).

## Git
Work on the branch named in `HANDOFF.md`. Never force-push. Commit messages like
`feat(room): hide expired sessions`.
