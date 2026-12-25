# AURA: build specification for AI coding agents

You are the lead engineer and product designer on this app. You may be Claude Code, Cursor or another coding agent, and you may be continuing work that a different agent started. If `HANDOFF.md` exists, read it first, then this whole file, before doing anything. This file is the source of truth for what to build. Where it is silent, choose the simplest option that keeps users safe, and record the choice in `docs/DECISIONS.md`.

**If `AUTOPILOT.md` is in the repo, read it too.** It replaces the approval stops in this file and settles several open questions. Where the two disagree, `AUTOPILOT.md` wins.

"Aura" is a working name that will probably change. Keep the name, bundle ID, URL scheme and support email in one config file so a rename touches one place.

---

## 1. The product

**One line:** the dating app for tonight's event. Scan a code at a college fest or concert, see who else is there and open to meeting, and send one kind compliment.

**Core loop**

1. A person scans the event QR code and joins that event's room.
2. They browse other people in the room.
3. They send a preset compliment to someone.
4. The receiver sees who sent it, then accepts or passes.
5. Accepting opens a chat.
6. The room session expires and they disappear from the room automatically.

**Who it is for:** adults aged 18+ at events of about 50 to 500 people. The first pilot is one college event with about 100 people.

**What must be true for it to succeed**

- Enough people are in one room at the same time.
- Women feel safe enough to stay visible.
- Joining takes under a minute for someone who has already registered.

### Product rules that must never be broken

1. **Visible only by choice.** Nobody appears in a room without joining it. Visibility always has an end time.
2. **No location trail.** Do not collect GPS. Never show distance, direction or a map.
3. **No anonymous contact.** The receiver always sees who sent a compliment.
4. **No free text before a match.** Compliments come from a server-controlled list.
5. **No comments on bodies.** Compliments are about outfit, energy, taste, humour or talent.
6. **No scores.** No ratings, rankings, popularity counts, "most liked" lists or swipe decks.
7. **Rejection is silent.** The sender is never told they were passed on, blocked or reported. This must hold at API level, not only in the UI.
8. **18+ only.**
9. **Safety is never paid or delayed.** Block and report are at most two taps from any profile, compliment or chat.

### Out of scope for version 1

Do not build these, and do not add stubs or empty menu items for them: Bluetooth or proximity detection, GPS, maps, payments, subscriptions, voice or video, photos in chat, AI matching, AI-written messages, public feeds, group chat, social login.

---

## 2. How I want you to work

1. Start in plan mode. Read this spec, list contradictions or risks, and ask me at most five questions that would really change the build. Then wait.
2. Create a short `AGENTS.md` (under 100 lines) with commands, folder layout, conventions, the nine product rules and the handoff rules. Link to this file for the rest. See section 2.2 for how each tool loads it.
3. Build **one phase at a time** (section 12). At the end of each phase:
   - run typecheck, lint and all tests, and show me the real results
   - tell me exactly how to try it on my phone
   - list what is unfinished or faked
   - update `HANDOFF.md`, commit, push the phase branch and open a pull request
   - **stop and wait for my approval** before merging or starting the next phase
4. Check current official docs before using any library API. Do not rely on memory for Expo, React Native or Supabase, because they change quickly.
5. Never claim something works if you have not run it. If you could not test it, for example a push notification on a real phone, say so.
6. Never weaken a security rule or delete a failing test to make a check pass.
7. Never print, commit or hardcode secrets. Keep `.env.example` current.
8. Ask before adding a paid service, a new major dependency, or anything that sends user data to a third party.
9. Do not deploy, submit to a store, or touch a production database without my explicit yes.
10. Prefer boring, readable code. No abstractions for features we do not have.

### 2.1 Working in the repo

This project lives in a Git repo that several people and tools will use.

**At the start of every session**

1. Run `git status` and check the current branch. If there are uncommitted changes you did not make, stop and ask me. Never discard, stash or overwrite them.
2. Fetch and check whether the branch is behind the remote.
3. Read `HANDOFF.md`, then `AGENTS.md`, then the parts of this file that matter for the task.
4. Run typecheck and tests before changing anything, so you know the real starting state. If they disagree with `HANDOFF.md`, trust the code and tests, tell me, and correct the file.

