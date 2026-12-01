<p align="center">
  <picture>
    <source srcset="assets/banner-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="assets/banner-light.svg" alt="Euphonia — finding the sound that feels like you" width="820">
  </picture>
</p>

> **About this fork.** This is a fork of [Euphonia](https://github.com/Yuuzulight/Euphonia) (itself based on [voice-training-ui](https://github.com/scratchyone/voice-training-ui)) that I keep working on, and anyone is welcome to use it. It adds a live resonance map, guided lessons, calibration, singing and phrase matching. It is licensed GPL-3.0-or-later because of the tools it uses (Praat, ffmpeg); the original MIT notice is in `LICENSE-EUPHONIA-MIT`. Parts that suit the original project are sent there as pull requests. To package the desktop app, download an ffmpeg Windows build to `electron/resources/ffmpeg/ffmpeg.exe` (it is not committed).

Euphonia is a voice-feminization training tool. Record yourself, and it analyzes the recording and surfaces clear, actionable metrics so you can track your progress over time.

Originally created by [scratchyone](https://github.com/scratchyone) as [voice-training-ui](https://github.com/scratchyone/voice-training-ui). This fork adds automated Gemini-powered insights, a standalone desktop app, and a browser version.

These metrics are grounded in established acoustic research, not professional clinical guidance. Treat Euphonia as one tool among several in your voice training toolkit, not a definitive assessment.

For results that are meaningfully comparable over time, read the same passage with a similar microphone setup each time. The Rainbow Passage is used as the reference passage throughout this guide.

## Preview

Here's the dashboard after a take — the headline metrics up top, then resonance, which is the cue that carries a voice beyond pitch alone. Every number is framed as a compass rather than a verdict, and each card explains what it's measuring and which direction is which.

![The Euphonia dashboard showing pitch, range, loudness, variability, clarity and steadiness cards above the resonance breakdown](HLdkXJnXwAAVpuS.jpg)

Shown in **blossom**, the default. There are eight themes — three light, five dark — switchable from the header or ⚙️ Settings.

### The app at a glance

A sidebar with five tabs, one job each. Shown in the default **blossom** theme at 1440 px.

| | |
|---|---|
| **Today** — your next lesson, how far along the path you are, and your take count.<br>![Today tab: next lesson card, progress ring and three counters](docs/images/today.png) | **Live** — a map of pitch against resonance while you speak. Nothing is saved.<br>![Live tab: the pitch and resonance map with a simulated voice](docs/images/live.png) |
| **Lessons** — a guided path following L's Voice Training Guide.<br>![Lessons tab: next lesson and the level list](docs/images/lessons.png) | **Takes** — record a passage and read the analysis.<br>![Takes tab: record button, teleprompter and trends](docs/images/takes.png) |

The Live shot uses the built-in voice simulator (Options → Simulate voice), so no microphone is needed to try it.

There are three ways to use Euphonia, depending on your platform and how comfortable you are working in the code:

## Desktop app (recommended if you just want to use it)

Euphonia is available as a Windows desktop app. No terminal, no account, no API key — install it, open it, record a take, and everything works instantly, including a written insight for every take. All your recordings and data stay on your own machine, in your own user folder.

**Currently Windows-only.** A macOS build was part of the original plan but hasn't actually been built yet. If you're on a Mac, use the developer workflow below for now.

### 1. Install it

1. Go to the [**Releases page**](../../releases) and download the latest `Euphonia Setup *.exe`.
2. Run the installer.
3. Windows will show a blue **"Windows protected your PC"** warning. That's expected — the installer isn't code-signed (no certificate; not worth the cost for a small group of friends), not a sign anything's broken. Click **"More info"**, then **"Run anyway"**.
4. The installer runs with no further prompts and launches Euphonia when done.

From then on, Euphonia checks for new versions in the background and downloads them automatically. You'll see a small toast in the corner when one's ready, with a **"restart to update"** button, so there's no need to revisit the Releases page yourself.

### 2. Record your first take — no setup needed

1. Type a short label for what you're practicing (e.g. "Rainbow Passage, morning") in the box next to the record button.
2. Click **🎙️ record**, allow microphone access if Windows asks, and read your passage.
3. Click **⏹️ stop & analyze** when you're done. The app analyzes the recording locally, in a few seconds, and adds it to your dashboard.

For results you can actually compare over time, read the *same* passage with a *similar* microphone setup each time. I use the Rainbow Passage myself.

### 3. Read your results

The dashboard shows, for your latest take: pitch, resonance (formants), loudness, steadiness (jitter/shimmer), vocal weight, and a register/phrasing breakdown of where your voice stays in or falls out of your target range. Click any metric card to see the full scale, with your past takes and real reference voices plotted alongside so you can see where you sit. The **"What do these mean?"** section at the bottom explains each metric in plain language. Every number here is meant as a compass, not a judge — a hint toward what to work on next, never a verdict.

Prefer a different look? There are eight themes, three light and five dark, one click away from the moon/sun button in the header or the picker in **⚙️ Settings** — whichever you pick is remembered on this machine.

### 4. Get a written insight for a take

Click **✨ generate insight** under "Insights for this take" for a short, honest write-up of what's working and the single clearest thing to try next. It's generated instantly from the metrics above, no setup or account required, and cached once generated so opening the same take again won't regenerate it.

### 5. (Optional) Upgrade to richer, AI-written insights

The built-in insight above is deliberately simple and reliable. It can't misread your numbers, but it also can't vary its phrasing much. If you'd like more personalized, varied writing instead, add a free **Gemini API key**:

1. Click the **⚙️** button in the top-right corner, any time.
2. Go to [aistudio.google.com/apikey](https://aistudio.google.com/apikey), sign in with a Google account, and click **Create API key**.
3. Copy the key and paste it into the Settings screen.

Once a key is added, any take showing the built-in insight will offer a **"✨ upgrade to an AI-written insight"** button that swaps in the richer version. The key is stored encrypted on your machine and never sent anywhere except Google's Gemini API. Nothing else in the app changes or requires this — it's purely an upgrade, not a setup step.

Desktop app only: instead of pasting the key into Settings you can put `GEMINI_API_KEY=...` in a `.env` file (see `.env.example`) in the repo root (dev) or next to the app's `.exe` (installed), or set the `GEMINI_API_KEY` environment variable. A key saved in Settings takes priority. `.env` is git-ignored; on a take showing the built-in insight, a caption says when the key comes from .env.

### 6. Back up, or delete, your recordings

Open **⚙️ Settings** and click **💾 export all recordings** any time to save a full copy of your recordings, audio, and analysis to a folder of your choosing. It's a plain folder, not a locked-in format, so you can move or archive it however you like.

To remove a single take, use the small 🗑️ button on its card in **All recordings**. To clear your whole history at once, use **delete all recordings** in the Settings danger zone. Both ask for confirmation first and can't be undone, so back up first if you want to keep anything.

## Browser version (works on macOS, Linux, and mobile too)

**[yuuzulight.github.io/Euphonia](https://yuuzulight.github.io/Euphonia/)** — no install, no account. Works on any platform with a modern browser, phone included.

This runs the same Praat voice-analysis engine as the desktop app, compiled to WebAssembly. Everything happens locally in your browser tab: nothing is uploaded anywhere, and once the page has loaded once it works offline. Recordings live in your browser's local storage (IndexedDB) instead of a file on disk, so they stay on that device and in that browser. Export a backup (⚙️ Settings → 💾 export all recordings) if you want to move them elsewhere or keep a copy.

Everything from the desktop app works the same way here: instant written insights, the optional Gemini upgrade, delete/export, register & phrasing analysis — including the same eight light/dark themes, switchable from the header button or **⚙️ Settings** and remembered on this device. The one thing missing is auto-update — just refresh the page for the latest version.

**Mobile:** the layout, the record → analyze → results flow, and the populated
dashboard have been checked at phone and tablet viewports, down to 320px wide,
with an automated audit (`scripts/audit_responsive.mjs`) covering horizontal
overflow, chart label legibility, touch target sizes and modal reachability.
That audit runs in browser viewport emulation, which is not the same as a real
handset — it can't tell you how iOS Safari's collapsing toolbar behaves or how
the record button falls under a thumb. Microphone capture in particular hasn't
been verified on physical hardware. If something misbehaves on your device,
[open an issue](../../issues).

## Tabs, live map and lessons (desktop app)

The app has five tabs: **Today** (next lesson and a shortcut to Live), **Live**, **Lessons**, **Takes** (recording and analysis), and **Progress** (saved results over time). The tab bar locks while a take is recording.

**Live** shows a map of pitch (up/down) against resonance (darker/brighter) while you speak, without saving anything. Before you use it, calibrate it in **Options**: the mic-distance step and the own-voice step set the map's edges for your mic and your voice. Live resonance is approximate; see `docs/notes/known-issues.md`.

**Lessons** follow the level structure of [L's Voice Training Guide](https://rentry.co/Lsguide), paraphrased in the app. For listening, each lesson links out to the [Selene Archive](https://selenearchive.github.io/). Lessons with a measurable goal have a live drill on the map; the others are self-study.

To check the layout across the tabs, build and serve the dashboard, then run the screenshot script (it writes to the git-ignored `screenshots/` folder, at 1280 px and 390 px wide):

```
cd dashboard-react && npm run build && npx vite preview --port 4173
node scripts/screenshot_tabs.mjs            # EUPHONIA_CHROMIUM=<path> to use a custom browser
```

## Developer workflow

This is how you'd customize Euphonia, add features, or get the deeper hand-authored insight style instead of the desktop app's automated template or Gemini insights.

Start with `ARCHITECTURE.md`. It covers how the app works end to end — the annotation system, the color and copy conventions, the analysis methodology — and documents the desktop app's architecture in depth if you want to build on it.

The difference from the other two paths is where insights come from. Rather than generating them in the UI, this one keeps authoring in the repo: you run `analyze.py` over a take, then write that recording's insight by hand against its metrics as an annotation entry, and the dashboard renders it. `.claude/skills/analyze-voice/SKILL.md` writes that routine out step by step.

If that sounds like more than you want, use the desktop app above instead.

## Voice Coach additions

This fork adds practice tools on top of Euphonia (desktop app only; the browser/Pyodide build does not include them):

- **Teleprompter** for reading a passage while you record.
- **Reference clips as targets**: import an audio clip of a voice you like and keep its pitch contour as a target.
- **Phrase matching**: record the same phrase and see the pitch offset and contour shape error against a target.
- **Singing scoring and vocal range**: sing a bundled melody (`melodies/`) and get per-note hits and cents error, plus your range.
- **"In my own key" singing mode** (the default, remembered between sessions): notes are scored relative to the key you actually sang in, and the shift is shown in words (for example "about 2 semitones lower than written"). "Exact pitch" is still available.
- **Saved results and Progress**: every scored take is saved automatically as numbers only (never audio), dated, and shown in the Progress section with trends. You can delete one result or all of them. Results live in a `voice-coach-sessions/` folder under the app's user-data folder.
- **Deleting reference targets** from the reference screen (the clip and its contour are removed).
- Settings' "export all recordings" and "delete all recordings" do **not** touch saved results or reference targets.
- **Live pitch/brightness view** while you speak.
- **Input device picker** in Settings, and a **partial take** is kept if the headset drops out mid-recording.

**ffmpeg is required for recording in the packaged app.** MediaRecorder produces webm, which is converted with a static `ffmpeg.exe` committed at `electron/resources/ffmpeg/ffmpeg.exe` (ffmpeg 9.0.2 essentials build from gyan.dev, stored with Git LFS, so run `git lfs pull` after cloning; its license is next to it). Without it the installer cannot be built and recordings cannot be decoded. WAV input does not need it. Packaging fails fast if `ffmpeg.exe` is a Git LFS pointer or a stub; run `git lfs pull`.

Tests:

```
uv run pytest
cd dashboard-react && npm test
node scripts/test_protocol_paths.js && node scripts/test_theme_tokens.js && node scripts/test_vc_parse.js
node scripts/test_json_store.js && node scripts/test_spawn_timeout.js && node scripts/test_check_ffmpeg.js   # need `cd electron && npm run build` first
node --experimental-strip-types scripts/test_file_name.mjs   # Node >= 22.18 runs it without the flag
uv run scripts/build_sidecar.py && uv run scripts/smoke_sidecar.py   # frozen sidecar check
```

**License:** Voice Coach is open source under **GPL-3.0-or-later** (see `LICENSE`). Praat and Parselmouth are GPL, and the bundled ffmpeg build is GPL, so a distributed build is a GPL work anyway. The Euphonia code this is forked from stays available under its original MIT license (`LICENSE-EUPHONIA-MIT`).

## Building the desktop app

Prerequisites: **uv** (Python), **Node + npm**, and **ffmpeg** on your PATH for the dev build steps below. The packaged app bundles the ffmpeg.exe committed under `electron/resources/ffmpeg/` (see Voice Coach additions); wav files work without it.

```fish
# 1. Build the dashboard UI
cd dashboard-react && npm install && npm run build && cd ..

# 2. Freeze the analyzer into a standalone executable
uv sync
uv run scripts/build_sidecar.py          # → dist-sidecar/analyze.exe

# 3. ffmpeg for bundling is already committed (Git LFS) at
#    electron/resources/ffmpeg/ffmpeg.exe; run `git lfs pull` if it is a pointer file.

# 4. Build the Electron app + installer
cd electron && npm install && npm run build && npx electron-builder
# → electron/release/*.exe (installer) and electron/release/win-unpacked/ (unpacked build)
```

To run it in dev without packaging: `cd electron && npm run build && npx electron .`. This spawns `analyze.py` via `uv run` instead of a frozen sidecar, so you'll still need `ffmpeg` on PATH.

The full architecture — the Electron shell, the `app://` protocol that bridges the renderer to your local files, the IPC surface, the Gemini insight generation — is documented in `ARCHITECTURE.md`.

## Android (experimental)

The browser build can be wrapped as an Android app with Capacitor (project in `dashboard-react/android`). **The debug APK build has not been verified**: Gradle was never run here and the app has not been tested on a device or emulator, microphone capture included.

Prerequisites: **Android Studio** (SDK 34+ and build-tools), the `ANDROID_HOME` environment variable pointing at the SDK, and Android Studio's bundled **JBR** (JDK 21) as the Gradle JDK. A system JDK 25 is too new for the Android Gradle plugin; point `JAVA_HOME` at the JBR (`<Android Studio>\jbr`).

```bash
cd dashboard-react && npm install
npm run android:build        # build web app, cap sync android, gradlew assembleDebug
```

The APK lands in `dashboard-react/android/app/build/outputs/apk/debug/app-debug.apk`. To run on an emulator or phone instead, use `npx cap run android`.

If you distribute the APK, it is a GPL-3.0-or-later work like the rest of this fork. Keep the fork notice and `LICENSE`, and offer the source. See License below.

## License

**Voice Coach (this fork)** is licensed under the **GNU General Public License, version 3 or (at your option) any later version** — see `LICENSE`. That covers the additions in this repo (`vc_analysis/`, the teleprompter, reference targets, phrase matching, singing, live view, device picker, packaging scripts and docs) and the combined work.

**Upstream Euphonia** (the code this fork is based on, by its original author) is licensed under the **MIT License**; its copyright and permission notice is kept in `LICENSE-EUPHONIA-MIT`, as the MIT License requires. The upstream text below describes that original code.

All upstream code and content — `analyze.py`, the React dashboard, the annotation skill, and the docs — is licensed under the **MIT License** (see `LICENSE-EUPHONIA-MIT`).

I also dedicate my own code and content to the **public domain**, in jurisdictions where that's legally meaningful — use it under the MIT License or as public domain, whichever suits you. (Many countries lack a legal framework for public-domain dedication, which is why the MIT License is there too.) This doesn't apply to the third-party assets credited below.

**Note on the analyzer's GPL dependency:** `analyze.py` uses **Praat** (via the **parselmouth** library) at runtime, both GPLv3. This repo contains none of their code and is distributed source-only — you install parselmouth separately, via `uv` — so the source stays MIT / public domain. But if you distribute a *bundled artifact* that ships Praat/parselmouth together with this code (a compiled binary, a packaged app, a Docker image with them baked in), that combined work falls under GPLv3 and has to be licensed accordingly.

**What this means for the packaged Euphonia installer:** it bundles `analyze.exe` (a PyInstaller build that freezes in Praat/parselmouth) alongside a GPLv3 ffmpeg build. That's exactly the "bundled artifact" case above — the source code in this repo stays MIT/public domain, but the built installer, as a combined work, is licensed as a whole under GPLv3. License texts for Praat, parselmouth, and the bundled ffmpeg build ship alongside the installer in `electron/resources/licenses/` (see `THIRD-PARTY-LICENSES.md` there), so recipients get the notices GPLv3 requires.

## Credits & third-party assets

- **Reference voices** — the preview clips in `dashboard-react/public/reference-audio/` and the measured values in `reference.json` come from the **VCTK Corpus** (CSTR, University of Edinburgh — Veaux, Yamagishi & MacDonald), licensed **CC BY 4.0**. The clips were trimmed and transcoded but remain under CC BY 4.0. <https://datashare.ed.ac.uk/handle/10283/3443> · <https://creativecommons.org/licenses/by/4.0/>
- **Praat** (Boersma & Weenink) and **parselmouth** (Jadoul, Thompson & de Boer), both GPLv3, power `analyze.py`.
- Other dependencies (React, Vite, Electron, wavesurfer.js, NumPy, …) retain their own respective licenses.
