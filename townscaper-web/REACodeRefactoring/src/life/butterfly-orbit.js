// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/butterflyorbit.js → R src/life/butterfly-orbit.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
// butterflyorbit.js — 蝴蝶：绕着"可能的落点"松轨道，再随机换点
//
// 素材 1270725616430530566（2020-06-10，第一条带蝴蝶的帖子）。
// 作者对算法的原话在紧接着的一条 1273520600221433857（2020-06-18）：
//   "Butterflies fly quite different from birds. Mine loosely orbit a potential landing spot,
//    and drift by randomly switching that spot. Additional world space noise adds variability
//    but also coherence (without boiding)."
// → 四件事，按顺序就是本模块的结构：
//   ① loosely orbit：不是圆周，半径带 ±25% 的正弦呼吸（"loosely"）；
//   ② potential landing spot：每只记住一个落点，绕它转，不是跟随目标；
//   ③ randomly switching：每隔 1.5–4s 有概率换点，换点即"漂移"（drift）的来源；
//   ④ world space noise，且 without boiding：不读邻居状态。噪声是**世界坐标**的函数，
//      所以邻近区域采到相近值 → 一群蝴蝶看起来同向，但彼此没有交互项。
//      这就是"variability but also coherence"的实现方式，也是本模块刻意不写邻域查询的原因。
//
// 尺寸/数量取自 1270725616430530566/f020.png（512×512）：
//   白色连通块 112 个（≥2px），中位面积 3px → 等效直径 1.95px ≈ 0.38% 画幅；p90 6.17px（近处）
//   → 所以单只画 2px 就够，近大远小靠 scale，不要画大。

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

export const BFLY = {
  size: 2.0,          // px @512 画幅（等效直径 1.95 取整）；翅膀几何按 1.15×size 画
  radius: [14, 42],   // 轨道半径 px @512
  angSpeed: [0.55, 1.35], // rad/s，松轨道不快
  switchEvery: [1.5, 4.0],
  switchProb: 0.55,   // 到期后真正换点的概率（不换就继续绕，读起来更"懒"）
  bobAmp: 3.5,        // 垂直起伏 px
  bobHz: 0.7,
  noiseAmp: 12,       // 世界噪声给的位置偏移 px
  noiseScale: 0.004,  // 噪声频率（1/px）：上一版 0.012 太陡，方向场逐像素翻转 → 一致度 0.037
  flockCoherence: 0.75, // 换点方向里"跟噪声走"的权重
};

export class Butterfly {
  constructor(x, y, rand = Math.random, opt = {}) {
    this.o = { ...BFLY, ...opt };
    this.rand = rand;
    this.spot = [x, y];                       // potential landing spot
    this.ang = rand() * Math.PI * 2;
    this.rad = this.lerpR(this.o.radius);
    // 旋向也交给世界噪声：同一片区域顺时针/逆时针一致 → 这就是"without boiding"的秩序来源。
    // 若用 rand() 取符号，相邻蝶反向绕圈，画面读不出群体（一致度只有 0.13）。
    const turn = valueNoise(x * this.o.noiseScale + 11.3, y * this.o.noiseScale + 4.7) > 0.5 ? 1 : -1;
    this.w = this.lerpR(this.o.angSpeed) * turn;
    this.tSwitch = this.lerpR(this.o.switchEvery);
    this.flap = rand() * Math.PI * 2;
    this.dir = 0;
    this.pos = [x, y];
    this.prevSpot = [x, y];
    this.baseSize = this.o.size * (0.75 + rand() * 0.5);
  }
  lerpR([a, b]) { return a + this.rand() * (b - a); }

  /** 换落点：方向 = 0.75×世界噪声梯度 + 0.25×随机 —— 这就是 coherence 的来处 */
  newSpot(bounds, t) {
    const o = this.o;
    const [x, y] = this.spot;
    // 噪声**梯度**（中心差分）才是方向场：两点差会把平坦区放大成随机方向
    const e = 24 * o.noiseScale;
    const ns = o.noiseScale, tt = t * 0.02;
    const gx = valueNoise((x + 24) * ns, y * ns + tt) - valueNoise((x - 24) * ns, y * ns + tt);
    const gy = valueNoise(x * ns + 31.7, (y + 24) * ns + tt) - valueNoise(x * ns + 31.7, (y - 24) * ns + tt);
    const angN = Math.atan2(gy, gx) + (gx === 0 && gy === 0 ? this.rand() * 6.28 : 0);
    const ang = angN * o.flockCoherence + this.rand() * Math.PI * 2 * (1 - o.flockCoherence);
    const d = 20 + this.rand() * 48;
    this.spot = [
      clamp(x + Math.cos(ang) * d, bounds.x0, bounds.x1),
      clamp(y + Math.sin(ang) * d, bounds.y0, bounds.y1),
    ];
    this.tSwitch = this.lerpR(o.switchEvery);
  }

