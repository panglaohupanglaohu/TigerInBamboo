/**
 * smoke-still.js — 浓烟的静层（「先静后动」拆分，见 STILL-MOTION.md 第③节）。
 * 卡片上限、薄雾 / 顶团 / 瓣尺度三张口径表（冻结）、可平铺值噪声与棋盘调试贴图、烟卡与薄雾卡的单位方片，
 * 以及薄雾的下风侧铺片布局（纯函数，按传入的 random 抽签）。都不依赖时钟。
 * 动层 smoke-motion.js 在共享方片缓冲的包装几何上挂逐实例属性、建 uTime 着色器、推进烟团；依据与口径说明见合成器 smoke.js。
 */
import * as THREE from 'three';

export const N = 240;
export const NH = 8;   // 弥散薄雾层片数（每个火源最多 8 片，横向铺开）

/** 第 69 轮：薄雾厚宽的**实测标定**（第 68 轮只实核、没报数字）。
 *  量法：原片 1015142746372366336 frame-0100（400×400，天空 luma 158.8），在柱身中段 x=210…330 逐列取剖面 ——
 *    强烟 = luma < 天空−45 的行、淡边 = 天空−45 < luma < 天空−8 的行；
 *    强烟厚度均值 36.3 px，淡边（雾）厚度均值 32.9 px → **雾厚/柱厚 = 0.91**。
 *  所以薄雾不是「一层很厚的地面雾」，是**比柱身略薄、但横向铺得开得多**的一条带：
 *    竖向总高 ≈ 0.91 × 柱厚（本仓 fine 口径柱厚 ≈1.14 单位 → 雾带 ≈1.04：卡高 0.55–0.90 + 贴地 0.16–0.54），
 *    横向每片 4.6–8.0 单位（旧值 3.2–6.0 偏窄），alpha 仍 0.045–0.12（原片淡边几乎读不出边）。 */
export const HAZE_STYLE = Object.freeze({
  thicknessRatio: 0.91,     // 实测：雾厚 / 柱厚
  bandThickness: 1.14,      // fine 口径柱身厚度（LOBE_STYLE.fine.spreadMin+spreadSpan/2）
  yMin: 0.16, ySpan: 0.38,  // 贴地高度范围
  syMin: 0.55, sySpan: 0.35,// 单片竖向尺寸
  sxMin: 4.6, sxSpan: 3.4,  // 单片横向尺寸
  side: 3.2,                // 侧向抖动（格宽量级）
});

/** 第 72 轮：顶团（断口上方那一团）自己的尺寸与寿命。
 *  原片 1015142746372366336 frame-0150（400 宽原尺寸 3 倍裁切）：断口上方那一团不只是一个被切下来的柱段——
 *  它比柱身卡大一圈、升得更快、并且**在柱身那批卡都淡完之后仍然挂着**（frame-0170…0190 柱顶已经散开、
 *  上面那团边界还清楚）。第 64 轮只做了「+24% 尺寸」，寿命仍与柱身共用 `st.lifeMin/lifeSpan`，
 *  所以顶团比柱身早死，观感是「顶上那块塌下来」。这里给顶团独立寿命与独立上升速度：
 *    · scale   ：相对同卡尺寸的倍数（沿用第 64 轮实测 +24%，回归判据不动）；
 *    · lifeMul ：寿命倍数（1.45 → 顶团比柱身晚淡约半个周期）；
 *    · riseMul ：上升速度倍数（1.18 → 断口那团升得更快，缝拉得开）。 */
export const CROWN_STYLE = Object.freeze({ scale: 1.24, lifeMul: 1.45, riseMul: 1.18 });

/** 第 63 轮：两条瓣尺度口径。`fine` = 第 55/59 轮的旧观感（细绒、每卡 1–2 个小瓣）；
 *  `big` = 原片实测（每 0.36s 一片、每卡 1 个大瓣、瓣径≈柱宽）。
 *  第 77 轮（1015142746372366336 缺口 ①「瓣径/柱长偏胖 1.72×」）：按原片硬数字重标 `big`——
 *  原片 span 449px / 瓣径 66px = 0.147，本仓量得 0.253（diam 78.4 / span 309.2，同判据离屏 420×420）。
 *  差距拆成两半：卡片太胖（diam↓ ~0.63×）+ 爬升太短（span↑ ~1.2×）。
 *    · baseMin/baseAge 0.36/0.30 → 0.27/0.22、spreadMin/spreadSpan 0.68/0.96 → 0.62/0.78：中位直径 0.72×
 *    · vyMin/vySpan 0.55/0.12 → 0.66/0.14：同寿命下柱长 1.2×（fine 口径的上升速度保持原值不动）
 *  卡变小后根部会透空，所以 `big` 的 interval 同时收紧 0.24 → 0.19（单位高度上的卡数反而更多），
 *  `smoke-solid-base-browser` 的「根部不透空」判据继续成立。 */
