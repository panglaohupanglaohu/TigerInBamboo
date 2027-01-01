// 真实场景截取远山：默认页面 + 低机位平视，三个朝向各截一张，顺带收集页面报错。
// 用法：node tools/shot/ridge_scene.mjs <输出目录>
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const outDir = process.argv[2];
if (!outDir) { console.error("need output dir"); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 420 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200)); });
await page.goto("http://127.0.0.1:8931/tiger.html", { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__dbg?.tiger && window.__dbg?.cub, null, { timeout: 90000 });

const stats = await page.evaluate(() => {
  const g = window.__dbg.env.farRidges;
  const rows = [];
  for (const m of g.children) {
    const p = m.geometry.attributes.position.array;
    let lo = Infinity, hi = -Infinity, flat = 0, maxRun = 0, run = 0;
    const tops = [];
    for (let i = 0; i < p.length; i += 6) tops.push(p[i + 4]);
    for (let i = 0; i < tops.length; i++) { lo = Math.min(lo, tops[i]); hi = Math.max(hi, tops[i]); }
    // 等高平台检测：相邻顶点高差 < 1cm 视为同一段
    for (let i = 1; i < tops.length; i++) { if (Math.abs(tops[i] - tops[i - 1]) < 0.01) { run++; maxRun = Math.max(maxRun, run); } else run = 0; }
    rows.push({ mesh: m.name, lo: +lo.toFixed(2), hi: +hi.toFixed(2), maxFlatRun: maxRun });
  }
  return rows;
});
console.log(JSON.stringify(stats));

// 与用户截图同条件：白天、晴天（开场是雪天傍晚，看不出山的层次）
await page.evaluate(() => {
  const { engine } = window.__dbg;
  engine.command({ type: "jump", hour: 9.5 });
  engine._setWeather("clear");
});
await page.evaluate(() => {
  const { camera, controls, director } = window.__dbg;
  director.update = (dt, tiger) => {
    const th = window.__shotHeading ?? 0;
    camera.position.set(0, 4.5, 0);
    controls.target.set(Math.sin(th) * 60, 7.5, Math.cos(th) * 60);
    camera.lookAt(controls.target);
  };
});
let i = 0;
for (const th of [0.4, 2.5, 4.6]) {
  await page.evaluate((t) => { window.__shotHeading = t; }, th);
  await page.waitForTimeout(i === 1 ? 20000 : 6000); // 第一张多等天气过渡（约 15 秒到位）
  const file = path.join(outDir, `scene-h${i++}.png`);
  await page.screenshot({ path: file });
  console.log("shot", file);
}
console.log("errors:", errors.length, errors.slice(0, 5));
await browser.close();
