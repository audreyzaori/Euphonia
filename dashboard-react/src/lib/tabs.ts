export type TabId = "today" | "live" | "lessons" | "takes" | "progress";

export const TABS: { id: TabId; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "live", label: "Live" },
  { id: "lessons", label: "Lessons" },
  { id: "takes", label: "Takes" },
  { id: "progress", label: "Progress" },
];

export function parseTab(v: string | null): TabId {
  return TABS.find((t) => t.id === v)?.id ?? "today";
}

// While a recording is running, leaving the current tab would unmount the recorder and lose the take.
export function canSwitch(locked: boolean, from: TabId, to: TabId): boolean {
  return !locked || from === to;
}
