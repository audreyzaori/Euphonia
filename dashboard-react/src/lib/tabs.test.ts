import { expect, test } from "vitest";
import { nextTabIndex, parseTab } from "./tabs";

test.each(["today", "live", "lessons", "takes", "progress"])("accepts %s", (id) =>
  expect(parseTab(id)).toBe(id));
test("null falls back to today", () => expect(parseTab(null)).toBe("today"));
test("unknown falls back to today", () => expect(parseTab("nonsense")).toBe("today"));

import { canSwitch } from "./tabs";
test("canSwitch: free when unlocked", () => expect(canSwitch(false, "takes", "live")).toBe(true));
test("canSwitch: blocked when locked", () => expect(canSwitch(true, "takes", "live")).toBe(false));
test("canSwitch: same tab ok when locked", () => expect(canSwitch(true, "takes", "takes")).toBe(true));

test.each([["ArrowDown",1],["ArrowRight",1],["ArrowUp",4],["ArrowLeft",4],["Home",0],["End",4]])(
  "nextTabIndex from 0 with %s -> %i", (k, want) => expect(nextTabIndex(0, 5, k)).toBe(want));
test("nextTabIndex wraps forward", () => expect(nextTabIndex(4, 5, "ArrowDown")).toBe(0));
test("nextTabIndex ignores other keys", () => expect(nextTabIndex(0, 5, "a")).toBeNull());