**If the repo already has files in it,** look through them first and tell me what you would keep, change or remove. Do not scaffold over existing work.

**Branches and commits**

- `main` always runs. Never commit to it directly, except for the first setup commit in an empty repo.
- One branch per phase, such as `phase-2-database`. Use `fix/...` for later fixes.
- Commit after each small working piece, not once per phase. Use clear messages, such as `feat(room): hide expired sessions`.
- You may commit and push to the current phase branch without asking. Ask before merging to `main`, force-pushing, rewriting history, or deleting a branch.
- If GitHub access is not set up, give me the exact commands instead of guessing.

**Files**

- Add `.gitignore` before the first commit. It must cover `.env*` (but keep `.env.example`), `node_modules`, build output, signing keys and local Supabase files.
- Turn on secret scanning in CI or a pre-commit hook. If a secret is ever committed, stop and tell me to rotate it. Deleting the file is not enough.
- Commit the lockfile and pin the Node and pnpm versions.
- Every database change is a new migration file. Never edit a migration that has been merged.
- `README.md` must let a new teammate go from clone to running app without help.

### 2.2 Handoff between tools

Assume this session could end at any moment and that the next agent has **no memory of this chat**. Anything important must be in the repo.

| File | Holds | Changes |
|---|---|---|
| `AURA_SPEC.md` | What we are building and why | Only when I approve |
| `AGENTS.md` | How to work here: commands, conventions, rules | Rarely |
| `HANDOFF.md` | Where the work stands right now | Constantly |
| `docs/DECISIONS.md` | Choices made, with date and reason | Add only |

**Loading the rules in each tool**

- Keep one shared set of rules in `AGENTS.md`. Do not maintain separate copies.
- `CLAUDE.md` contains only the line `@AGENTS.md`, plus anything that applies to Claude Code alone.
- Cursor reads `AGENTS.md` from the repo root. Check current Cursor docs, and add a small `.cursor/rules` file that points to `AGENTS.md` only if it is needed.

**When to update `HANDOFF.md`**

- after each finished task, in the **same commit** as the code
- before starting anything long or risky
- when you are blocked, or change direction
- before you stop, or when your context is running low
- whenever I say "handoff"

**How to write it**

- Keep it under 150 lines. Replace old information instead of adding to the end. Git keeps the history.
- Write facts you have checked. Mark anything else as **not tested**.
- Be specific: file paths, function names, exact commands and exact error text.
- Record failed attempts, so the next agent does not repeat them.
- Never include secrets, keys, personal data or real user names. Name the variable, not its value.

**Template**

```md
# Handoff

Updated: <date and time with timezone> by <tool>
Branch: <name>   Phase: <number and name>   Pull request: <link or none>

## Next step
<One concrete action, with the file to open and the command to run.>

## Status
- Done in this phase:
- In progress: <what works, what does not, which files>
- Not started:

## Checks
| Check | Result | When |
|---|---|---|
| Typecheck | | |
| Lint | | |
| App tests | | |
| Database tests | | |
| Tried on a real phone | | |

## Faked or temporary
<Mock data, hardcoded values and skipped tests, with file paths.>

## Known problems
<Exact error, how to reproduce it, and what was already tried.>

## Waiting on the owner
<Questions, approvals, accounts and keys, by variable name.>

## Run it
<Exact commands from a fresh clone, including local Supabase.>

## Recent decisions
<Last three to five, linking to docs/DECISIONS.md.>
```

**Handoff test:** at the end of every phase, reread `HANDOFF.md` as if you had never seen this project. If a new agent could not continue from it alone, fix it.

---

## 3. Tech stack

