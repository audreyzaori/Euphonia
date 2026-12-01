import { t } from "../i18n";
export type TabId = "today" | "live" | "lessons" | "takes" | "progress";

export const TABS: { id: TabId; label: string }[] = [
  { id: "today", label: t("Today") },
  { id: "live", label: t("Live") },
  { id: "lessons", label: t("Lessons") },
  { id: "takes", label: t("Takes") },
  { id: "progress", label: t("Progress") },
];

export function parseTab(v: string | null): TabId {
  return TABS.find((t) => t.id === v)?.id ?? "today";
}

// While a recording is running, leaving the current tab would unmount the recorder and lose the take.
export function canSwitch(locked: boolean, from: TabId, to: TabId): boolean {
  return !locked || from === to;
}

export function nextTabIndex(i: number, n: number, key: string): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (i + 1) % n;
  if (key === "ArrowLeft" || key === "ArrowUp") return (i - 1 + n) % n;
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  return null;
}
