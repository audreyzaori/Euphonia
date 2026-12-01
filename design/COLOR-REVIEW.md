# Euphonia Design & Color Review

> **Author:** Gemini (handed over by Claude via `.agents/tasks/gemini-design-color-review.md`, 2026-11-30)  
> **Scope:** Design-only audit of `design/euphonia-unslop.html` and `design/euphonia-gui.figcraft` against `dashboard-react/PRODUCT.md` and `dashboard-react/src/styles/01-base-and-themes.css`. No `dashboard-react/src` code was modified.

---

## 1. Color Review & Contrast Audit

All contrast ratios below were computed using the WCAG 2.1 relative luminance formula. Body text requires **>= 4.5:1**; large text (18pt / 14pt bold), icons, and chart marks require **>= 3.0:1**.

### 1.1 Token Table (Agreed Values)

| Token | Blossom (Light) | Dusk Plum (Dark) | Midnight (Dark) | Contrast Check & Verdict |
|---|---|---|---|---|
| `--bg-app` | `#f7f5f8` | `#141218` | `#0d1322` | **Pass** — neutral-tinted canvas; removes lavender wash while keeping studio warmth |
| `--bg-sidebar` | `#fcfbfd` | `#19161f` | `#11182b` | **Pass** — subtle 1-step separation from `--bg-app` |
| `--bg-surface` | `#ffffff` | `#1f1b26` | `#182036` | **Pass** — clean card surface |
| `--bg-subtle` | `#f1edf4` | `#282330` | `#1f2944` | **Pass** — secondary/muted surface |
| `--bg-selected` | `#fcebf3` | `#332231` | `#232f4f` | **Pass** — soft active nav / selected row |
| `--border` | `rgba(38,32,43,0.08)` | `rgba(240,234,245,0.08)` | `rgba(227,233,245,0.08)` | **Pass** — quiet hairline |
| `--border-strong` | `rgba(38,32,43,0.15)` | `rgba(240,234,245,0.16)` | `rgba(227,233,245,0.16)` | **Pass** — control borders & chart gridlines |
| `--ink-primary` | `#26202b` | `#f0eaf5` | `#e3e9f5` | **Pass** — `15.86:1` (Blossom), `14.31:1` (Dusk), `14.2:1` (Midnight) |
| `--ink-secondary` | `#5e5468` | `#b5abc0` | `#9eb0d1` | **Pass** — `7.13:1` (Blossom), `7.68:1` (Dusk) |
| `--ink-muted` | `#6c6276` *(was `#847a8e`)* | `#998fa5` *(was `#82788e`)* | `#8997b8` | **Fixed** — old `#847a8e` (`3.76:1` on `#f7f5f8`) and `#82788e` (`4.04:1` on `#1f1b26`) failed 4.5:1; new values exceed `5.5:1` |
| `--accent` (CTA fill) | `#ffb6d5` | `#f093c2` | `#8fa6f0` | **Pass (Brand Preserved)** — keeps Blossom's soft, friendly character per `PRODUCT.md` |
| `--on-accent` | `#3a2c42` | `#140c1d` | `#0c121d` | **Pass** — `7.97:1` on `#ffb6d5`, `7.33:1` on `#f093c2`, `8.1:1` on `#8fa6f0` |
| `--ink-accent` (text/icons) | `#9e3b6b` *(was `#b06a96`/`#b84d7e`)* | `#f09bc2` | `#9db4f7` | **Fixed** — `#9e3b6b` on `#ffffff` is `6.3:1` (real app `#b06a96` was `3.80:1`, `#8a6aa8` was `4.32:1`) |
| `--zone-fem` | `#fbd6e6` | `#3d2236` | `#34203b` | **Pass** — pink = typically feminine |
| `--zone-fem-ink` | `#9c3866` | `#f09bc2` | `#e89ec8` | **Pass** — `5.00:1` (Light), `6.87:1` (Dusk) |
| `--zone-neutral` | `#f5e5b3` | `#38301d` | `#332d1c` | **Pass** — yellow = in between |
| `--zone-neutral-ink` | `#7a601b` | `#e8cf86` | `#e3ca84` | **Pass** — `4.76:1` (Light), `8.52:1` (Dusk) |
| `--zone-masc` | `#cde0f7` | `#1f2d42` | `#1b2b47` | **Pass** — blue = typically masculine (approximate) |
| `--zone-masc-ink` | `#355f91` | `#8cb6e8` | `#8cb6e8` | **Pass** — `4.88:1` (Light), `6.59:1` (Dusk) |
| `--good` / `--good-bg` | `#2d7559` / `#e7f6ef` | `#72cca5` / `#182e25` | `#71d0a1` / `#182a21` | **Pass** — `4.95:1` (Light), `7.48:1` (Dusk) |

### 1.2 Key Decisions from Step 1
1. **Blossom Brand vs. Contrast (`--accent`)**:  
   Keep the app's signature soft `#ffb6d5` fill with dark plum `#3a2c42` text (`7.97:1`) on primary buttons and active selections so Euphonia retains its *"soft, rounded, friendly"* `PRODUCT.md` character. Use `--ink-accent` (`#9e3b6b` in light, `#f09bc2` in Dusk Plum, `#9db4f7` in Midnight) exclusively for text links, active icons, and chart cursors so every text element clears `>= 4.5:1`.
