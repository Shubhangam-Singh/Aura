# End-to-end flows

NOT RUN: written without a phone or emulator. Run on a development build:

    maestro test apps/mobile/.maestro/01-sign-up.yaml -e EMAIL=you@college.test -e CODE=123456

The sign-in code comes from the local mail inbox (http://127.0.0.1:54324). Photos and the selfie use the
system picker and camera, whose labels differ between devices: adjust those two steps for yours.
Run in order. 02 needs the account approved in the admin panel and a code from the host screen.
