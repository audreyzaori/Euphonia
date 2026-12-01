import { describe, expect, it } from "vitest";
import { LESSONS, type Lesson } from "./lessons";
import { buildSteps } from "./lessonSteps";

const base: Lesson = {
  id: 99,
  level: 1,
  title: "T",
  difficulty: "easy",
  summary: "S",
  links: [{ label: "L", url: "https://example.com" }],
  routine: "R",
};

const kinds = (l: Lesson) => buildSteps(l).map((s) => s.kind);

describe("buildSteps", () => {
  it("lesson with drill and links has all five steps in order", () => {
    expect(kinds({ ...base, drill: "pitchSteps" })).toEqual(["explain", "listen", "try", "reflect", "summary"]);
  });

  it("lesson without drill has no try step", () => {
    expect(kinds(base)).not.toContain("try");
  });

  it("lesson with empty links has no listen step", () => {
    expect(kinds({ ...base, links: [] })).not.toContain("listen");
  });

  it("every lesson starts with explain and ends with summary", () => {
    for (const lesson of LESSONS) {
      const k = kinds(lesson);
      expect(k[0], `lesson ${lesson.id}`).toBe("explain");
      expect(k[k.length - 1], `lesson ${lesson.id}`).toBe("summary");
    }
  });
});
