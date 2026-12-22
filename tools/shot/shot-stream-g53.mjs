import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--enable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", e => console.log("pageerror", e.message));
await page.goto("http://127.0.0.1:8931/tiger.html", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(8000);
await page.locator('[data-preset="stream"]').evaluate(el => el.click());
await page.waitForTimeout(4000);
await page.screenshot({ path: "/Users/panglaohu/glimmer-review/g53/stream.png" });
console.log("saved");
await browser.close();
