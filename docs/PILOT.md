# Pilot

**Code complete is not ready for real people.** Nobody outside the team uses it until every box is ticked.

## Must be done first (owner)
- [ ] Lawyer review of Terms, Privacy Policy, Guidelines, Child Safety Standards (DPDP Act). (paid)
- [ ] College permission in writing, and a welfare or security contact.
- [ ] Hosted setup from `docs/RUNBOOK.md`, and the manual checks in `docs/SECURITY.md`.
- [ ] Phone tests below on at least two Android phones (one mid-range) and one iPhone if possible.
- [ ] Named moderators, and door staff briefed.
- [ ] Word filter reviewed by Hindi and Tamil speakers.
- [ ] A dry run with 10 friends who know it is a test.

## Phone tests (an emulator is not a phone: these are yours)
Start with the demo app (`README.md`, "Try it on an Android phone"): it needs nothing but the phone. It can tick the boxes marked (demo).
- [ ] Sign up with a real college email; code autofill and paste work.
- [ ] Photo picker, selfie camera, and approval.
- [ ] Scan the host screen QR from 3 metres, in the dark.
- [ ] Two phones see each other, and disappear on leave and on time.
- [ ] Compliment, match, chat; airplane mode then retry gives no duplicates.
- [ ] Join takes under 3 s on 4G. Room scrolls smoothly with many people.
- [ ] (demo) Largest system font size: every button still reachable. TalkBack reads every control.
- [ ] (demo) Reduced motion on: no spinning auras.
- [ ] Android screenshot blocked; notification text on lock screen.
- [ ] (demo) Emergency button opens the dialler and does not call.
- [ ] (demo) Haptics on joining, sending and matching feel light.
- [ ] (demo) Swiping a sheet down closes it; Android Back closes sheets first, then goes one step back.
- [ ] (demo) The keyboard never covers the field or its button, on the smallest phone you have.
- [ ] Replace a photo on an iPhone: the picker opens after the sheet closes.

## Five questions for friends who try the prototype
Send them the file `aura-demo.apk` yourself, for example in a chat: they cannot open this private repository. Android phones only.
They tap the file, allow the installation when Android asks, and tap **Install** (if Play Protect warns: **More details**, then
**Install anyway**; it is signed with a test key). In **Aura Demo** the screens say what to type: any email, any six digits, and the
event code PARTY NGHT7. Then ask:
1. What did you think would happen when you tapped Join? Was anything a surprise?
2. Would you stay Open, switch to Quiet, or use Aura only? Why?
3. Was there any moment you felt watched, judged or unsafe?
4. Would you actually send one of these compliments? Which lines would you never use?
5. What would stop you from registering before the event?

## What we measure (totals per event only)
`/admin` > Events > Totals: joined, peak, approved before start, Open/Quiet/Aura-only shares, share who got a
compliment, accepted, left within 10 minutes, reports and blocks per 100. By gender only when every group has
at least 10. If women leave early or go Quiet much more than men, fix that before any feature.
