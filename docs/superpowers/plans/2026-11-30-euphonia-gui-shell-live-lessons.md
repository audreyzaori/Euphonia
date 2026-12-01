# Euphonia GUI: shell, Live, guided lessons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the approved Euphonia redesign for the app shell (sidebar), the Live screen, and Lessons as a guided path with a step-by-step player.

**Architecture:** Presentation changes stay in CSS tokens already in `dashboard-react/src/styles/01-base-and-themes.css`; new behaviour is pure functions (tab keys, lesson steps, path state) with vitest tests, consumed by thin React components. Existing data (`lessons/lessons.ts`, `drillGoals.ts`, `drillRunner.ts`, `loadDone/saveDone`) is reused, no new lesson content.

**Tech Stack:** React + TypeScript + Vite, vitest, plain CSS (files `01..09` in `src/styles/`), `t()` from `src/i18n` with strings added to `src/i18n/es.json`.

**Spec:** `design/COLOR-REVIEW.md` (approved), `design/euphonia-unslop.html` + `design/preview.png` (visual target), `dashboard-react/PRODUCT.md`. Remaining stages (Today, Progress, Takes, Settings, cleanup) get their own plans later.

## Global Constraints

- Calm product: no streak-loss, hearts, XP, leaderboards, countdowns, red failure states; feedback informs, does not grade (PRODUCT.md). Nothing in lessons is locked.
- Soft brand kept: `--accent` fill with `--on-accent` text; `--ink-accent` only for text/icons. No gradients or glow shadows on new work.
- Every theme (8: blossom, paper, light-mint, dusk-plum, dark-mint, midnight, cocoa, amber-night) uses tokens only; `src/lib/noRawHex.test.ts` must keep passing (no raw hex outside allowed files).
- Text contrast >= 4.5:1, touch targets >= 44px (`06-touch-targets-and-affordances.css`), visible focus rings, keyboard operable.
- Motion (exact): step/tab transition `opacity` + `translateY(6px -> 0)` 200ms `cubic-bezier(0.22, 1, 0.36, 1)`; node check `scale(.85 -> 1)` + opacity 180ms same easing; under `prefers-reduced-motion: reduce` all become instant.
- EN is the key language: every user string goes through `t()` and gets an `es.json` entry (glossary: Pitch=Tono, take=toma, dark=oscuro, bright=brillante).
- No emoji as icons in new UI. Recording lock: while `locked` (recording or practice running) tabs cannot change (`canSwitch`).
- Commit per task. After each task: `npx tsc -b` and `npx vitest run` (from `dashboard-react/`) pass.

## Review Focus

- Sidebar with narrow window (<980px): nav must stay usable as a top bar, no horizontal scroll.
- Tabs locked while recording: arrow keys must not move focus into a switch that `canSwitch` refuses.
- Lesson without a `drill` (7 of 12): player must skip the Try step, never show an empty step.
- All 12 lessons done: path shows "12 of 12", no "current" node, no crash on `nextLesson`.
- Corrupt/blocked localStorage for done-set: path renders with zero done.
- Leaving the player mid-drill with a running take: confirm before closing; otherwise close without prompt.

---

## Phase 0: prerequisites

### Task 0: Commit the existing working-tree changes

**Files:** modifies nothing new; stages the user's pending edits.
- [ ] Step 1: `git status` in repo root shows modified `.gitignore`, `dashboard-react/src/components/LessonsView.tsx`, `src/i18n/es.json`, `src/styles/08-lessons-and-polish.css`, and mine `01-base-and-themes.css`, `09-screens.css`; untracked `design/`.
- [ ] Step 2: Ask the user whether their LessonsView/es.json/08 css/.gitignore edits are ready to commit (they are not mine); commit mine separately: `git add dashboard-react/src/styles/01-base-and-themes.css dashboard-react/src/styles/09-screens.css design docs` (`.agents/` is gitignored) -> `git commit -m "design: contrast fixes, tabular-nums, approved design + plans"`.

---

## Phase 1: Shell (sidebar)

### Task 1: Vertical-aware tab key handling

**Files:**
- Modify: `dashboard-react/src/lib/tabs.ts`
- Test: `dashboard-react/src/lib/tabs.test.ts`
- Modify: `dashboard-react/src/components/AppTabs.tsx:15-25` (use the new function)

