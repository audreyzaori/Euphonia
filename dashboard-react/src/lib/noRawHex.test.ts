import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Illustration art (icons, emoji sketches) keeps its own fixed palette; everything else uses theme tokens.
const ART = new Set(["icons.tsx", "emojiMap.tsx"]);
const dir = join(__dirname, "..", "components");
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("component colours come from theme tokens", () => {
  const files = readdirSync(dir).filter((f) => /\.(tsx|css)$/.test(f) && !ART.has(f));
  it.each(files)("%s has no raw hex colour", (f) => {
    const hits = stripComments(readFileSync(join(dir, f), "utf8")).match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    expect(hits).toEqual([]);
  });
});
