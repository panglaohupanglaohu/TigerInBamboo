// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/clifftexshade.js → R src/terrain/cliff-tex-shade.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
// clifftexshade.js — 低多边形悬崖靠"100% 纹理 + 小影子"读出体积
//
// 素材 1708815475801505819（2023-10-02，"a cool cliff I came across"）。
// 同系列 1707490932017279035 给了唯一实现说明：
//   "They are of course 100% texture, painted onto a fairly low, poly mesh.
//    I keep thinking I'm gonna need to give em some volume with billboard sprites,
//    but now I'm not so sure anymore. Especially with the lil' shadows,
//    they look quite volumetric as they are."
// → 为什么不做几何细分/广告牌：体积感来自两件"贴图级"的事
//   ①崖面被画上竖向拉长的岩层条纹 + 明暗三档量化（painted，不是 displacement）；
//   ②底部一枚软椭圆投影，把崖体"按"在地面上。
//   本模块只做这两件事，几何保持极低面数（一圈侧面 + 一个顶盖）。
//
// 参数量取自 f010.png（640×640，背景 rgb(97,133,134) 占 63.4%）：
//   岩面 rgb(188,190,168) 8.3% / 岩面高光 rgb(233,226,193) 4.1%
//   草顶亮 rgb(227,201,120) 11.8% / 草顶暗 rgb(174,161,104) 8.5%
//   投影 rgb(57,82,75) 2.5% —— 相对背景 L 121→71，压暗 41%
//   条纹：竖向，间距约 9–14px，长 30–80px（被面边界剪断）

export const CLIFF = {
  rock: [188, 190, 168],
  rockHi: [233, 226, 193],
  rockLo: [150, 152, 130],
  grassHi: [227, 201, 120],
  grassLo: [174, 161, 104],
  shadow: [57, 82, 75],
  bg: [97, 133, 134],
  shadowDarken: 0.41,
  stripeGap: [9, 14],
  stripeLen: [30, 80],
  texAlpha: 0.30,
  shadowRx: 0.62,  // 相对崖底宽
  shadowRy: 0.20,
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mul = (c, k) => c.map((v) => clamp(Math.round(v * k), 0, 255));
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

// 确定性 rand（不引入随机源，保证同一 seed 每次截图一致）
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/**
 * 造一座低多边形崖：顶面是不规则多边形，侧壁是一圈梯形。
 * 面数刻意压到 ~12（顶盖 1 + 侧壁 n），因为体积感由纹理负责。
 */
export function makeCliff(seed = 7, w = 200, h = 190) {
  const r = rng(seed);
  const n = 9;
  const top = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const rad = 0.44 + r() * 0.14;   // 素材是宽矮的岩块（不是柱子）：顶面宽 0.44–0.58，高只下沉 0.55h
    top.push([Math.cos(a) * w * rad, Math.sin(a) * h * rad * 0.50]);  // 0.62 时顶面草盖过宽，压得侧壁只剩一条
  }
  // 崖底：只收 6%（不是 26%）。上一版收 0.74 且 y 只沉 0.42h → 上宽下窄成了"花盆/碗"，
  // 素材里的崖是接近柱状的岩块，顶面草盖住整个轮廓，侧壁几乎垂直、底部略收。
  const base = top.map(([x, y], i) => [x * 0.94 + (r() - 0.5) * 6, y + h * 0.78 + (r() - 0.5) * 6]);
  return { top, base, w, h, seed, stripes: makeStripes(seed, h) };
}

function makeStripes(seed, h) {
  const r = rng(seed * 31 + 5);
  const out = [];
  for (let i = 0; i < 26; i++) {
    const gap = CLIFF.stripeGap[0] + r() * (CLIFF.stripeGap[1] - CLIFF.stripeGap[0]);
    const len = CLIFF.stripeLen[0] + r() * (CLIFF.stripeLen[1] - CLIFF.stripeLen[0]);
    out.push({ x: r(), y: r(), len: len / h, w: 1 + r() * 1.6, dark: 0.86 + r() * 0.1, gap });
  }
  return out;
}

/**
 * 软投影：三层同心椭圆（比 shadowBlur 稳，且 A/B 时差异可控）。
 * 层 alpha 要够大：素材里影子 L 71 vs 背景 L 121，是实打实压暗 41%，
 * 之前用 0.22/0.17/0.13 叠出来只有 0.52×0.41 的效果，截图上几乎看不见（影 0.2% vs 目标 2.5%）。
 */