**Interfaces:**
- Produces: `export function nextTabIndex(i: number, n: number, key: string): number | null` in `lib/tabs.ts`. Returns the new index for `ArrowRight|ArrowDown` (+1 wrap), `ArrowLeft|ArrowUp` (-1 wrap), `Home` (0), `End` (n-1); `null` for any other key.

- [ ] **Step 1: Write failing tests** in `tabs.test.ts`:
```ts
import { nextTabIndex } from "./tabs";
test.each([["ArrowDown",1],["ArrowRight",1],["ArrowUp",4],["ArrowLeft",4],["Home",0],["End",4]])(
  "nextTabIndex from 0 with %s -> %i", (k, want) => expect(nextTabIndex(0, 5, k)).toBe(want));
test("nextTabIndex wraps forward", () => expect(nextTabIndex(4, 5, "ArrowDown")).toBe(0));
test("nextTabIndex ignores other keys", () => expect(nextTabIndex(0, 5, "a")).toBeNull());
```
- [ ] Step 2: `npx vitest run src/lib/tabs.test.ts` -> FAIL (`nextTabIndex` is not exported).
- [ ] Step 3: Implement in `lib/tabs.ts`; replace the if/else chain in `AppTabs.tsx onKeyDown` with `const n = nextTabIndex(i, TABS.length, e.key); if (n === null) return;` and keep `preventDefault`, `onChange`, focus.
- [ ] Step 4: tests PASS.
- [ ] Step 5: commit `feat(shell): arrow up/down move between tabs`.

### Task 2: Sidebar layout (CSS + markup)

**Files:**
- Modify: `dashboard-react/src/App.tsx:172-215` (header/hero, Settings button, tabs placement)
- Modify: `dashboard-react/src/components/AppTabs.tsx` (add `aria-orientation="vertical"` on the tablist, brand slot unaffected)
- Modify: `dashboard-react/src/styles/07-tab-shell.css` (replace `.wrap` single column and `.app-tabs` pills)
- Modify: `dashboard-react/src/i18n/es.json` only if a new string is added

**Interfaces:**
- Consumes: `TABS`, `canSwitch` (`lib/tabs.ts`), `ThemeToggle`, `LangToggle`, existing Settings handler `setShowOnboarding(true)`.
- Produces: CSS classes `.shell` (grid: 240px sidebar + 1fr main at >= 980px), `.shell-nav` (brand, `AppTabs`, footer with Settings button + `ThemeToggle` + `LangToggle`), `.shell-main` (the existing tab panel). Below 980px `.shell` is a single column and `.shell-nav` is a top bar.

