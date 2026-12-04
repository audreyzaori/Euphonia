# Euphonia GUI A11y, Contrast, Responsive & Unslop Implementation Plan

**Goal:** Fix all P1 and P2 GUI audit findings in `dashboard-react/src/` (WCAG AA contrast & focus rings, `color-scheme: dark`, `OnboardingModal` & `Takes` keyboard accessibility, mobile responsive fixes, Lessons flow polish, and `unslop` chrome cleanup) while keeping `test_theme_tokens.js`, `noRawHex.test.ts`, and `check_i18n.mjs` green.

## Checklist
- [x] **Task 0:** Save implementation plan document
- [x] **Task 1:** Fix theme contrast, `color-scheme: dark`, focus rings, and flat chrome (`01-base-and-themes.css`, `06-touch-targets-and-affordances.css`, `07-tab-shell.css`, `08-lessons-and-polish.css`, `11-lesson-player.css`)
- [x] **Task 2:** Fix `OnboardingModal`, `App`, `LiveScreen`, `RecordingCard`, `Progress`, `ThemeToggle`, `StatCard` a11y & chrome cleanup, plus `es.json` i18n sync
- [x] **Task 3:** Fix responsive layout and Lessons flow (`09-screens.css`, `LessonsView.tsx`, `LessonPlayer.tsx`)
- [ ] **Task 4:** Verify with `test_theme_tokens.js`, `check_i18n.mjs`, `npm test`, and `npm run build`
