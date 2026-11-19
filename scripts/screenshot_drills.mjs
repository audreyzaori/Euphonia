// Pitch bands on the Live map and the lesson 4 guided drill, simulated (default + dark theme, two sizes).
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
    for (const sc of ["target", "alternate"]) {
      await page.selectOption("#live-scenario", sc);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: path.join(out, `bands-${theme}-${w}-${sc}.png`), fullPage: true });
      await check(sc);
    }
    await page.getByRole("tab", { name: "Lessons" }).click();
    await page.locator(".lesson-toggle", { hasText: "Resonance" }).click();
    await page.locator("summary", { hasText: "Options" }).first().click();
    await page.getByRole("button", { name: "Simulate voice" }).click();
    await page.selectOption("#live-scenario", "alternate");
    await page.waitForTimeout(10000);
    await page.locator(".drill").scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(out, `drill-${theme}-${w}-mid.png`) });
    await check("drill-mid");
    await page.getByText("Nicely done").waitFor({ timeout: 40000 });
    await page.screenshot({ path: path.join(out, `drill-${theme}-${w}-done.png`) });
    await check("drill-done");
    await page.close();
  }
}
await browser.close();