- [ ] Step 1: In `App.tsx` wrap content: `<div className="shell"><aside className="shell-nav">brand + <AppTabs/> + footer</aside><main className="shell-main">header banner, error, tab panel</main></div>`. Remove the hero tagline's emoji only if the line is moved; otherwise leave for the cleanup phase. Replace the "⚙️" button text with an icon from `components/icons.tsx` (add a line-gear icon there if none) and keep `title={t("Settings")}` plus `aria-label`.
- [ ] Step 2: CSS: active item `background: var(--zone-fem-soft)`, `color: var(--on-accent)`, weight 600; idle `var(--ink-soft)`; sidebar background `var(--card)`, 1px `var(--line-soft)` right border, no shadows/gradients; items min-height 44px, radius 12px; focus ring `2px solid var(--accent)` offset 2px. `.shell-main` max-width 1120px, padding 40px. `@media (max-width: 979px)`: nav becomes a horizontal scrollable row (`overflow-x: auto`) above main.
- [ ] Step 3: Manual verify (no unit test for layout): `npm run build`, serve `dist` with `npx vite preview --port 4173`, screenshot at 1440x900 and 800x900 with Playwright (Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`), compare with `design/preview.png`; check blossom and dusk-plum; tab through nav with keyboard; start a recording and confirm other tabs refuse (`aria-disabled`).
- [ ] Step 4: `npx tsc -b && npx vitest run` pass. Commit `feat(shell): sidebar navigation`.

---

## Phase 2: Live

### Task 3: Map contrast and pitch reading card

**Files:**
- Modify: `dashboard-react/src/components/LiveMap.tsx` (zone opacity, dashed boxes, dot), `dashboard-react/src/components/LiveScreen.tsx` (reading card, next step)
- Create: `dashboard-react/src/live/nextStep.ts`
- Test: `dashboard-react/src/live/nextStep.test.ts`
- Modify: `dashboard-react/src/styles/09-screens.css` (fold the earlier Live override block into base rules where simple; keep otherwise)

**Interfaces:**
- Produces: `export function nextStep(reading: { pitchHz: number | null; resonance: ResonanceWord | null }): string | null` in `live/nextStep.ts` (`ResonanceWord` from `live/` types, see `src/live/`). Returns a short English sentence for the "Next step" line, or `null` when there is no reading. Wording must describe what is measured, no grades: e.g. dark resonance -> "Try a slower, softer vowel and watch the dot move toward bright."; no pitch -> `null`.

- [ ] Step 1: Failing tests: `nextStep({pitchHz:null,resonance:null})` is `null`; a "dark" reading returns a string containing "bright"; a "bright" reading returns a string that does not contain "should", "wrong", "bad".
- [ ] Step 2: run -> FAIL. Step 3: implement as a small lookup keyed by resonance word. Step 4: PASS.
- [ ] Step 5: UI: in `LiveScreen.tsx` render under the readout `<p className="live-next">` with `t(...)` of `nextStep` (hide when null); readout shows note + Hz at 28px (already) and "approximate" caption. In `LiveMap.tsx`: zones use `--zone-fem-soft` / `--zone-neutral` / `--zone-masc` at full opacity (no blur), dashed boxes `stroke: var(--ink-heading)` 2px dash `6 4`, position dot solid `var(--ink-heading)` with 3px `var(--card)` ring, no glow. Dot moves with `transform` 240ms easing; guarded by `useReducedMotion` (exists in `lib/useReducedMotion.ts`).
- [ ] Step 6: Verify visually (screenshot, 3 themes: blossom, dusk-plum, midnight) that dashed boxes are visible on pink and blue; tests/tsc pass; add es.json strings; commit `feat(live): bolder map, next step line`.

---

## Phase 3: Guided lessons

### Task 4: Lesson steps builder (pure)

**Files:**
- Create: `dashboard-react/src/lessons/lessonSteps.ts`
- Test: `dashboard-react/src/lessons/lessonSteps.test.ts`

**Interfaces:**
- Consumes: `Lesson` from `lessons/lessons.ts` (fields `summary`, `safety?`, `links`, `routine`, `drill?: DrillKind`).
- Produces:
```ts
export type StepKind = "explain" | "listen" | "try" | "reflect" | "summary";
export interface LessonStep { kind: StepKind }
export function buildSteps(lesson: Lesson): LessonStep[];
```
Order: `explain`, `listen` (only if `links.length > 0`), `try` (only if `drill` is set), `reflect`, `summary`.

- [ ] Step 1: Failing tests: lesson with drill+links -> `["explain","listen","try","reflect","summary"]`; lesson without drill -> no `"try"`; lesson with empty links -> no `"listen"`; every lesson in `LESSONS` returns a list starting `explain` and ending `summary`.
- [ ] Steps 2-4: run FAIL, implement, run PASS. Step 5: commit `feat(lessons): step builder`.

### Task 5: Path state (pure)

**Files:**
- Create: `dashboard-react/src/lessons/pathState.ts`; Test: `dashboard-react/src/lessons/pathState.test.ts`

**Interfaces:**
- Consumes: `LESSONS`, `nextLesson(done)` (`lessons/lessons.ts:127`).
- Produces: `export type NodeState = "done" | "current" | "open"; export function pathState(done: ReadonlySet<number>): { id: number; state: NodeState }[]` in `LESSONS` order. `current` is the id from `nextLesson(done)` only when `done.size < LESSONS.length`; all others not done are `open` (never locked).

- [ ] Step 1: Failing tests: empty set -> id 1 is `current`, rest `open`; `{1,2}` -> 1,2 `done`, 3 `current`; all 12 done -> no `current`, 12 `done`; out-of-order done `{5}` -> 5 `done`, current is `nextLesson` result.
- [ ] Steps 2-4: FAIL, implement, PASS. Step 5: commit.

### Task 6: Lesson path view

**Files:**
- Modify: `dashboard-react/src/components/LessonsView.tsx` (list region around :100-160 becomes the path; keep `loadDone/saveDone`, `openId`, `PracticeTimer`)
- Create: `dashboard-react/src/components/LessonPath.tsx`; `dashboard-react/src/styles/10-lesson-path.css` (import where `09-screens.css` is imported)
- Modify: `dashboard-react/src/i18n/es.json`

**Interfaces:**
- Consumes: `pathState`, `LESSONS`, level titles (`LEVELS` const in LessonsView; move to a shared export if needed).
- Produces: `export function LessonPath(props: { done: ReadonlySet<number>; onOpen: (id: number) => void }): JSX.Element`. Renders per level a heading, then nodes as `<button>`s: done = check icon + `aria-label` "<title>, done", current = filled `--accent` pill "Continue" with title, open = outlined. Header "N of 12 lessons done" with `<progress>`, note `t("Nothing here is locked or required.")`.

- [ ] Step 1: Failing render-free test is not available (no DOM test setup): verify with `grep` that `@testing-library` is absent; if absent skip component tests and rely on Tasks 4-5 logic tests plus manual check.
- [ ] Step 2: Implement `LessonPath`; `LessonsView` shows the path by default and the existing detail/player when a lesson is open (`open` state exists). Back button returns to the path.
- [ ] Step 3: CSS: vertical line connector between nodes (1px `--line-soft`), node 44px min height, check animation 180ms per Global Constraints, reduced-motion instant.
- [ ] Step 4: manual verify 3 themes + keyboard (Tab order top to bottom, Enter opens), tsc/tests pass; commit `feat(lessons): guided path view`.

### Task 7: Lesson player

**Files:**
- Create: `dashboard-react/src/components/LessonPlayer.tsx`; `dashboard-react/src/styles/11-lesson-player.css`
- Modify: `dashboard-react/src/components/LessonsView.tsx` (open lesson renders `LessonPlayer` in place of the long detail view; `PracticeTimer` moves inside Try/Explain or stays below)
- Modify: `dashboard-react/src/i18n/es.json`

**Interfaces:**
- Consumes: `buildSteps(lesson)`, `drillGoal`, `drillSteps` (`lessons/drillGoals.ts`), `DrillPanel`, `TractDiagram`, `LiveScreen` as already composed in `LessonsView.tsx`, `saveDone`.
- Produces: `export function LessonPlayer(props: { lesson: Lesson; done: boolean; onToggleDone: (id: number) => void; onExit: () => void }): JSX.Element`.

Step content (reuse existing rendering from `LessonsView.tsx`, move not rewrite): `explain` = `lesson.summary` + `lesson.safety`; `listen` = `lesson.links` as external links; `try` = the existing drill UI (`DrillPanel` + Live reading) and the `routine` text; `reflect` = three radio chips "Easy and relaxed" / "Neutral" / "A bit tight - rest" (local state only, not stored; YAGNI); `summary` = "What you practiced: <title>", the drill's anchor pitch only when the drill finished (`DrillState.anchorHz`, shown as "Median pitch: N Hz"), buttons "Practice again" (back to step 1) and "Back to path", plus the existing "Mark as done" checkbox.

- [ ] Step 1: Top bar: progress `<progress value=step+1 max=steps.length>`, Back / Skip / Next buttons always present (Next label "Next", last step hides Skip). Close "X" calls `onExit`; if a recording/practice is active (use the same `locked` signal passed from `App.tsx`, thread it as optional prop `busy?: boolean`) show `window.confirm`-free inline confirm text `t("Leave this lesson? Your current take will be lost.")` with two buttons.
- [ ] Step 2: Step transition CSS per Global Constraints; `key={step}` on the step container to retrigger; reduced-motion removes it.
- [ ] Step 3: `aria-live="polite"` on the step heading; focus moves to the heading on step change.
- [ ] Step 4: Manual verify: lesson 3 (Pitch, has drill) shows 5 steps; lesson 1 (Inspiration, no drill) shows 4 steps; finish drill, summary shows median pitch; "Mark as done" updates the path count; 3 themes; keyboard only; reduced motion on.
- [ ] Step 5: tsc/tests pass; commit `feat(lessons): step-by-step player`.

---

## Self-review (done)

- Spec coverage: sidebar decision, motion spec, step types, node states, guardrails, Live reading/next step, contrast constraints all map to tasks. Not covered by this plan (separate later plans): Today, Progress, Takes, Settings/Calibration, Onboarding, Cheat sheet, Update banner, emoji/gradient cleanup.
- Type consistency: `buildSteps`/`LessonStep`/`StepKind` (Task 4) are consumed by Task 7; `pathState`/`NodeState` (Task 5) by Task 6; `nextTabIndex` (Task 1) by `AppTabs`.
- Known gaps: no DOM test library means component behavior is verified manually; `ResonanceWord` type location in `src/live/` to be confirmed when implementing Task 3; "Recordings" vs "Takes" label is a pending decision (this plan keeps "Takes").
