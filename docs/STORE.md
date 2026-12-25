# Store checklist

## Apple (checked 2026-12-25 against developer.apple.com/app-store/review/guidelines)
- [x] 1.2 user content: filtering, reporting with timely response, blocking, published contact.
- [x] 5.1.1(v) account deletion inside the app.
- [ ] 2.1 demo account: run `supabase/demo/review-demo-on.sql` and give the reviewer the login and QR.
- [ ] 4.3(b) dating is a crowded category: in review notes, explain "event-only: visible only after scanning at
      an event, for that night; no swiping, scores or free first messages".
- [ ] Support URL, privacy policy URL (`<web>/legal/privacy`), age rating 18+, privacy labels (email, photos,
      name, date of birth, gender and preferences as sensitive data, messages, user ID, crash data).
- [ ] Apple Developer Program membership. (paid, yearly)

## Google Play (NOT re-checked: support.google.com is blocked here; points below are from AURA_SPEC section 13)
- [ ] Turn on **Restrict Minor Access**.
- [ ] Publish Child Safety Standards at `<web>/legal/child-safety` and complete the declaration.
- [ ] Data safety form, matching the privacy policy.
- [ ] Account deletion link: `<web>/delete-account`.
- [ ] Developer account. (paid, once)
- [ ] Read answers 16838200 and 14747720 before submitting.

## Notes for reviewers
- Demo sign-in: type the `@review.invalid` address and a password field appears.
- The demo event contains only invented profiles, with one compliment waiting; demo accounts cannot reach real
  people.