| Part | Choice |
|---|---|
| Mobile app | React Native with Expo, latest **stable** SDK, TypeScript `strict` |
| Navigation | Expo Router |
| Server state | TanStack Query |
| Local UI state | React state first; Zustand only if truly needed |
| Forms and validation | react-hook-form with zod |
| Animation | Reanimated; Skia only if the aura visual needs it |
| Styling | `StyleSheet` with typed design tokens |
| Backend | Supabase: Postgres, Auth, Storage, Realtime, Edge Functions |
| Admin and host web app | Next.js, TypeScript |
| Tests | Jest, React Native Testing Library, pgTAP for database rules, Maestro for end-to-end |
| Builds | EAS Build with development builds |
| Repo | pnpm workspaces |

**Version notes, checked 22 December 2026. Verify again before installing.**

- Expo SDK 58 (React Native 0.88) is the latest stable. SDK 59 is in beta with stable planned for early January 2027. Do not start on a beta.
- Install native packages with `npx expo install` so versions match the SDK.
- Supabase now uses **publishable** keys (`sb_publishable_...`) and **secret** keys (`sb_secret_...`). Only the publishable key may reach the mobile app. A secret key bypasses all row-level security.

```
aura/
  apps/
    mobile/            Expo app
      app/             routes only, thin files
      src/features/    auth, onboarding, room, compliments, chat, safety, settings
      src/ui/          design system components
      src/lib/         supabase client, query client, config
    web/               Next.js: admin panel, host QR screen, legal pages
  packages/
    shared/            zod schemas, generated DB types, constants
  supabase/
    migrations/
    functions/
    tests/             pgTAP
    seed.sql
  docs/                DECISIONS.md, SECURITY.md, RUNBOOK.md, PILOT.md
  .github/workflows/   CI
  AURA_SPEC.md         what to build
  AGENTS.md            shared rules for every coding agent
  CLAUDE.md            imports AGENTS.md
  HANDOFF.md           current state, always up to date
  README.md            setup for a new teammate
  .env.example
```

---

## 4. Screens

### 4.1 Welcome and sign-in

- One sentence on what the app does, one button.
- Email one-time code sign-in. No passwords or social login in version 1.
- Code entry supports paste, autofill, resend with a countdown, and clear errors.
- Links to Terms, Privacy Policy and Community Guidelines.

### 4.2 Onboarding

One question per screen, with progress saved so closing the app loses nothing.

1. Date of birth. Under 18 stops here with a polite message. Enforce on the server too. It cannot be edited afterwards without support.
2. First name.
3. Gender and who they want to see. Explain that this is private and used only to decide who appears.
4. One to three photos. The first must clearly show their face.
5. Exactly three vibe tags from a fixed list. These generate their aura (section 5).
6. What they are open to: dating, friends, or seeing where it goes.
7. Selfie check (section 8.2).
8. Community Guidelines in plain words, with an "I agree" button. Store the version and time.

### 4.3 Home, when not in a room

- Large "Scan to join" button.
- "Enter code instead" for people who deny camera access.
- Verification status, if still pending.
- Existing matches remain reachable.
- Ask for camera permission only when Scan is tapped, with a one-line reason.

### 4.4 Join sheet

Shown after a valid scan, before joining:

- event name and venue label
- "You'll be visible to people in this room until 11:30 PM", using the real time
- visibility choice:
  - **Open:** you appear in the room
  - **Quiet:** you can browse, but someone sees you only if you compliment them
- photo choice:
  - **Show my photo**
  - **Aura only:** the room sees your aura, first name, age and tags; your photo appears after a match, or to someone you compliment
- Join button. Nothing is preselected on a person's first ever join.

### 4.5 The room (main screen)

- Header: event name, time left, visibility control, Leave button.
- Two-column grid of people. Each card shows photo or aura, first name, age and three vibe tags.
- The order is random but stable for each viewer in each session. Never sort by popularity.
- Filter by vibe tag.
- Do not show online dots, last-seen times or join times.
- New arrivals appear through a "New people" pill, so the grid never jumps while someone is reading.
- **Few people:** if fewer than 8 are visible, show "The room is just filling up" and offer a notification when more join.
- Tapping a card opens a sheet with a larger photo, tags and Compliment button. Bio, extra photos and intent appear only after a match.
- Block and Report sit in the sheet's menu.

### 4.6 Send a compliment

