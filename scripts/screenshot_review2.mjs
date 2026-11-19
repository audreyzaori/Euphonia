// Review-2 visual check: Live with simulation (Start disabled, mic never requested), lesson 4 drill mid-way,
// and the Takes star diagram, at two sizes x two pixel ratios x two themes.
// Run with the preview server on :4173 and EUPHONIA_CHROMIUM set.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { makeTakes } from "./seed_sample_data.mjs";
import { seedBrowserData } from "./lib/seed_browser.mjs";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots");
const browser = await chromium.launch({
  executablePath: process.env.EUPHONIA_CHROMIUM,
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
for (const [theme, mode] of [["default", null], ["midnight", "dark"]]) {
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    for (const dsf of [1, 2]) {
      const tag = `${theme}-${w}-x${dsf}`;
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf });
      await ctx.grantPermissions(["microphone"]);
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.log("pageerror", tag, e.message));
      await page.goto("http://localhost:4173/");
      if (mode) await page.evaluate((t) => localStorage.setItem("euphonia:theme", JSON.stringify({ mode: "dark", light: "blossom", dark: t })), theme);
      await seedBrowserData(page, makeTakes());
      await page.reload();
      await page.evaluate(() => {
        window.__gum = 0;
        const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = (...a) => (window.__gum++, orig(...a));
      });
      await page.getByRole("tab", { name: "Live" }).click();
      await page.locator("summary", { hasText: "Options" }).first().click();
      await page.getByRole("button", { name: "Simulate voice" }).click();
      const start = page.getByRole("button", { name: "Start listening" });
      console.log(tag, "start disabled:", await start.isDisabled(), "hint:", await page.locator("#live-sim-hint").textContent());
      await start.click({ force: true, timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(2000);
      console.log(tag, "getUserMedia calls with sim on:", await page.evaluate(() => window.__gum));
      await page.screenshot({ path: path.join(out, `r2-live-${tag}.png`), fullPage: true });
      await page.getByRole("tab", { name: "Lessons" }).click();
      await page.locator(".lesson-toggle", { hasText: "Resonance" }).click();
      await page.locator("summary", { hasText: "Options" }).first().click();
      await page.getByRole("button", { name: "Simulate voice" }).click();
      await page.selectOption("#live-scenario", "alternate");
      await page.waitForTimeout(8000);
      await page.locator(".drill").scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(out, `r2-drill-${tag}.png`) });
      await page.getByRole("tab", { name: "Takes" }).click();
      await page.waitForTimeout(500);
      const star = page.locator(".star").first();
      if (!(await star.count())) {
        await page.locator(".rec, [class*=card]").first().click().catch(() => {});
        await page.waitForTimeout(500);
      }
      console.log(tag, "star present:", await page.locator(".star").count());
      if (await page.locator(".star").count()) {
        await page.locator(".star").first().scrollIntoViewIfNeeded();
        await page.locator(".star").first().screenshot({ path: path.join(out, `r2-star-${tag}.png`) });
      } else await page.screenshot({ path: path.join(out, `r2-takes-${tag}.png`) });
      await ctx.close();
    }
  }
}
await browser.close();