export const LOBE_STYLE = Object.freeze({
  fine: Object.freeze({ interval: 0.15, subs: 2, uvMin: 0.30, uvSpan: 0.45, spreadMin: 0.78, spreadSpan: 0.72, baseMin: 0.30, baseAge: 0.26, lifeMin: 4.4, lifeSpan: 1.4, jitter: 0.14, vyMin: 0.55, vySpan: 0.12 }),
  big: Object.freeze({ interval: 0.19, subs: 1, uvMin: 0.14, uvSpan: 0.22, spreadMin: 0.62, spreadSpan: 0.78, baseMin: 0.335, baseAge: 0.26, lifeMin: 4.6, lifeSpan: 1.2, jitter: 0.24, vyMin: 0.72, vySpan: 0.14 }),
});

export function noiseTexture(size = 64, checker = false) {
  // 可平铺的值噪声（两层），带 mipmap
  const d = new Uint8Array(size * size * 4);
  const r = (x, y, s) => { const h = Math.sin((((x % s) + s) % s) * 127.1 + (((y % s) + s) % s) * 311.7) * 43758.5453; return h - Math.floor(h); };
  const vn = (x, y, s) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = r(xi, yi, s), b = r(xi + 1, yi, s), c = r(xi, yi + 1, s), e = r(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = checker ? ((Math.floor(x / 8) + Math.floor(y / 8)) % 2) : 0.65 * vn(x / 8, y / 8, size / 8) + 0.35 * vn(x / 4, y / 4, size / 4);
    const k = (y * size + x) * 4;
    d[k] = d[k + 1] = d[k + 2] = (n * 255) | 0; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** 冻结套件 { card, noise, checker, hazeCard }：烟卡方片（两遍共用）、噪声贴图（烟与薄雾共用）、棋盘调试贴图、薄雾方片。 */
export function buildSmokeKit() {
  return Object.freeze({
    card: new THREE.PlaneGeometry(1, 1),
    noise: noiseTexture(),
    checker: noiseTexture(64, true),
    hazeCard: new THREE.PlaneGeometry(1, 1),
  });
}

/** 薄雾铺片（纯布局）：每个源沿下风侧铺片，总数不超过 NH；random 抽签顺序与原版逐位一致。
 *  返回冻结的 { cards: [{ x, y, z, sx, sy }], seeds, ks }。 */
export function layoutHazeCards(sources, random) {
  const cards = [], seeds = [], ks = [];
  let n = 0;
  for (const s of sources) {
    for (let i = 0; i < NH; i++) {
      const t = i / NH;
      // 沿风向在下风侧铺开：0.6→5.6 单位，纵向贴地 0.3–1.4
      const along = 0.6 + t * 5.0 + (random() - 0.5) * 1.6;
      const side = (random() - 0.5) * HAZE_STYLE.side;
      // 第 69 轮：贴地高度与卡高按 HAZE_STYLE 的实测口径收窄（原片雾带 ≈0.91×柱厚）
      const y = s.y + HAZE_STYLE.yMin + random() * HAZE_STYLE.ySpan;
      const sx = HAZE_STYLE.sxMin + random() * HAZE_STYLE.sxSpan, sy = HAZE_STYLE.syMin + random() * HAZE_STYLE.sySpan;
      cards.push(Object.freeze({ x: s.x + along, y, z: s.z + side, sx, sy }));
      seeds.push(random()); ks.push(random());
      n++;
      if (n >= NH) break;
    }
    if (n >= NH) break;
  }
  return Object.freeze({ cards: Object.freeze(cards), seeds: Object.freeze(seeds), ks: Object.freeze(ks) });
}