- Pick a category, then one preset line.
- Show a preview: "Riya will see your name, photo and this compliment."
- Send, short haptic and one brief animation. No undo after sending.
- Show how many remain this hour.
- At the limit, say when the next one unlocks. Never offer to sell more.

Starter list. Store it in the database so it can change without an app release:

| Category | Lines |
|---|---|
| Outfit | "That outfit is a whole mood." / "Best jacket in the room." / "Your shoes win tonight." |
| Energy | "You have the best energy here." / "You look like you're having the most fun." |
| Dance | "You own that dance floor." / "Teach me that move?" |
| Taste | "Great taste in tags. We'd get along." / "You had me at your vibe tags." |
| Hello | "You seem fun. Want to say hi?" / "Chai after this set?" |

### 4.7 Inbox

Two sections: **Compliments** and **Chats**.

- A compliment shows the sender's photo, first name, age, tags and the line, with **Say hi** and **Pass**.
- Pass removes it at once, with no confirmation and no signal to the sender.
- The sender sees only "Sent" until it is accepted. Passed, expired and blocked must all look identical to them.
- If two people compliment each other, match them automatically.

### 4.8 Match and chat

- A short match moment under two seconds, skippable, respecting reduced motion.
- The chat opens with the compliment pinned at the top.
- Text only, 500 characters maximum. Links are displayed as plain, untappable text.
- Optimistic sending with sending, sent, and failed with retry. Retrying must never create duplicates.
- No read receipts, typing indicators or "active now".
- First chat shows one dismissible tip: meet in a public spot and tell a friend.
- Menu: view profile, unmatch, block, report, safety tips.
- Matches remain after the event until someone unmatches.

### 4.9 Safety centre

- Blocked people, with unblock.
- Report history showing only "received" and "reviewed".
- "Share my plan": opens the system share sheet with a prefilled message naming the event and time. It must not include the other person's details.
- Emergency button that opens the phone dialler with the local emergency number (112 in India). Never place the call automatically.

### 4.10 Settings

Edit profile, notification settings, visibility defaults, legal pages, support contact, sign out, download my data, delete account.

### Every screen needs

Loading, empty, error, offline and permission-denied states. Write a specific message for each. Never show a raw error or a blank screen.

---

## 5. Design direction

The app is used at night, in a crowd, one-handed, on bad network, with sunscreen or sweat on the screen. That should drive the design: dark, high contrast, large targets, key actions within thumb reach.

**The signature idea: your aura.** Each vibe tag owns a colour. A person's three tags blend into a soft, unique colour field that is theirs. It sits behind the photo, replaces the photo in Aura-only mode, and blends with the other person's in the match moment. Spend the visual boldness here and keep everything else quiet.

**Starting tokens. Refine them, but keep the character:**

| Token | Value | Use |
|---|---|---|
| `ink` | `#14110F` | background, a warm near-black |
| `surface` | `#211C19` | cards and sheets |
| `bone` | `#F4EDE4` | main text |
| `muted` | `#A89D92` | secondary text |
| `marigold` | `#FFB22E` | primary action |
| `vermilion` | `#FF5A36` | aura colour, small highlights |
| `seaglass` | `#6FD6C0` | aura colour, success |
| `danger` | `#FF6B6B` | destructive actions |

- Display type: Bricolage Grotesque. Body type: Figtree. Confirm both licences and bundle the fonts.
- Spacing on a 4-point scale. Touch targets at least 48 points.
- Avoid purple-to-pink gradients, glass cards everywhere, heart icons on everything, emoji used as icons, and Tinder-style swiping.
- Auras are **static** in the grid. Animate only the one on an open profile and in the match moment.
- Copy is warm, short and plain. Say "Pass", not "Reject". No pressure lines such as "Don't miss out!"

**Accessibility:** text contrast at least 4.5:1, screen-reader labels on every control, support for larger text, reduced motion respected, and nothing conveyed by colour alone.

---

## 6. Data model

Use Postgres migrations. Every table has RLS **enabled with no access by default**. Use `timestamptz` and server time everywhere. Never trust a client clock.

