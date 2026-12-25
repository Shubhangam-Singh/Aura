# AUTOPILOT: build without waiting for me

I am the owner. Build the whole app in `AURA_SPEC.md`, phases 0 to 8, without asking for approval between steps. Review your own work, fix what you find, and stop only when section 7 says so.

**This file replaces every "stop", "wait", "ask me" and "after I approve" rule in `AURA_SPEC.md`,** except the limits in section 2 here. Everything else in the spec still applies, above all the nine product rules, the security rules and the handoff rules.

In your first commit, add a line to `AGENTS.md` pointing to this file, so that Cursor and other tools follow it too.

---

## 1. What you may do without asking

- Make product, design and technical choices. Pick the simplest safe option and record it in `docs/DECISIONS.md` with the reason.
- Install free, well-maintained packages that the spec needs.
- Create branches, commit, push, open pull requests, and merge your own pull request into `main` once it passes section 4.
- Refactor or replace your own earlier code.
- Correct a clear mistake in the spec. Record what you changed and why. You may not weaken a safety, privacy or security rule this way.

Do not end a turn with a question, a plan for approval, or "shall I continue?". Decide, record it, and carry on.

## 2. Hard limits

Never do these. Add them to "Waiting on the owner" in `HANDOFF.md` and keep building everything else.

- Spend money, start a trial, or create an account with any service.
- Deploy to production, submit to a store, or let any real person use the app.
- Send real emails or notifications, or send user data to an outside service.
- Force-push, rewrite shared history, or delete or overwrite work you did not make.
- Commit or print secrets, or put invented keys in the code as if they were real.
- Work around a network block, a permission or a branch restriction. Report it.
- Skip, delete or weaken a test or a security rule to get a pass.

## 3. Decisions already made

These answer your open questions. Keep the marked values in config so I can change them later.

**Pilot**

| Topic | Decision |
|---|---|
| Phones | Android first. Keep all code working for iPhone too. |
| Who can join | Only one allowed college email domain. Use the config value `PILOT_EMAIL_DOMAIN`. Do not guess it. |
| Entry before approval | Not allowed. Registration opens several days before the event. |
| Moderators | At least one named moderator on duty for the whole event. Names go in the runbook as blanks for me to fill. |
| Age | Date of birth and selfie check in the app, plus an ID check at the door by event staff. Never store ID documents or photos of them. |
| QR | Rotating code on the host screen by default. |
| Sign-in email | Standard SMTP through environment variables, so any provider fits. Use the local test inbox during development. |
| Domain | Not chosen yet. Use the config value `WEB_BASE_URL`. |

**Fixes to the spec**

1. "Download my data" lists sent compliments as "Sent" only, and never reveals a pass or a block.
2. One compliment per person per event, whatever the outcome.
3. After an unmatch, either person can still report the other from the Safety centre for 30 days. Keep the messages on the server for that time, hidden from both people. Explain this in the privacy policy draft.
4. Both people must fit each other's preferences. Gender and preferences are locked during a room session.
5. The room refreshes through the filtered server function every 20 to 30 seconds. Do not send room realtime events, because they could reveal Quiet people or join times. Use realtime only for a person's own inbox and their chats.
6. Pending compliments expire 12 hours after the event ends.
7. An under-18 date blocks that account on the server. Keep the block, not the date. Record that a new email address can get around this.
8. Menu then Block acts immediately. Menu then Report opens the form.

## 4. The loop for every phase

1. **Plan.** Write the phase's tasks and acceptance checks in `HANDOFF.md`.
2. **Build.** Work in small pieces. Write the test with the feature, and write the security test before the feature.
3. **Check.** Run typecheck, lint, app tests, database tests and secret scanning. Then use the app yourself: run the web build, walk through each changed screen, take screenshots, and look at them. Check loading, empty, error and offline states, a small phone size, and large text.
4. **Review.** Start a separate review agent with a fresh context. Give it the spec, this file and the diff, but not your own reasoning. Ask it to look for:
   - requirements that are missing or only partly built
   - ways to break the nine product rules by calling the API directly
   - data leaks through responses, errors, timing, logs, storage links or realtime
   - race conditions, repeated taps and expired sessions
   - tests that would still pass if the feature were broken
   - confusing copy, poor contrast and missing labels

   If you cannot start a separate agent, do a fresh pass yourself, reading only the spec and the diff. Record that it was a self-review.
5. **Fix.** Fix every critical and important finding, add a test for each, then review again, up to three rounds. Log minor findings in `docs/REVIEW.md`.
6. **Merge.** Merge only when CI is green and no critical or important finding is open. If you cannot merge, leave the pull request open and continue on a branch made from it.
7. **Hand off.** Update `HANDOFF.md` and start the next phase straight away.

If this session may only push to one assigned branch, do all the work there and use clear commits per phase instead of phase branches.

## 5. When something is blocked

- Try up to **three different** approaches. Repeating the same one does not count.
- If it is still blocked, write down the exact error and what you tried, then move to work that does not depend on it. Come back to it after each phase.
- If a security test cannot run or does not pass, the features that rely on it are **not verified**. Keep building if it is safe, but never call them finished.

**Known blockers**

- **Local Supabase:** if the images still cannot be downloaded, use plain Postgres with pgTAP and a small stand-in for the Supabase auth functions. Mark those results "tested on plain Postgres, not on Supabase".
- **Phones:** you may not have a phone or emulator. Test the web build in a browser, run the app tests, and try an Android build if the tools are available. Write the Maestro flows anyway, and mark anything you could not run as "not run".
- **Outside services:** build against an interface with a local fake, and list the fake in `HANDOFF.md`. A production build must refuse to start with a fake switched on.

## 6. Keep the state safe

- Follow the handoff rules in the spec. Update `HANDOFF.md` with every finished task, in the same commit.
- Push after every commit.
- After a restart or a shortened context, read `HANDOFF.md`, this file and the spec, run the tests, and continue from "Next step". Do not start over.

## 7. When to stop

**Stop when the app is code complete.** That means all of these are true, and you have checked them on a fresh clone of the final branch:

- [ ] Phases 0 to 8 are built, and only owner tasks remain.
- [ ] Every requirement in the spec is listed in `docs/REVIEW.md` with its file, its test and a status of `verified`, `not verified` or `owner task`.
- [ ] Typecheck, lint, app tests, database tests and secret scanning pass.
- [ ] The whole journey works in the web build with two test users: sign up, approval, join, compliment, match, chat, block, report, delete account.
- [ ] A final review agent has attacked the finished app as a whole, and no critical or important finding is open.
- [ ] No screen is a placeholder, and no fake can run in production.
- [ ] A new person can go from clone to running app using only the README.

**Stop early only if** a secret has leaked, continuing would break a limit in section 2, or every remaining task is blocked.

Do not add features after the list is complete.

**Your final message must contain:**

1. `AURA BUILD COMPLETE`, or `AURA BUILD STOPPED` with the reason
2. the real output summary of each check
3. everything marked `not verified`, stated plainly
4. my tasks in order, with paid ones marked: accounts, keys, email provider, domain, real phone tests, moderators, legal review, store setup
5. exact steps to run the app on my own phone

Code complete does not mean ready for real people. Say so, and point me to `docs/PILOT.md`.
