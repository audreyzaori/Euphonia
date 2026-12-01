import { LESSONS, nextLesson } from "./lessons";

export type NodeState = "done" | "current" | "open";

// shortcut: current is only nextLesson's pick while progress is incomplete; nothing is ever locked
export function pathState(done: ReadonlySet<number>): { id: number; state: NodeState }[] {
  const current = done.size < LESSONS.length ? nextLesson(done).id : null;
  return LESSONS.map(({ id }) => ({
    id,
    state: done.has(id) ? "done" : id === current ? "current" : "open",
  }));
}