| Table | Key columns | Client access |
|---|---|---|
| `profiles` | `id` (auth user), `first_name`, `bio` (max 120), `vibe_tags` (3), `intent`, `status`, `verification_status` | Own row only |
| `profile_private` | `user_id`, `date_of_birth`, `gender`, `show_me[]`, `terms_version`, `terms_accepted_at` | Own row only; birth date is write-once |
| `profile_photos` | `id`, `user_id`, `storage_path`, `position`, `moderation_status` | Own rows only |
| `verification_requests` | `id`, `user_id`, `pose_code`, `selfie_path`, `status`, `reviewed_by`, `reviewed_at`, `delete_after` | Create through RPC; read own status only |
| `events` | `id`, `name`, `venue_label`, `starts_at`, `ends_at`, `status`, `capacity`, `join_mode`, `allowed_email_domain`, `max_session_minutes` | No direct listing; details through RPC after a valid code |
| `event_secrets` | `event_id`, `hmac_secret`, `poster_token_hash` | None |
| `event_hosts` | `event_id`, `user_id` | None |
| `room_sessions` | `id`, `event_id`, `user_id`, `joined_at`, `expires_at`, `left_at`, `visibility`, `photo_mode` | Own rows only |
| `compliment_templates` | `id`, `category`, `text`, `active` | Read active rows |
| `compliments` | `id`, `event_id`, `sender_id`, `receiver_id`, `template_id`, `status`, `created_at`, `responded_at`, `expires_at` | **No direct access**; RPC only |
| `matches` | `id`, `user_a`, `user_b`, `event_id`, `compliment_id`, `created_at`, `ended_at` | Members read through RPC |
| `messages` | `id`, `match_id`, `sender_id`, `client_id`, `body`, `created_at` | Members of an active match read; send through RPC |
| `match_reads` | `match_id`, `user_id`, `last_read_at` | Own rows only |
| `blocks` | `blocker_id`, `blocked_id`, `created_at` | Own rows as blocker |
| `reports` | `id`, `reporter_id`, `reported_id`, `context_type`, `context_id`, `reason`, `details`, `status`, `priority` | Create through RPC; read own status only |
| `report_evidence` | `report_id`, `snapshot` (jsonb), `delete_after` | None |
| `moderation_actions` | `id`, `admin_id`, `target_id`, `action`, `reason`, `created_at` | None; append-only |
| `push_tokens` | `user_id`, `token`, `platform`, `updated_at` | Own rows only |

**Constraints to enforce in the database**

- `profiles.status`: `onboarding`, `active`, `under_review`, `suspended`, `banned`. Only admin code can change it after onboarding.
- `verification_status`: `none`, `pending`, `approved`, `rejected`. Never writable by the user.
- One compliment per sender, receiver and event.
- `matches` stores the pair in a fixed order (`user_a < user_b`) and is unique per pair. An unmatched pair is never matched again.
- `messages` is unique on (`sender_id`, `client_id`), so a retry is harmless.
- One open room session per user. A partial unique index cannot use `now()`, so the join function must close expired sessions first, inside the same transaction.
- No self-compliments, self-blocks or self-reports.

---

## 7. Server functions

Put rules in Postgres functions so every client gets the same behaviour. For each `security definer` function: set an empty `search_path`, use fully qualified names, take the user from `auth.uid()` and never from a parameter, revoke `execute` from `public` and `anon`, then grant only what is needed.

**`preview_event(event_id, token)`** checks the token and returns the event name, venue label and end time.

**`join_event(event_id, token, visibility, photo_mode)`**

1. The user is active, 18+, approved, and has an approved first photo.
2. The event is live and under capacity. Lock so capacity cannot be exceeded by simultaneous joins.
3. The token is valid.
4. The email domain matches, if the event sets one.
5. Close any other session. `expires_at` is the earlier of the event end and now plus the session limit.

**`leave_event()`** takes effect immediately.

**`get_room_members(event_id)`** returns only `user_id`, first name, age, tags, aura data and an allowed photo reference. A person is included only when **all** of these are true:

