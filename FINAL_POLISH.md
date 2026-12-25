# FINAL_POLISH: finish, test and polish Aura

I am the owner. The app works and is on `main`, but it still looks and feels like a working draft. Your job now is to turn it into a finished app: fix every bug, finish the interface, test everything end to end, and stop when section 9 is met.

**Rules**

- `AUTOPILOT.md` still applies in full, including its hard limits. Do not ask me for approval between steps.
- This file reopens the work. Where `AUTOPILOT.md` section 7 says to stop or not add anything, use section 9 here instead.
- The nine product rules in `AGENTS.md` win over any design idea, including the ideas in this file.
- This is a polish pass. **No new product features.** No streaks, likes, counts, read receipts, typing indicators, online status, maps or swiping.
- Never weaken a test or a database rule. Every database change is a new migration.
- Work on `fix/...` and `polish/...` branches. One pull request per section, merged when CI is green. Update `HANDOFF.md` in every commit.
- Everything listed below was found by running commit `5b1e26a` in demo mode at 390x844 and 320x640, and by reading the code. If something has been fixed since, confirm it and move on.

---

## 1. Start

1. Read `HANDOFF.md`, `AGENTS.md`, `AUTOPILOT.md`, `docs/REVIEW.md` and this file.
2. Run every check from a clean database. Write down the real starting numbers.
3. Capture **every screen in every state** at 390x844 and 320x640. Save them outside Git as your "before" set.
4. Turn this file into a checklist in `docs/POLISH.md`, with a status for each item.

---

## 2. Confirmed bugs: fix these first

Write a failing test before each fix wherever a test is possible.

| # | Bug | What right looks like |
|---|---|---|
| 1 | **A cleared account can be hidden again by one ordinary report.** After a moderator restores someone, their old open reports still count towards the limit of 3. | In `report_user`, count only reports where `counts` is true **and** `unfounded` is false. Test: 3 reports, restore, 1 new report from a fourth person, and the account stays active. |
| 2 | **`db:test` fails when run after `api:test`.** Leftover data breaks tests 060 and 095. | Tests pass in any order, and when run twice in a row. |
| 3 | **The big aura on a profile shows cut corners while it rotates.** `Aura.tsx` scales by 1.45, but a 3:4 box needs about 1.67. | Corners are covered at every angle and shape. Work out the scale from the box size, or move the colours instead of rotating the box. |
| 4 | **The match circles touch the screen edges at 320 px.** They are a fixed 190 px. | They scale with the screen and keep a margin. |
| 5 | **The selfie preview is mostly below the fold on a small phone.** | The pose, whole camera frame and button fit on one screen at 320x640. Move the long explanation to a short line with "How this works". |
| 6 | **Main buttons behave differently.** "Continue" looks active on an empty email, code, birth date and name, but dimmed on other steps. | One rule everywhere, and it is always clear what is missing. |
| 7 | **There is no way back during onboarding.** The only other action is "Sign out". | Add Back on every step, keeping what was entered. The birth date stays locked once confirmed. Move "Sign out" somewhere quieter. |
| 8 | **Expo Router warns about `initialRouteName` and `backBehavior`** in the tabs layout. | Use the current options, and check Android's back button from each tab. |
| 9 | **The placeholder address `support@example.invalid` is shown to users,** and nothing stops a production build using it. | Production builds refuse to start with placeholder identity values. Add this to the runbook. |
| 10 | **The web panel shows "Sign out" before anyone has signed in,** and an unknown address shows a plain white 404 page. | Show it only when signed in. Add a branded 404 and error page. |

Then clear the **"Open, minor"** list in `docs/REVIEW.md`. In particular: resend button for web sign-in, keep the host display awake, tell people about the college email rule at sign-in and not only at join, let restricted accounts download their data, complete the data export, load older chat messages, and test the real `supabaseApi` class.

The last fixes to `report_user`, `admin_resolve_report` and `admin_user_action` were never re-reviewed. Have a fresh agent attack them.

---

## 3. Visual foundation

Do this before touching single screens. Read `docs` and section 5 of `AURA_SPEC.md` first. Keep the warm dark look, the current fonts and colours, and the aura as the one bold idea.

**Icons.** The app has none today: the tab bar is only words, Back is a tiny `‹`, and the menu is `···`. Choose one free icon family with a consistent line weight that works with the installed SDK. Use it for tabs, back, close, menu, camera, send, settings rows, Open, Quiet, Aura only, block and report. Keep text labels on the tabs. No hearts, flames or emoji.

**App identity.** There is no app icon, adaptive icon, splash image, notification icon or favicon. Design an original mark based on the aura. Generate every size from one source file with a script. Check that it reads at 48 px and in Android's round and single-colour shapes.

