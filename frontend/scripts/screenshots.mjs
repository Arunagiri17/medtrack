// Refreshes the image people see when the link is shared.
// Needs the site running: npm run build && npm run serve
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
const page = await context.newPage();
await page.goto(process.env.SITE ?? "http://localhost:3100");
await page.getByText("ready to use.").first().waitFor();
await page.evaluate(() => document.fonts.ready);
await sharp(await page.screenshot()).resize({ width: 1200 }).png({ palette: true }).toFile(join(import.meta.dirname, "..", "public", "preview.png"));
await browser.close();
