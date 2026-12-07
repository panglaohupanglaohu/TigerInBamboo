// butterfly-orbit-motion.js —「先静后动」动层：蝴蝶轨道（原版 REACode src/butterflyorbit.js）里随时间推进的部分。
//   ① 松轨道（相位推进 + 半径呼吸）② 绕落点 ③ 到期随机换点（drift）④ 世界噪声梯度漂移落点；朝向低通、扇翅相位、2D 绘制。
//   只读静层 butterfly-orbit-still.js 给的冻结个体参数（butterflyTraits / swarmLayout）与噪声场；行为代码逐字保留。

import { valueNoise, butterflyTraits, swarmLayout } from './butterfly-orbit-still.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Butterfly {
  /** 个体参数来自静层 butterflyTraits（可直接传入已建好的 traits，rand 继续用同一条流）。 */
  constructor(x, y, rand = Math.random, opt = {}, traits = butterflyTraits(x, y, rand, opt)) {
    const k = traits;
    this.o = k.o;
    this.rand = rand;
    this.spot = [k.x, k.y];                   // potential landing spot
    this.ang = k.ang;
    this.rad = k.rad;
    this.w = k.w;
    this.tSwitch = k.tSwitch;
    this.flap = k.flap;
    this.dir = 0;
    this.pos = [k.x, k.y];
    this.prevSpot = [k.x, k.y];
    this.baseSize = k.baseSize;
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
  /** 初始散布来自静层 swarmLayout（也可直接传入已建好的 layout）。 */
  constructor(n, bounds, rand = Math.random, opt = {}, layout = swarmLayout(n, bounds, rand, opt)) {
    this.bounds = bounds;
    this.rand = rand;
    this.list = layout.map((k) => new Butterfly(k.x, k.y, rand, opt, k));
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
