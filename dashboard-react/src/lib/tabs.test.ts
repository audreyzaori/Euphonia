import { expect, test } from "vitest";
import { parseTab } from "./tabs";

test.each(["today", "live", "lessons", "takes", "progress"])("accepts %s", (id) =>
  expect(parseTab(id)).toBe(id));
test("null falls back to today", () => expect(parseTab(null)).toBe("today"));
test("unknown falls back to today", () => expect(parseTab("nonsense")).toBe("today"));
