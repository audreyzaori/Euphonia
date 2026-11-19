// Screenshots the five tabs at a desktop and a phone width, and prints whether
// each tab makes the page scroll sideways. Generated for human review: the only
// check is the horizontal-overflow boolean printed per tab.
//
// Serves the build over http rather than file:// for the same reason as
// screenshot_themes.mjs (opaque origin breaks localStorage and fetches).
//
// Run: cd dashboard-react && npm run build && npx vite preview --port 4173 &
//      node ../scripts/screenshot_tabs.mjs
//
// Environment gotchas, same as screenshot_themes.mjs:
//  1. Playwright's browser binaries may be missing. Set EUPHONIA_CHROMIUM to a
//     Chromium or chrome-headless-shell executable to use that instead.
//  2. The bare "playwright" import resolves from this file's directory, so
//     bridge it with a git-ignored junction:
//     `New-Item -ItemType Junction -Path scripts/node_modules -Target dashboard-react/node_modules`
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const BASE_URL = process.env.EUPHONIA_URL || "http://localhost:4173/";
const root = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(root, "..", "screenshots");

const VIEWPORTS = [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
];
const TABS = ["Today", "Live", "Lessons", "Takes", "Progress"];

const browser = await chromium.launch({
  executablePath: process.env.EUPHONIA_CHROMIUM || undefined,
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
fs.mkdirSync(outDir, { recursive: true });

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: vp });
  await context.grantPermissions(["microphone"], { origin: new URL(BASE_URL).origin });
  const page = await context.newPage();
  page.on("pageerror", (err) => console.log(`pageerror at ${vp.width}px: ${err.message}`));

  await page.goto(BASE_URL);
  await page.waitForTimeout(700);

  for (const name of TABS) {
    await page.getByRole("tab", { name }).click();
    if (name === "Live") {
      await page.getByRole("button", { name: "Start listening" }).click();
      await page.waitForTimeout(1500);
    }
    if (name === "Live") {
      // the second view: pitch over the last ten seconds
      await page.getByRole("button", { name: "Over time" }).click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: path.join(outDir, `${vp.width}-live-overtime.png`), fullPage: true });
      await page.getByRole("button", { name: "Map" }).click();
    }
    if (name === "Lessons") {
      await page.getByRole("button", { name: /^Pitch/ }).click();
    }
    await page.waitForTimeout(500);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    const file = `${vp.width}-${name.toLowerCase()}.png`;
    await page.screenshot({ path: path.join(outDir, file), fullPage: true });
    console.log(`${vp.width}px ${name}: scrollWidth > innerWidth = ${overflow} -> ${file}`);
  }
  await context.close();
}

await browser.close();
console.log(`\n${VIEWPORTS.length * TABS.length} screenshots in ${outDir}`);