**Shared components.** Build these once and use them everywhere:

- header with a proper back button and aligned title
- list row with icon, label, value, and arrow or switch
- grouped section with a heading
- short toast for "Saved", "Copied" and similar
- skeleton placeholders for the room grid, inbox and chat, in place of spinners
- text field and send bar with matching heights
- bottom sheet with a drag handle that closes by swipe, by tapping outside, and with Android Back

**Rhythm.** Main buttons sit at the same height on every screen. Spacing follows the 4-point scale. No headings with one stray word on the last line at 390 px. Large empty areas should look deliberate, not unfinished.

**Motion.** Keep it calm and short: 150 to 250 ms for screens, sheets and presses. Add light haptics to joining, sending and matching. Respect reduced motion everywhere.

**Demo people.** The demo has no photos, so nobody has seen the real photo layout. Draw simple illustrated portraits in code for about two thirds of the demo people, and leave the rest as Aura only. Never use photos of real people. Extend the seeded demo so that every state in section 5 can be opened in development.

---

## 4. Screen by screen

| Screen | Now | Finish it like this |
|---|---|---|
| Welcome | One circle and one line. Legal links wrap badly. | Show how it works in three short steps: scan, compliment, chat. Put the legal links on one tidy line. |
| Email and code | Large empty screens. | Six clear code boxes that support paste and autofill. Say which email the code went to. Submit when complete. |
| Birth date | Three plain boxes. | Move to the next box automatically. Repeat the age clearly before it locks. |
| Photos | Small thumbnails with wide buttons. | One large main photo and two smaller ones. Tap to add, replace or remove. Show one line on what makes a good photo. |
| Vibes | Works well. | Let the aura change smoothly with each pick. Show "2 of 3". |
| Home | Empty middle. | Make it clear what to do next. Give "waiting for approval", "approved" and "needs a new photo" their own designs. |
| Scan | Bare camera square. | Dimmed surround, corner guides, torch button, and a quick success haptic. |
| Join | Two groups of choices with no headings. "Show my photo" has no explanation. | Headings "Who can see you" and "What they see". Include a small live preview of your own card. |
| Room | Header scrolls away. Cards have uneven heights. | Keep a slim bar in view with event, time left, visibility and Leave. Keep all cards one height. Mark Open or Quiet with an icon and word. |
| Profile | Large image, then empty space. | Let the image fill the space well at both sizes, with name, tags and button within thumb reach. |
| Compliment | A plain list of radio buttons. | Show who it is for and a preview of exactly what they will receive. Keep categories on one scrolling row. |
| Inbox | Basic. | Give the compliment line the most weight. Chats show portrait, last message, time and an unread mark. |
| Match | Good idea, plain result. | The two auras should truly blend into one. Keep it under two seconds and skippable. |
| Chat | "Message" label above the box, Send out of line, tip card too large, no times. | One neat send bar. Group messages, with times and day separators. Slim safety tip. The compliment stays visible at the top. |
| Me | About 14 stacked buttons, and two separate buttons for notifications. | Grouped rows: Profile, Visibility, Notifications as **one switch showing its real state**, Safety, Legal, Account. Put delete last. |
| Edit profile | Locked name looks editable. | Show it as locked. Show unsaved changes, and ask before losing them. |
| Safety centre | Fine, but flat. | Emergency first, then share my plan, tips, blocked people and reports, with icons. |
| Report | Clear but long. | Keep the reasons. Give urgent ones a calm line on what happens next. |
| Sheets and errors | Plain. | Same component, same tone, one clear action each. |

**Web app**

- Use the same fonts, colours and components as the phone app.
- **Landing page:** what it is, how it works, safety, and legal links. Clear on a phone.
- **Host screen:** readable from several metres, large QR, code, count and connection state. Works on a projector and on a small laptop.
- **Admin panel:** fast to use under pressure. Urgent reports stand out without relying on colour, queues show how long people have waited, every action confirms what happened, and it works at 1280 px and on a phone.

**Words.** Read every line of text in the app in one sitting. Make it short, warm and consistent, in simple English. Every error says what happened and what to do next.

---

## 5. States to finish on every screen

Open each one, look at it, and fix it: first use, loading, empty, one item, very many items, long names, three long tags, no photo, slow network, offline, server error, permission denied, session expired while open, person left while you view them, blocked while in chat, compliment limit reached, waiting for approval, rejected photo, suspended, event ended.

Check all of them at 320x640, 390x844 and 430x932, and again with text at 200%. Nothing may be cut off, overlap or become unreachable. The keyboard must never cover the active field or its button.

---

## 6. End-to-end testing