  update(dt, t, bounds) {
    const o = this.o;
    this.ang += this.w * dt;
    this.tSwitch -= dt;
    if (this.tSwitch <= 0) {
      if (this.rand() < o.switchProb) this.newSpot(bounds, t);
      else this.tSwitch = this.lerpR(o.switchEvery) * 0.6;
    }
    // ① loosely orbit：半径呼吸
    const breathe = 1 + 0.25 * Math.sin(t * 1.7 + this.ang * 0.5);
    const r = this.rad * breathe;
    // ④ 世界噪声只改**落点**（drift），不直接改位置。
    //    上一版把噪声位移直接加到 pos 上：噪声振幅 12px 与轨道半径 10–34px 同量级，
    //    位置差被噪声导数主导 → 方向逐帧翻转，群体一致度只有 0.04（等于没有 coherence）。
    //    改成"落点缓慢漂移"后，个体朝向由轨道切线决定，噪声只提供共同的漂移方向。
    const ns = o.noiseScale;
    const gx = valueNoise((this.spot[0] + 20) * ns, this.spot[1] * ns) - valueNoise((this.spot[0] - 20) * ns, this.spot[1] * ns);
    const gy = valueNoise(this.spot[0] * ns + 31.7, (this.spot[1] + 20) * ns) - valueNoise(this.spot[0] * ns + 31.7, (this.spot[1] - 20) * ns);
    this.spot[0] = clamp(this.spot[0] + gx * o.noiseAmp * dt * 1.6, bounds.x0, bounds.x1);
    this.spot[1] = clamp(this.spot[1] + gy * o.noiseAmp * dt * 1.6, bounds.y0, bounds.y1);
    const px = this.spot[0] + Math.cos(this.ang) * r + gx * 4;
    const py = this.spot[1] + Math.sin(this.ang) * r * 0.78 + Math.sin(t * Math.PI * 2 * o.bobHz + this.flap) * o.bobAmp + gy * 4;
    // 朝向做环形低通：蝶不会瞬间掉头（这也是"松散"的一部分）
    let d = Math.atan2(py - this.pos[1], px - this.pos[0]);
    let dd = ((d - this.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.dir += dd * Math.min(1, dt * 6);
    this.pos = [px, py];
    this.flap += dt * 18; // 翅频 ~9Hz 全开合（素材 30fps 下只体现为白点抖动）
  }

  draw(ctx, scale = 1) {
    const s = this.baseSize * scale;
    const open = 0.5 + 0.5 * Math.sin(this.flap); // 0..1 翅膀张开度
    const px = this.pos[0] * scale, py = this.pos[1] * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.dir);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    // 两片翅膀：张开度只影响横向尺寸（俯视看是两条亮线合并/分开）
    const hw = 0.35 + 0.65 * open;
    // 素材里蝶是 1.95px 的等效直径：画成"两枚错开的小圆 + 一条身体线"就够。
    // 上一版用两个长椭圆（rx 1.15s / ry 0.62s）→ 放大后是白色 V 形，像鸟不像蝶。
    const rw = s * 0.62, rh = s * 0.50 * hw;
    ctx.beginPath();
    ctx.ellipse(-s * 0.22, -s * 0.38 * hw, rw * 0.72, rh, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-s * 0.22, s * 0.38 * hw, rw * 0.72, rh, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(74,74,64,0.6)';
    ctx.lineWidth = Math.max(0.5, s * 0.20);
    ctx.beginPath();
    ctx.moveTo(s * 0.30, 0);
    ctx.lineTo(-s * 0.60, 0);
    ctx.stroke();
    ctx.restore();
  }
}

export class Swarm {
  constructor(n, bounds, rand = Math.random, opt = {}) {
    this.bounds = bounds;
    this.rand = rand;
    this.list = [];
    for (let i = 0; i < n; i++) {
      this.list.push(new Butterfly(
        bounds.x0 + rand() * (bounds.x1 - bounds.x0),
        bounds.y0 + rand() * (bounds.y1 - bounds.y0), rand, opt));
    }
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    for (const b of this.list) { b.prevSpot = [b.spot[0], b.spot[1]]; b.update(dt, this.t, this.bounds); }
  }
  draw(ctx, scale = 1) { for (const b of this.list) b.draw(ctx, scale); }
  /** 群体一致度：方向单位向量的平均长度（1=全同向，0=散乱）。用来证明"coherence"真的存在 */
  coherence() {
    let sx = 0, sy = 0;
    for (const b of this.list) { sx += Math.cos(b.dir); sy += Math.sin(b.dir); }
    return Math.hypot(sx, sy) / this.list.length;
  }
  /** 漂移一致度：落点漂移方向的一致度 —— 原文 "drift by randomly switching that spot ... coherence" 的直接度量 */
  driftCoherence() {
    let sx = 0, sy = 0, n = 0;
    for (const b of this.list) {
      const dx = b.spot[0] - b.prevSpot[0], dy = b.spot[1] - b.prevSpot[1];
      const m = Math.hypot(dx, dy);
      if (m > 1e-6) { sx += dx / m; sy += dy / m; n++; }
    }
    return n ? Math.hypot(sx, sy) / n : 0;
  }
}
