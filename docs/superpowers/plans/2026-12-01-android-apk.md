# Android APK plan (Capacitor around the existing browser build)

Goal: installable APK of Euphonia reusing `dashboard-react` (the browser-mode build: WASM Praat engine, IndexedDB, no Electron sidecar).

## Why Capacitor
- Browser mode already works with no desktop bridge (`isBrowserMode`), so no rewrite. Capacitor wraps `dashboard-react/dist` in a WebView. Vite `base: "./"` already fits.
- Rejected: Electron (desktop only), React Native (full rewrite), TWA/PWA-only (no APK without hosting; mic/offline less reliable).

## Known risks (check first, in this order)
1. **Mic in WebView**: needs `RECORD_AUDIO` in AndroidManifest plus Capacitor/WebView `onPermissionRequest` grant. getUserMedia needs a secure origin: Capacitor serves `https://localhost` — OK.
2. **WASM Praat (Pyodide)**: size (tens of MB) and cold start on mid-range phones; load from bundled assets, never CDN. Measure boot time on a real device.
3. **Audio params**: `RAW_AUDIO` constraints (echo/noise off) in `src/audio/` may be ignored by some Android WebViews; test pitch accuracy vs desktop.
4. **Layout**: shell already collapses <980px to a top row; audit 390px screens, 44px targets, safe-area insets (`viewport-fit=cover`).
5. **Storage**: IndexedDB recordings can be evicted; request `navigator.storage.persist()`.
6. **Desktop-only features** (Reference targets, Singing, saved Progress) show "desktop only" notes; decide whether to hide them on mobile.

## Steps
1. Toolchain: install Android Studio (SDK 34+, build-tools, emulator); set `ANDROID_HOME`; JDK 17/21 for Gradle (current JDK 25 is too new for the Android Gradle plugin; use Studio's bundled JBR).
2. `cd dashboard-react && npm i @capacitor/core @capacitor/cli @capacitor/android && npx cap init Euphonia app.euphonia --web-dir dist && npx cap add android`.
3. `npm run build && npx cap sync android`; add `RECORD_AUDIO` + `MODIFY_AUDIO_SETTINGS` permissions.
4. Run on emulator, then on a real phone (`npx cap run android`): record a take, confirm WASM engine boots and results match desktop.
5. Fix mobile findings (risks 2–5), add Playwright mobile-viewport checks.
6. Icons/splash (`@capacitor/assets`), app id, versionCode; debug APK: `cd android && ./gradlew assembleDebug` -> `app/build/outputs/apk/debug/`.
7. Release: create keystore (keep OUT of git), `assembleRelease`, sign. Play Store needs AAB (`bundleRelease`) and a privacy policy (mic use, data stays on device).
8. Add `npm run android:build` script and a README section.

## Not decided
- App id / name for the store; whether to publish or sideload only (GPL fork notice must ship in-app).
