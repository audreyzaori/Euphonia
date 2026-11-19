// Live map simulator screenshots (target/hollow/alternate, two sizes, light + dark theme).
// Run with the preview server on :4173 and EUPHONIA_CHROMIUM set.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots");
const browser = await chromium.launch({ executablePath: process.env.EUPHONIA_CHROMIUM });
for (const [theme, mode] of [["default", null], ["midnight", "dark"]]) {
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto("http://localhost:4173/");
    if (mode) await page.evaluate((t) => localStorage.setItem("euphonia:theme", JSON.stringify({ mode: "dark", light: "blossom", dark: t })), theme);
    await page.reload();
    await page.getByRole("tab", { name: "Live" }).click();
    await page.locator("summary", { hasText: "Options" }).first().click();
    await page.getByRole("button", { name: "Simulate voice" }).click();
    for (const sc of ["target", "hollow", "alternate"]) {
      await page.selectOption("#live-scenario", sc);
      await page.waitForTimeout(sc === "alternate" ? 3500 : 2500);
      await page.screenshot({ path: path.join(out, `map-${theme}-${w}-${sc}.png`), fullPage: true });
      const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (over) console.log("OVERFLOW", theme, w, sc);
    }
    await page.close();
  }
}
await browser.close();
