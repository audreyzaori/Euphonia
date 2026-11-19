// Live map (simulated), lessons 2 and 4 with the tract diagram open, and lesson 4's drill mid-way.
// Run with the preview server on :4173 and EUPHONIA_CHROMIUM set.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots");
const browser = await chromium.launch({ executablePath: process.env.EUPHONIA_CHROMIUM });
for (const [theme, mode] of [["default", null], ["midnight", "dark"]]) {
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const check = async (tag) => {
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) console.log("OVERFLOW", theme, w, tag);
    };
    await page.goto("http://localhost:4173/");
    if (mode) await page.evaluate((t) => localStorage.setItem("euphonia:theme", JSON.stringify({ mode: "dark", light: "blossom", dark: t })), theme);
    await page.reload();
    await page.getByRole("tab", { name: "Live" }).click();
    await page.locator("summary", { hasText: "Options" }).first().click();
    await page.getByRole("button", { name: "Simulate voice" }).click();
    await page.selectOption("#live-scenario", "target");
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(out, `tract-live-${theme}-${w}.png`), fullPage: true });
    await check("live");
    await page.getByRole("tab", { name: "Lessons" }).click();
    for (const [name, id] of [["Vocal tract length", 2], ["Resonance", 4]]) {
      await page.locator(".lesson-toggle", { hasText: name }).click();
      await page.locator("summary", { hasText: "Why does the sound change?" }).click();
      await page.locator(".tract").scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(out, `tract-lesson${id}-${theme}-${w}.png`) });
      await check(`lesson${id}`);
      if (id === 4) {
        await page.locator("summary", { hasText: "Options" }).first().click();
        await page.getByRole("button", { name: "Simulate voice" }).click();
        await page.selectOption("#live-scenario", "alternate");
        await page.waitForTimeout(10000);
        await page.locator(".drill").scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(out, `tract-drill-${theme}-${w}.png`) });
        await check("drill");
      }
    }
    await page.close();
  }
}
await browser.close();