Run against real local Supabase, not only the demo.

**Journeys to automate**

1. New person: sign up, onboarding, close and reopen halfway, approval, join.
2. Two people: join, see each other, compliment, accept, chat both ways.
3. Both compliment each other at the same moment: exactly one match.
4. Pass, expire and block: the sender's screen and API response stay identical in all three.
5. Quiet and Aura only: check what the other person really receives from the server.
6. Session expiry, event end, leaving and joining a second event.
7. Block, unmatch, report, and moderator action, with the person online at the time.
8. Selfie rejected, new selfie, approved. Main photo changed while in a room.
9. Suspended, banned and restored accounts.
10. Airplane mode in the middle of joining, sending a compliment and chatting.
11. Delete account from the app and from the web, then sign up again.
12. Host screen and moderator panel through one whole event.

**Try to break it**

- Tap every button twice quickly. Go back during every request. Refresh and deep-link into every route while signed out, waiting, in a room and suspended.
- Use the same account on two devices.
- Try emoji, Hindi and Tamil text, very long text, spaces only, wrong clock and wrong time zone.
- Run each test suite three times. Fix unstable tests properly. Do not add retries to hide them.

**Performance**

- 300 people in the room with the processor slowed down. Record the scroll frame rate and memory before and after.
- Nothing refreshes or animates while off screen.
- Record the app's download size, and remove unused packages and fonts.

**Accessibility**

- Automated checks on every web screen, plus a manual pass for labels, reading order and focus after a sheet closes.
- Measure contrast from the real screens, not from a hand-written list.

---

## 7. Run it on real Android

Until now the app has run only in a browser. Change that.

1. Add a GitHub Actions workflow, started by hand, that builds the app, starts an Android emulator and local Supabase, and runs the Maestro flows. Save screenshots and a video of the run as artifacts.
2. Stay inside GitHub's free minutes. Set a time limit on each run, do not start it on every push, and never turn on paid usage. If the free allowance runs out, stop and tell me.
3. Fix what the emulator shows: safe areas, keyboard, back button, permissions, fonts, camera and secure storage.
4. Use the same workflow to make an **installable demo APK** that I can download from GitHub and open on my Android phone without a computer:
   - a separate build type with its own app name, "Aura Demo", and its own bundle ID, so it can never be mistaken for the real app
   - made-up people only, no server address and no keys
   - a small "Demo" label always visible
   - the normal production build must still refuse to start in demo mode, with a test that proves it
5. If any part cannot run, record the exact error, mark it **not run**, and continue.

An emulator is not a phone. Keep the real phone checks in `docs/PILOT.md` as my tasks.

---

## 8. Review loop

Work in this order: section 2, 3, 4 with 5, 6, 7. After each section, start **two fresh agents** that see the specs, this file, the screenshots and the diff, but not your reasoning.

- **Design reviewer.** Looks at every changed screen beside its "before" picture, at both phone sizes. Asks: Is it clear what to do in two seconds? Is anything misaligned, cramped, empty or inconsistent? Does it look like one app made by one careful team? Does it look like a generic template? Lists problems by screen, most serious first.
- **Bug and safety reviewer.** Uses the app like an impatient person and like an attacker. Checks the nine product rules at API level again.

Fix every critical and important finding, then review again, up to three rounds for each section. Look at the new screenshots yourself before calling a screen done. Passing tests do not prove that a screen looks right.

---

## 9. When to stop

Stop when all of these are true on a fresh clone of `main`:

- [ ] Every bug in section 2 is fixed and has a test, or a reason why it cannot have one.
- [ ] Every row in section 4 and every state in section 5 is done in `docs/POLISH.md`.
- [ ] All 12 journeys in section 6 pass three times in a row.
- [ ] Typecheck, lint, app, database, API, browser and accessibility checks pass, in any order.
- [ ] The Android emulator run passes, or is marked **not run** with the exact reason.
- [ ] The demo APK can be downloaded, or is marked **not built** with the exact reason.
- [ ] Both reviewers have no critical or important findings left.
- [ ] No placeholder text, missing icons, console errors or warnings caused by our code.
- [ ] `README.md`, `HANDOFF.md`, `docs/REVIEW.md` and `docs/PILOT.md` match the finished app.

Stop early only for the reasons in `AUTOPILOT.md` section 7. Do not keep adjusting things after this list is complete.

**Final message**

1. `AURA POLISH COMPLETE`, or `AURA POLISH STOPPED` with the reason
2. before and after pictures of the ten most important screens
3. bugs found and fixed, including new ones you discovered
4. real results of every check, and everything still **not verified**
5. where to download the demo APK, with simple steps to install it
6. my remaining tasks in order, with paid ones marked
