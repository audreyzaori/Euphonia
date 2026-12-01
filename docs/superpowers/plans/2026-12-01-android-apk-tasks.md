# Android APK tasks (derived from 2026-12-01-android-apk.md)

Spec: docs/superpowers/plans/2026-12-01-android-apk.md. Global constraints: no new strings outside src/i18n/es.json; noRawHex guard; keystore/signing files never in git; do not touch Electron/desktop code paths; commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; no Android SDK is installed on this machine, so do NOT try to build the APK or install system software (only `npx cap sync` and web build checks). App id `app.euphonia`, name `Euphonia`.

## Task 1: Add Capacitor Android platform
In dashboard-react: install `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` (same major), `npx cap init Euphonia app.euphonia --web-dir dist` (create capacitor.config.ts), `npx cap add android`. Add to AndroidManifest.xml `RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS` permissions. Add .gitignore entries for android build outputs (android/.gradle, android/build, android/app/build, android/local.properties, *.keystore, *.jks) while keeping the android project sources committed. Run `npm run build && npx cap sync android` and confirm it succeeds and the existing tests (`npm test`) still pass.

## Task 2: Request persistent storage
At app startup (dashboard-react/src/App.tsx or the browser bridge init in dashboard-react/src/browser/), call `navigator.storage?.persist?.()` once, only in browser mode (`isBrowserMode`), swallowing errors. Write a small test (vitest) for the helper (feature present → called once; absent → no throw). Extract the helper as a small function in dashboard-react/src/browser/.

## Task 3: Build script and README
Add npm script `android:build` in dashboard-react/package.json (`npm run build && cap sync android && cd android && gradlew assembleDebug` — Windows-safe form), and a README section "Android (experimental)" listing prerequisites (Android Studio, JBR, ANDROID_HOME), commands, where the APK lands, and the GPL fork notice requirement. Do not claim it was run on a device.
