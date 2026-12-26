# Android flows

They run on an emulator in GitHub Actions: **Actions > Android > Run workflow**. `apps/mobile/e2e/android.mjs` starts them in
order and plays everyone else: it reads the sign-in email, approves the photos, and is the second person in the room.

On your own computer, with an emulator or phone connected (`adb devices`) and local Supabase running:

    node apps/mobile/e2e/android.mjs <path to a debug apk>

The demo app, exactly as people download it, needs no server:

    APP_ID=com.example.aura.demo node apps/mobile/e2e/android-demo.mjs aura-demo.apk
