// Calibration wizard, simulated: each step, plus the too-close case (default + midnight, two sizes).
// Run with the preview server on :4173 and EUPHONIA_CHROMIUM set.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "screenshots");
const browser = await chromium.launch({ executablePath: process.env.EUPHONIA_CHROMIUM });
for (const [theme, mode] of [["default", null], ["midnight", "dark"]]) {
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    for (const sc of ["alternate", "target"]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      const shot = async (tag) => {
        await page.screenshot({ path: path.join(out, `wizard-${theme}-${w}-${sc}-${tag}.png`), fullPage: true });
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) console.log("OVERFLOW", theme, w, sc, tag);
      };
      await page.goto("http://localhost:4173/");
      if (mode) await page.evaluate((t) => localStorage.setItem("euphonia:theme", JSON.stringify({ mode: "dark", light: "blossom", dark: t })), theme);
      await page.evaluate(() => { localStorage.removeItem("vc:calibration"); localStorage.removeItem("vc:calibrationDismissed"); });
      await page.reload();
      await page.getByRole("tab", { name: "Live" }).click();
      await page.locator("summary", { hasText: "Options" }).first().click();
      await page.getByRole("button", { name: "Simulate voice" }).click();
      await page.selectOption("#live-scenario", sc);
      await page.waitForTimeout(3500); // alternate: so dark lands on the low half-cycle
      await page.getByRole("button", { name: "Calibrate" }).click();
      await page.waitForTimeout(1500);
      await shot("1-distance");
      await page.getByText("dark ooo").waitFor();
      await page.waitForTimeout(1500);
      await shot("2-dark");
      await page.getByText("bright eee").waitFor();
      await page.waitForTimeout(1500);
      await shot("3-bright");
      await page.getByText("Calibration result").waitFor();
      await shot("4-result");
      await page.close();
    }
  }
}
await browser.close();