- the caller has an unexpired session in this event
- the other person has an unexpired session in the same event
- the other person is Open, or has already complimented the caller
- each person's gender is in the other's `show_me`
- there is no block in either direction
- both accounts are active

It must never return date of birth, gender, preferences, email, or the reason someone is missing.

**`send_compliment(receiver_id, template_id)`**

- Both people are in the same live room and the receiver is visible to the sender under the rules above.
- Limits: 5 per rolling hour and 15 per event. Take a per-user advisory lock so parallel requests cannot beat the limit.
- If the receiver already complimented the sender, create the match instead.
- If the receiver has blocked the sender, return the same generic "no longer available" result as for someone who has left the room.

**`respond_to_compliment(id, accept)`** works only for the receiver and only while pending. Accepting creates exactly one match, even on a double tap. It works for up to 24 hours, including after the room closes.

**`get_sent_compliments()`** returns `sent` or `matched` only. Never expose `passed`, `expired` or a response time.

**`send_message(match_id, client_id, body)`** requires membership, an active match and no block. It trims, checks length, applies a rate limit and runs the text filter.

**`block_user(id)`** ends any match, hides both people from each other everywhere, and cancels pending compliments, in one transaction.

**`report_user(...)`** saves a snapshot of the relevant profile and up to 30 recent messages, then offers a block. See section 8.4.

### QR codes

- **Rotating mode (default):** the host web screen shows a QR code that changes every 30 seconds. The token is an HMAC of the event ID and the current 30-second window. Accept the current and previous window only. This stops people joining from a forwarded screenshot.
- **Poster mode:** a long random token for printed posters. Store only its hash. The host can regenerate it.
- The HMAC secret never leaves the server. The host page asks the server for each new code.
- Rate-limit failed attempts per user.

### Realtime

- Use **private** channels only, turn off "Allow public access" in Realtime settings, and write RLS policies on `realtime.messages`.
- Topics: `room:{event_id}`, `user:{user_id}`, `match:{match_id}`.
- Send **signals, not data**. A room signal says only "changed"; the app then calls `get_room_members`, at most once every few seconds. A leaked or stale connection therefore reveals nothing.
- Always refetch on reconnect and when the app returns to the foreground. Realtime is a speed-up, never the source of truth.

### Scheduled jobs

Close expired sessions, end finished events, expire old compliments, and delete selfies and evidence past their date. Access checks must still compare against `expires_at` directly, so a late job never leaves someone visible.

---

## 8. Trust and safety

This is a core feature. **No real person uses the app until phase 7 is complete.**

### 8.1 Threats to design against

| Threat | Defence |
|---|---|
| Stalker joins from outside | Rotating QR, verified accounts, optional email domain |
| Tracking someone's movements | No GPS, no history of who was at which event, no join times |
| Compliment spam | Limits, one per person per event, preset lines |
| Finding out you were rejected | Identical states at API level |
| Blocked person creates a new account | Verification, ban list, moderator review |
| Ex or classmate wants to monitor someone | Quiet and Aura-only modes, instant leave, block |
| Someone's orientation is exposed | Preferences are private and never explained in the UI |
| Fake or stolen photos | Selfie check and photo review |
| Reports used as a weapon | Human review, no automatic permanent bans |
| Modified app calls the API directly | All rules enforced in the database |

### 8.2 Selfie check

- Show a random pose from a list, such as "hand on your left cheek". Take the photo in the app, with no gallery upload.
- For the pilot, a **human reviewer** compares it with the profile photos in the admin panel. Do not build or run your own face recognition.
- Put it behind a small `VerificationProvider` interface so a vendor can replace it later.
- Delete the selfie within 7 days of the decision. Say this clearly on the screen.
- Be honest in the UI: "Photo checked" means a reviewer matched the photos. It does not prove identity, age or character.
- Changing the main photo triggers a new review.
- Review takes time, so support **registering before the event**. The admin queue needs keyboard shortcuts and a waiting count.

### 8.3 Photos

