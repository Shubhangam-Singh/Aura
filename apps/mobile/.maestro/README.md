# Android flows

They run on an emulator in GitHub Actions: **Actions > Android > Run workflow**. `apps/mobile/e2e/android.mjs` starts them in
order and plays everyone else: it reads the sign-in email, approves the photos, and is the second person in the room.

On your own computer, with an emulator or phone connected (`adb devices`) and local Supabase running:

    node apps/mobile/e2e/android.mjs <path to a debug apk>
