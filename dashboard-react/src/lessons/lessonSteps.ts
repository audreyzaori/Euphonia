import type { Lesson } from "./lessons";

export type StepKind = "explain" | "listen" | "try" | "reflect" | "summary";
export interface LessonStep { kind: StepKind }

export function buildSteps(lesson: Lesson): LessonStep[] {
  const steps: LessonStep[] = [{ kind: "explain" }];
  if (lesson.links.length > 0) steps.push({ kind: "listen" });
  if (lesson.drill) steps.push({ kind: "try" });
  steps.push({ kind: "reflect" }, { kind: "summary" });
  return steps;
}
