// 远山脊线离线预览：不启 WebGL，按「相机在圆心、各圈半径/山高 → 仰角」近似投影成二维层叠剪影，
// 用于在改 environment.js 之前先挑脊线形状。用法：node tools/shot/ridge_preview.mjs [输出.png]
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || path.resolve(__dirname, "../../artifacts/ridge-20261226/ridge-preview.png");

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;background:#fff;font:13px -apple-system,"PingFang SC",sans-serif}
.row{position:relative;height:300px;overflow:hidden;border-bottom:1px solid #ddd}
.lab{position:absolute;left:10px;top:8px;z-index:5;background:rgba(255,255,255,.85);padding:2px 8px;border-radius:4px}
</style></head><body>
<div class="row"><span class="lab">A 现状（三角齿脊线，峰顶等高）</span><canvas id="a" width="1100" height="300"></canvas></div>
<div class="row"><span class="lab">B 候选：脊化多频 + 素噪声山体 + 山势包络</span><canvas id="b" width="1100" height="300"></canvas></div>
<div class="row"><span class="lab">C 候选：低频大势为主，峰形更圆润（屏风画味）</span><canvas id="c" width="1100" height="300"></canvas></div>
<script>
const _vhash = (ix, iy) => { const h = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453; return h - Math.floor(h); };
const vnoise2 = (x, y) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = _vhash(ix, iy), b = _vhash(ix + 1, iy), c = _vhash(ix, iy + 1), d = _vhash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};
const RINGS = [
  { r: 62, segs: 168, base: 8.0, amp: 5.0, seed: 3.1, tone: 0x74868f, phase: 0.0 },
  { r: 86, segs: 184, base: 14.0, amp: 9.0, seed: 11.7, tone: 0x9aabb1, phase: 2.3 },
  { r: 112, segs: 200, base: 22.0, amp: 14.0, seed: 27.3, tone: 0xc2c9c6, phase: 5.1 },
];
// A：现状 V2
function hA(ring, nx, nz) {
  const n1 = vnoise2(nx * 3.3 + ring.seed * 1.3 + ring.phase, nz * 3.3 - ring.seed * 0.7 + ring.phase * 0.4);
  const n2 = vnoise2(nx * 7.4 - ring.seed * 0.9 + ring.phase * 1.7, nz * 7.4 + ring.seed * 1.1 - ring.phase * 0.6);
  const n3 = vnoise2(nx * 15.7 + ring.seed * 2.1 - ring.phase * 0.8, nz * 15.7 - ring.seed * 0.5 + ring.phase);
  const prof = n1 * 0.44 + n2 * 0.34 + n3 * 0.22;
  const ridge = 1 - Math.abs(prof * 2 - 1);
  return ring.base * (0.48 + 0.52 * ridge) + ring.amp * (prof - 0.5) * 1.25;
}
// B：候选
function hB(ring, nx, nz) {
  const s = ring.seed, p = ring.phase;
  const rid = (x, y) => 1 - Math.abs(vnoise2(x, y) * 2 - 1);          // 0 谷 … 1 脊
  const r1 = rid(nx * 2.6 + s * 1.3 + p, nz * 2.6 - s * 0.7 + p * 0.4);
  const r2 = rid(nx * 5.9 - s * 0.9 + p * 1.7, nz * 5.9 + s * 1.1 - p * 0.6);
  const r3 = rid(nx * 13.1 + s * 2.1 - p * 0.8, nz * 13.1 - s * 0.5 + p);
  const body = vnoise2(nx * 3.4 + s * 0.5 - p, nz * 3.4 + s * 0.9 + p * 0.5); // 素噪声给山体「肉」
  const raw = r1 * 0.40 + r2 * 0.26 + r3 * 0.12 + body * 0.22;
  const e = Math.pow(raw, 1.7);                                         // 拉开峰谷：谷底圆钝、峰顶收尖
  const env = vnoise2(nx * 1.5 + s * 0.6 - p, nz * 1.5 + s * 0.4 + p * 0.3);
  const u = e * (0.50 + 0.75 * env) + env * 0.05;                        // 山势包络：主峰 / 丘陵各有其位
  return ring.base * 0.26 + ring.amp * 1.45 * u;
}
// C：更圆润的「屏风画」远山——低频大势为主，脊化只做点睛，细脊极轻
function hC(ring, nx, nz) {
  const s = ring.seed, p = ring.phase;
  const rid = (x, y) => 1 - Math.abs(vnoise2(x, y) * 2 - 1);
  const r1 = rid(nx * 2.1 + s * 1.3 + p, nz * 2.1 - s * 0.7 + p * 0.4);
  const r2 = rid(nx * 4.6 - s * 0.9 + p * 1.7, nz * 4.6 + s * 1.1 - p * 0.6);
  const body = vnoise2(nx * 2.8 + s * 0.5 - p, nz * 2.8 + s * 0.9 + p * 0.5);
  const fine = vnoise2(nx * 11.0 + s * 2.1 - p * 0.8, nz * 11.0 - s * 0.5 + p);
  const raw = r1 * 0.30 + r2 * 0.20 + body * 0.42 + fine * 0.08;
  const e = Math.pow(raw, 1.55);
  const env = vnoise2(nx * 1.3 + s * 0.6 - p, nz * 1.3 + s * 0.4 + p * 0.3);
  const u = e * (0.45 + 0.80 * env) + env * 0.05;
  return ring.base * 0.26 + ring.amp * 1.45 * u;
}
function draw(id, fn, heading) {
  const c = document.getElementById(id), g = c.getContext("2d"), W = c.width, H = c.height;
  const paper = "#efe2bf";
  g.fillStyle = paper; g.fillRect(0, 0, W, H);
  const camY = 2.0, half = 50 * Math.PI / 180;
  const yOf = (elev) => H * 0.86 - elev / 0.24 * H;                    // 仰角 → 屏高（小角近似）
  const far = [...RINGS].reverse();
  for (const ring of far) {
    const col = "#" + ring.tone.toString(16).padStart(6, "0");
    const rgb = [(ring.tone >> 16) & 255, (ring.tone >> 8) & 255, ring.tone & 255];
    const pap = [239, 226, 191];
    const mix = (k) => "rgb(" + rgb.map((v, i) => Math.round(v + (pap[i] - v) * k)).join(",") + ")";
    g.beginPath();
    const base = yOf(-0.3);
    g.moveTo(0, base);
    for (let x = 0; x <= W; x += 2) {
      const th = heading - half + (x / W) * 2 * half;
      const h = fn(ring, Math.cos(th), Math.sin(th));
      g.lineTo(x, yOf(Math.atan((h - camY) / ring.r)));
    }
    g.lineTo(W, base); g.closePath();
    g.fillStyle = col; g.fill();
    // 雾脚：与场景一致，底部趋近纸色
    g.save(); g.clip();
    const grad = g.createLinearGradient(0, yOf(0.16), 0, yOf(-0.02));
    grad.addColorStop(0, "rgba(239,226,191,0)"); grad.addColorStop(1, "rgba(239,226,191,0.95)");
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.restore();
  }
  // 地台
  g.fillStyle = "#d8d2c0"; g.fillRect(0, yOf(-0.035), W, H);
}
for (const [id, fn] of [["a", hA], ["b", hB], ["c", hC]]) {
  const c = document.getElementById(id), g = c.getContext("2d");
  // 三段不同朝向并排，检查整圈是否都有起伏、无平台
  const seg = c.width / 3;
  const src = document.createElement("canvas"); src.width = seg; src.height = c.height;
  for (let k = 0; k < 3; k++) {
    src.getContext("2d").clearRect(0, 0, seg, c.height);
    const g0 = src.getContext("2d");
    g0.canvas = src;
    // 复用 draw：临时换 id 不方便，这里直接把 fn 结果画到 src
    (function (g) {
      const W = seg, H = c.height, camY = 2.0, half = 50 * Math.PI / 180, heading = k * 2.1 + 0.4;
      const yOf = (elev) => H * 0.86 - elev / 0.24 * H;
      g.fillStyle = "#efe2bf"; g.fillRect(0, 0, W, H);
      for (const ring of [...RINGS].reverse()) {
        const rgb = [(ring.tone >> 16) & 255, (ring.tone >> 8) & 255, ring.tone & 255];
        g.beginPath(); g.moveTo(0, yOf(-0.3));
        for (let x = 0; x <= W; x += 2) {
          const th = heading - half + (x / W) * 2 * half;
          const h = fn(ring, Math.cos(th), Math.sin(th));
          g.lineTo(x, yOf(Math.atan((h - camY) / ring.r)));
        }
        g.lineTo(W, yOf(-0.3)); g.closePath();
        g.fillStyle = "rgb(" + rgb.join(",") + ")"; g.fill();
        g.save(); g.clip();
        const grad = g.createLinearGradient(0, yOf(0.16), 0, yOf(-0.02));
        grad.addColorStop(0, "rgba(239,226,191,0)"); grad.addColorStop(1, "rgba(239,226,191,0.95)");
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        g.restore();
      }
      g.fillStyle = "#d8d2c0"; g.fillRect(0, yOf(-0.035), W, H);
    })(g0);
    c.getContext("2d").drawImage(src, k * seg, 0);
    c.getContext("2d").fillStyle = "rgba(0,0,0,.12)"; c.getContext("2d").fillRect(k * seg - 1, 0, 2, c.height);
  }
}
</script></body></html>`;

const file = path.resolve(__dirname, "_ridge_preview.html");
fs.writeFileSync(file, html);
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto("file://" + file);
await page.screenshot({ path: out });
await browser.close();
fs.rmSync(file);
console.log(out);
