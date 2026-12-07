// butterfly-orbit-still.js —「先静后动」静层：蝴蝶轨道（原版 REACode src/butterflyorbit.js）里与时间无关的部分。
//   世界空间 value noise（确定性、可在任意点采样的场）、量测常量 BFLY、每只蝴蝶出生时就定下的个体参数
//   （起始相位 / 轨道半径 / 角速度与旋向 / 换点间隔 / 翅相位 / 体型）、Swarm 的初始散布。
//   交给动层（butterfly-orbit-motion.js）的数据全部冻结；本文件不读时间。
// 拆分说明见 STILL-MOTION.md 第③节；逐位对照见 tests/still-motion-split-life.mjs。

// ---------- 世界空间 value noise（确定性、可采样任意点）----------
function hash2(x, y) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);

export function valueNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a * (1 - xf) * (1 - yf) + b * xf * (1 - yf) + c * (1 - xf) * yf + d * xf * yf;
}

export const BFLY = Object.freeze({
  size: 2.0,          // px @512 画幅（等效直径 1.95 取整）；翅膀几何按 1.15×size 画
  radius: Object.freeze([14, 42]),   // 轨道半径 px @512
  angSpeed: Object.freeze([0.55, 1.35]), // rad/s，松轨道不快
  switchEvery: Object.freeze([1.5, 4.0]),
  switchProb: 0.55,   // 到期后真正换点的概率（不换就继续绕，读起来更"懒"）
  bobAmp: 3.5,        // 垂直起伏 px
  bobHz: 0.7,
  noiseAmp: 12,       // 世界噪声给的位置偏移 px
  noiseScale: 0.004,  // 噪声频率（1/px）：上一版 0.012 太陡，方向场逐像素翻转 → 一致度 0.037
  flockCoherence: 0.75, // 换点方向里"跟噪声走"的权重
});

/**
 * 一只蝴蝶出生时定下的个体参数（rand 的消耗顺序与原版构造函数逐个相同：相位 → 半径 → 角速度 → 换点间隔 → 翅相位 → 体型）。
 * 返回冻结对象：{ o, x, y, ang, rad, w, tSwitch, flap, baseSize }。
 */
export function butterflyTraits(x, y, rand = Math.random, opt = {}) {
  const o = Object.freeze({ ...BFLY, ...opt });
  const lerpR = ([a, b]) => a + rand() * (b - a);
  const ang = rand() * Math.PI * 2;
  const rad = lerpR(o.radius);
  // 旋向也交给世界噪声：同一片区域顺时针/逆时针一致 → 这就是"without boiding"的秩序来源。
  // 若用 rand() 取符号，相邻蝶反向绕圈，画面读不出群体（一致度只有 0.13）。
  const turn = valueNoise(x * o.noiseScale + 11.3, y * o.noiseScale + 4.7) > 0.5 ? 1 : -1;
  const w = lerpR(o.angSpeed) * turn;
  const tSwitch = lerpR(o.switchEvery);
  const flap = rand() * Math.PI * 2;
  const baseSize = o.size * (0.75 + rand() * 0.5);
  return Object.freeze({ o, x, y, ang, rad, w, tSwitch, flap, baseSize });
}

/** Swarm 的初始散布：每只先取 (x, y) 再取个体参数，rand 顺序与原版 Swarm 构造函数相同。返回冻结数组。 */
export function swarmLayout(n, bounds, rand = Math.random, opt = {}) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const x = bounds.x0 + rand() * (bounds.x1 - bounds.x0);
    const y = bounds.y0 + rand() * (bounds.y1 - bounds.y0);
    list.push(butterflyTraits(x, y, rand, opt));
  }
  return Object.freeze(list);
}