function drawShadow(ctx, cx, cy, rx, ry) {
  const layers = [[1.12, 0.20], [0.90, 0.30], [0.62, 0.34]];
  for (const [k, a] of layers) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${CLIFF.shadow.join(',')},${a})`;
    ctx.fill();
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof makeCliff>} c
 * @param {{tex?:number, shadow?:number, scale?:number, cx?:number, cy?:number}} o
 */
export function drawCliff(ctx, c, o = {}) {
  const s = o.scale ?? 1;
  const cx = o.cx ?? 0, cy = o.cy ?? 0;
  const tex = o.tex ?? 1, shadow = o.shadow ?? 1;

  // 底宽（用于阴影椭圆的尺寸比）
  let minX = 1e9, maxX = -1e9, maxY = -1e9;
  c.base.forEach(([x, y]) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); });
  const bw = (maxX - minX) * s;

  if (shadow > 0) {
    ctx.save();
    ctx.globalAlpha = shadow;
    // 影子要落在崖脚**外侧**：素材里影子是一枚比崖底宽的椭圆，被崖体压住一半。
    // 上一版画在 maxY 正下 6px、宽只有 0.62 底宽的一半 → 被崖体盖住，影占比 0.2%。
    // 影子要压在崖脚外侧且足够大：崖体只遮住上半，所以中心再往下放 0.16 底宽
    drawShadow(ctx, cx, cy + maxY * s + bw * 0.16, bw * 0.62, bw * 0.21);
    ctx.restore();
  }

  // ---- 侧壁：逐面按法线给明暗（低多边形 flat shading，就是"低面数"的证据）----
  const n = c.top.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p = [c.top[i], c.top[j], c.base[j], c.base[i]];
    // 朝向：面法线 x 分量的正负 → 左暗右亮（光源默认左上来，与素材一致）
    const nx = (c.top[j][0] - c.top[i][0]);
    const lit = 0.86 + 0.22 * clamp(nx / (c.w * 0.4), -1, 1);
    ctx.beginPath();
    p.forEach(([x, y], k) => (k ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s)));
    ctx.closePath();
    ctx.fillStyle = rgb(mul(CLIFF.rock, lit));
    ctx.fill();
    // 壁下沿 1.5px 暗线：把"崖脚"钉住，不然侧壁会飘
    ctx.beginPath();
    ctx.moveTo(cx + c.base[i][0] * s, cy + c.base[i][1] * s);
    ctx.lineTo(cx + c.base[j][0] * s, cy + c.base[j][1] * s);
    ctx.strokeStyle = rgb(mul(CLIFF.rockLo, 0.8));
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();
  }

  // ---- 顶盖：草，亮/暗两档做一个斜向渐变（对应草亮/草暗 11.8%/8.5%）----
  ctx.save();
  ctx.beginPath();
  c.top.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s)));
  ctx.closePath();
  const g = ctx.createLinearGradient(cx - c.w * 0.4 * s, cy - c.h * 0.4 * s, cx + c.w * 0.4 * s, cy + c.h * 0.3 * s);
  g.addColorStop(0, rgb(CLIFF.grassHi));
  g.addColorStop(1, rgb(CLIFF.grassLo));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  // ---- 纹理：全部 clip 在崖体里，用 multiply 压暗，不改几何 ----
  // 必须先 clip：上一版没剪，竖向条纹直接拉到崖体外（截图左下角一片飞线）。
  if (tex > 0) {
    ctx.save();
    ctx.beginPath();
    c.top.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s)));
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(cx + c.base[i][0] * s, cy + c.base[i][1] * s);
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = CLIFF.texAlpha * tex;
    ctx.globalCompositeOperation = 'multiply';
    // 侧面竖向条纹（岩层）
    let minY = 1e9;
    c.top.forEach(([, y]) => { minY = Math.min(minY, y); });
    for (const st of c.stripes) {
      const x = cx + (minX + st.x * (maxX - minX)) * s;
      const y0 = cy + (minY + st.y * (maxY - minY)) * s;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 + st.len * c.h * s);
      ctx.strokeStyle = rgb(mul(CLIFF.rockLo, st.dark));
      ctx.lineWidth = st.w * s;
      ctx.stroke();
    }
    // 顶盖上的两撮亮斑（painted 高光，对应 rockHi 那 4.1%）
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.30 * tex;
    ctx.beginPath();
    ctx.ellipse(cx - c.w * 0.18 * s, cy - c.h * 0.14 * s, c.w * 0.16 * s, c.h * 0.06 * s, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = rgb(CLIFF.rockHi);
    ctx.fill();
    ctx.restore();
  }

  // ---- 轮廓墨线（素材里崖顶与背景的交界是一条近白/近黑的硬边）----
  ctx.save();
  ctx.beginPath();
  c.top.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s)));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(60,64,52,0.55)';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();
  ctx.restore();
}

/** 统计：草/岩/影 占比（和素材同一判据） */
export function cliffStats(data) {
  let grass = 0, rock = 0, shadow = 0, n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 150 && g > 140 && b < 150 && r - b > 45) grass++;
    else if (r > 140 && Math.abs(r - g) < 25 && b > 130) rock++;
    else if (r < 85 && g > 60 && g < 110) shadow++;
  }
  return { grass: grass / n * 100, rock: rock / n * 100, shadow: shadow / n * 100 };
}