2. **Dark Mode Chart Legibility (Dusk Plum & Midnight)**:  
   Muted zone fills (`#3d2236`, `#38301d`, `#1f2d42`) eliminate dark-mode pastel glare. Dashed target boxes use `--zone-fem-ink` / `--zone-masc-ink` at `70%` opacity (`>= 3.5:1` against dark zone fills) so they remain crisp on both pink and blue bands.
3. **One-off Hex Cleanup**:  
   All hardcoded hexes in `design/euphonia-unslop.html` Settings swatches (`#faf6ee`, `#c98a4b`, `#0d1220`, `#7ba6f7`) are tokenized as `--swatch-paper-*` / `--swatch-midnight-*` preview tokens.
4. **No Decorative Glows or Gradients**:  
   The live reading cursor uses a solid `--ink-accent` dot with a crisp `2.5px` `--bg-surface` ring (no radial glow halo). Resonance gauge segments encode data zones (`masc` / `neutral` / `fem`) rather than decoration.

---

## 2. Shell Decision: Sidebar vs. Top Tabs

- **Decision**: **Keep the 240px left sidebar on desktop (`>= 980px`), collapsing to a compact top bar on narrow/mobile screens (`< 980px`).**
- **Rationale**: With 6 top-level destinations (`Today`, `Live`, `Recordings`, `Lessons`, `Progress`, `Settings`) plus persistent calibration status (`Calibrated · 28 cm`) and quick theme/language switchers, a left sidebar keeps navigation quiet, aligned in one column, and frees vertical height for the Pitch × Resonance map and Guided Lessons path.
- **Implementation Cost**: Medium — touches the top-level shell in `dashboard-react/src/App.tsx` and `07-tab-shell.css` (moving `<nav>` from horizontal pills to a CSS Grid sidebar + responsive `@media (max-width: 980px)` top bar). Individual view components (`LiveView`, `TakesView`, `LessonsView`, `ProgressView`) stay intact.

---

## 3. Guided Lessons ("Duolingo-style Path") & Screen Spec

Grounded in `dashboard-react/src/lessons/lessons.ts` and `dashboard-react/PRODUCT.md`:

### 3.1 Real Units & Lesson Nodes (from `lessons.ts`)
- **Level 1 — Foundations**:
  1. `Inspiration` (easy)
  2. `Vocal tract length` (hard · drill: `whisperSlide`)
  3. `Pitch` (medium · drill: `pitchSteps`)
- **Level 2 — Resonance & Melody**:
  4. `Resonance` (hard · drill: `darkBright`)
  5. `Open quotient` (easy)
  6. `Intonation` (medium · drill: `intonation`)
- **Level 3 — Shaping & Clarity**:
  7. `Articulation` (medium)
  8. `Vocal twang` (easy)
  9. `Throat closure` (hard)
- **Level 4 — Putting It Together**:
  10. `Exploration` (easy)
  11. `Polishing` (medium)
  12. `Performance` (hard)

### 3.2 Guardrails (`PRODUCT.md`)
- **No** streak-loss guilt, hearts/lives, leaderboards, countdown pressure, red failure states, or XP scoring of the voice.
- **Yes**: Gentle progress (`3 of 12`), soft checkmarks on completed nodes, an active **"Continue"** pill on the current node, *"nothing here is locked or required"* (any node can be opened out of order), and visible safety/rest notes.

### 3.3 Lesson Player Step Types (Components)
1. **Explain**: Short instruction + safety/comfort note.
2. **Listen**: Reference clip card (Selene Archive / example) with play/pause and duration.
3. **Try (Live Feedback)**: Inline Pitch × Resonance mini-map or pitch trace with real-time reading + **Empty / Mic-off / Error** states.
4. **Reflect**: *"How did that feel?"* gentle self-check chips (`Easy & relaxed`, `Neutral`, `A bit tight — rest`).
5. **Summary (Lesson Complete)**: What you practiced, one measured number (e.g. `Median pitch: 208 Hz`), next step, plus **`Practice again`** and **`Back to path`**.

### 3.4 Motion Specification (for Claude)
- **Tab / Step transition**: `opacity` + `translateY(6px -> 0)`, `200ms cubic-bezier(0.22, 1, 0.36, 1)`.
- **Node completion**: Checkmark scale `0.85 -> 1.0` + `opacity`, `180ms cubic-bezier(0.22, 1, 0.36, 1)`.
- **Live reading cursor / gauge thumb**: `left` / `top` / `transform` over `240ms cubic-bezier(0.22, 1, 0.36, 1)`.
- **Reduced motion (`prefers-reduced-motion: reduce`)**: All transitions and animations collapse to `0.01ms` (instant state swap).

---

## 4. Typography Note (Known Limit)
The prototype uses `Plus Jakarta Sans` + `JetBrains Mono` (`tabular-nums`). The Electron/React app currently uses the system `ui-rounded` stack (`01-base-and-themes.css`). Shipping `Plus Jakarta Sans` + `JetBrains Mono` offline in Electron is ~180 KB (woff2, OFL-licensed), or `tabular-nums` can be applied directly to the existing `ui-rounded` stack at zero bundle cost.