- Resize and re-encode on the device to remove EXIF and GPS data. Verify on the server that metadata is gone, and reject unexpected file types and sizes.
- Private bucket, random file names and short-lived signed URLs, issued only after checking that the viewer may see that photo.
- Nobody else sees a photo until it is approved.
- Block screenshots on Android for room, profile and chat screens where supported. iOS cannot fully prevent them, so do not claim otherwise.

### 8.4 Reports and moderation

- Reasons: seems under 18, harassment, threats or violence, sexual content, intimate images shared without consent, fake profile, spam or scam, something else.
- "Seems under 18", threats and intimate images are **urgent**. Hide the account from rooms immediately while a human reviews it.
- For other reasons, three reports from different people move an account to `under_review`. A human makes the final decision.
- Target review within 24 hours, and within 1 hour during a live event.
- Text filter on names, bios and messages: slurs, threats, sexual content, phone numbers in names and bios. Design for Hindi, Hinglish and Tamil as well as English. Hold or flag borderline text instead of silently deleting it.
- Every moderator action is logged with a reason.
- Tell a suspended person that they are suspended and how to appeal. Never reveal who reported them.

### 8.5 Privacy

- Collect only what section 6 lists. No contacts, advertising ID, ad SDKs or third-party tracking.
- Never write names, messages, photo URLs, tokens or emails to logs or crash reports.
- Lock-screen notifications must not reveal that this is a dating app or name anyone. Use "You have something new".
- Keep session tokens in secure storage. Check the current Supabase and Expo guidance on storage size limits.
- **Delete account** works inside the app, takes effect immediately, and removes the profile, photos, selfies, sessions, compliments and messages. Report evidence may be kept for a stated, limited time. Also provide a deletion page on the web.
- **Download my data** produces a file with the person's own data only.
- Draft Terms, Privacy Policy, Community Guidelines and Child Safety Standards pages. Mark each one **DRAFT: needs review by a lawyer**, including for India's Digital Personal Data Protection Act.

---

## 9. Admin and host web app

**Admin panel**

- Email code sign-in plus an admin allowlist checked on the server for every request. Require MFA for admins.
- Queues: selfie checks, photo reviews, reports (urgent first).
- User view: status, previous actions, reports. Birth dates and private preferences stay hidden unless a report requires them, and viewing them is logged.
- Actions: approve, reject with reason, suspend, ban, restore, remove photo.
- Create and edit events, assign hosts, and end an event immediately.

**Host screen**

- Full-screen rotating QR, readable from several metres away, with event name and people count.
- Shows a clear error if it loses connection. Never leave an expired code on screen.
- Hosts see only counts. They never see who joined.

---

## 10. Performance and reliability

- Room grid stays smooth with 300 people on a mid-range Android phone. Use list virtualisation, thumbnails and cached images.
- Joining a room takes under 3 seconds on normal 4G after scanning.
- On poor network, show cached content, a clear offline banner, and retry with backoff.
- Expect a rush: many people signing up and joining within a few minutes. Load-test 300 users joining over 5 minutes.
- Supabase's built-in email sender is not meant for this. Configure a proper SMTP provider and suitable auth rate limits before the pilot.

---

## 11. Testing

**Database rules (pgTAP) are the most important tests.** Use several users, including a blocked user, an outsider and a signed-out caller. Prove at least that:

- a signed-out caller can read nothing
- an outsider cannot list a room
- an expired session loses access immediately, even if no scheduled job has run
- a Quiet person is invisible, except to people they complimented
- an Aura-only photo cannot be fetched by the room
- blocks work in both directions, in every function
- a sender cannot tell passed, expired, blocked and pending apart
- a user cannot change their own status, verification or birth date
- a sixth compliment in an hour fails, including with 20 parallel requests
- two simultaneous accepts create one match
- a third person cannot read or send in someone else's match
- an old or altered QR token fails
- capacity holds under simultaneous joins

**App tests:** validation, onboarding resume, message retry, all empty and error states.

**End-to-end (Maestro):** sign up, join, compliment, accept, chat, block; report flow; delete account.

**Seed data:** one live event with 60 invented people. Use generated aura images or simple illustrations. Never use photos of real people.

---

