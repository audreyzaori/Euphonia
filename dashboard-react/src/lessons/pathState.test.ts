import { describe, expect, it } from "vitest";
import { pathState } from "./pathState";

const states = (done: number[]) => pathState(new Set(done)).map((n) => n.state);

describe("pathState", () => {
  it("empty set: id 1 is current, rest open", () => {
    const p = pathState(new Set());
    expect(p[0]).toEqual({ id: 1, state: "current" });
    expect(p.slice(1).every((n) => n.state === "open")).toBe(true);
    expect(p.map((n) => n.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("{1,2} done: 1,2 done, 3 current", () => {
    const p = pathState(new Set([1, 2]));
    expect(p[0].state).toBe("done");
    expect(p[1].state).toBe("done");
    expect(p[2]).toEqual({ id: 3, state: "current" });
    expect(p.slice(3).every((n) => n.state === "open")).toBe(true);
  });

  it("all 12 done: all done, no current", () => {
    const all = Array.from({ length: 12 }, (_, i) => i + 1);
    const s = states(all);
    expect(s.every((x) => x === "done")).toBe(true);
    expect(s).not.toContain("current");
  });

  it("out-of-order done {5}: 5 done, current is nextLesson", () => {
    const p = pathState(new Set([5]));
    expect(p[4]).toEqual({ id: 5, state: "done" });
    expect(p[0]).toEqual({ id: 1, state: "current" });
    expect(p.filter((n) => n.state === "current")).toHaveLength(1);
  });
});