## 12. Build phases

### Phase 0: Plan
Questions, risks and version check. After I answer: `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `HANDOFF.md`, `README.md`, an app skeleton that runs, and CI for typecheck, lint, tests and secret scanning.
**Done when:** the app opens on my phone, CI passes on the pull request, and a fresh clone runs using only the README.

### Phase 1: Clickable prototype
Design system and every main screen using local mock data. No backend. Include the aura generator, the room grid and the match moment.
**Done when:** I can go from welcome to chat on my phone and show it to friends. Give me a list of five questions to ask them.

### Phase 2: Database and rules
Migrations, RLS, server functions, seed data, full pgTAP suite, `docs/SECURITY.md`.
**Done when:** every rule in section 11 has a passing test.

### Phase 3: Accounts and verification
Email codes, onboarding, photo upload, selfie check, and admin review queues.
**Done when:** a new person can register and be approved, and an under-18 date is refused by the server.

### Phase 4: Events and rooms
Host screen, QR scan, join, room grid, Quiet and Aura-only modes, expiry, leave.
**Done when:** two real phones see each other in a room, and disappear on time.

### Phase 5: Compliments and matches
Sending, limits, inbox, matching, push notifications.
**Done when:** the full loop works on two phones, and passing is invisible to the sender.

### Phase 6: Chat
Messages, retry, offline behaviour, unmatch.
**Done when:** messages survive airplane mode without duplicates.

### Phase 7: Safety
Block, report, evidence, moderation actions, text filter, safety centre, data download, account deletion.
**Done when:** every row in section 8.1 has a test or a written manual check, and you have reviewed your own code as an attacker and reported what you found.

### Phase 8: Pilot readiness
Load test, accessibility pass, crash reporting without personal data, legal page drafts, store checklist, `docs/RUNBOOK.md` for event night, `docs/PILOT.md`.
**Done when:** I can run a 100-person event and know who does what if something goes wrong.

---

## 13. Store requirements

Read the current official policies in phase 8, because they change. Known points as of December 2026:

- **Apple guideline 1.2** requires content filtering, reporting with timely response, blocking, and published contact details. It now explicitly covers intimate images shared without consent, including AI-made ones.
- **Apple guideline 4.3** treats dating as a crowded category and expects a unique, high-quality experience. The review notes should explain the event-only model clearly.
- **Apple review access:** provide a demo account and sample QR code. Build a demo event that contains only seeded profiles. The demo login must reach nothing else and be easy to turn off.
- **Google Play** requires dating apps to use **Restrict Minor Access**, publish child safety standards on a public web page, and complete the related declaration.
- Both stores need accurate privacy disclosures and in-app account deletion.

Sources:

- https://developer.apple.com/app-store/review/guidelines/
- https://support.google.com/googleplay/android-developer/answer/16838200
- https://support.google.com/googleplay/android-developer/answer/14747720
- https://supabase.com/docs/guides/realtime/authorization
- https://supabase.com/docs/guides/getting-started/api-keys
- https://expo.dev/changelog

---

## 14. Pilot measurements

Store only daily or per-event totals, never a per-person activity trail.

- registered before the event, and approved in time
- people who joined, and the highest number in the room at once
- share who chose Open, Quiet and Aura-only
- share of people who received at least one compliment
- compliments accepted
- share who left within 10 minutes
- reports and blocks per 100 people

Report results by gender only when each group has at least 10 people. If women leave early or switch to Quiet much more often than men, treat that as the first problem to fix, ahead of any new feature.

---

## 15. Start here

**If `HANDOFF.md` already exists,** work has begun. Follow section 2.1, tell me in a few lines where things stand, and continue from "Next step". Do not restart phase 0.

**If it does not exist,** begin phase 0. Do not write app code yet. Check the repo's current state, then reply with:

1. your understanding of the product in five lines, and what is already in the repo
2. contradictions, risks or weak points in this spec
3. up to five questions that would change the build
4. the exact versions you plan to use, with links to the docs you checked
5. accounts and tools I must set up myself, with anything that costs money marked

Then wait for my answer.
