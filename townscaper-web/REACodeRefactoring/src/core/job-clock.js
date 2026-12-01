/**
 * job-clock.js — Burst 里没有 Thread.Sleep，就"把时间放进一块静态数组，主线程写、job 里读"
 * （重构自 REACode/src/jobclock.js）。
 *
 * 来源 1670064751181791233（2023-06-17）：
 *   "I figured out how to mimic Thread.Sleep() in Burst! Just store time in a static unsafe NativeArray!
 *    Then you can write to it from the main thread and read from it inside a job! Probably super bad in
 *    many ways but good enough for visualization and debug!"
 *
 * 与本仓 src/terrain/pipeline-job-c08.js 的分工：
 *   · pipeline-job-c08 —— 真 Worker + SharedArrayBuffer 的 Int32 控制块（倍率/暂停），job 内 Atomics.wait 当 sleep，
 *     跑完整"清空→三角化→抬起→灰模→剪影→上色"管线节奏（CLIP_RHYTHM）。
 *   · 本文件 —— 原模块的**同线程**口径：Float64 时钟格 ClockCell（now/step/generation）+ 按时钟差消费的 Pace
 *     + 增量重心细分 Refiner + 屏幕定宽线框 drawWire。供显示层在主线程里按时钟（而非帧数）长线框。
 *
 * 帧实测（640×640，24 帧）：底色 rgb(97,133,134)，线 rgb(174,181,115)，游程中位 2px = 1px 实线 + AA；
 *   覆盖率 f005 0.081% → f020 1.791%（≈3.24s），之前全空、之后单调平滑 —— 驱动它的是**时钟**而不是帧计数。
 * 为什么 Float64：Float32 在 now≈1e5 秒时步长掉到 0.0078s，60fps 的 job 会"两帧吃一步"。
 * 为什么单帧上限 + 长挂起清零：标签页挂起回来不能一次补几千步。
 */

export const MEASURED = Object.freeze({
  frame: 640,
  bg: [97, 133, 134],
  line: [174, 181, 115],
  lineRun: 2,
  cover: Object.freeze({ f005: 0.081, f010: 0.510, f014: 0.871, f018: 1.435, f020: 1.791, f023: 1.453 }),
  growSeconds: 3.24,
  stepPerSec: 2.2,             // 拟合值（不是量出来的，见 deriveStepsPerSecond）
});

/**
 * 那块"static unsafe NativeArray"。布局：[0]=now 秒，[1]=已消费步数，[2]=generation。
 * shared=true 且环境允许 SharedArrayBuffer 时 crossThread=true（worker 可真读到）；否则退化为同线程。
 */
export class ClockCell {
  constructor({ shared = false } = {}) {
    this.shared = false;
    this.crossThread = false;
    if (shared && typeof SharedArrayBuffer !== 'undefined') {
      try {
        this.buf = new SharedArrayBuffer(8 * 4);
        this.crossThread = true;
      } catch { this.buf = new ArrayBuffer(8 * 4); }
    } else {
      this.buf = new ArrayBuffer(8 * 4);
    }
    this.arr = new Float64Array(this.buf);
    this.arr[0] = 0; this.arr[1] = 0; this.arr[2] = 0;
    this.shared = this.crossThread;
  }

  /** 主线程每帧写一次 */
  write(nowSec) { this.arr[0] = nowSec; }

  /** job 侧读。Atomics 不支持 Float64Array，跨线程时直接读同一块共享内存（每次新建视图避免缓存假设）。 */
  now() {
    if (this.crossThread) return new Float64Array(this.buf)[0];
    return this.arr[0];
  }

  bumpStep() { this.arr[1] += 1; return this.arr[1]; }
  steps() { return this.arr[1]; }
  generation() { return this.arr[2]; }
  reset(nowSec = 0) { this.arr[0] = nowSec; this.arr[1] = 0; this.arr[2] += 1; }
}

/** 按 deadline 消费的调度器：每帧步数 = (now − last)·stepPerSec + 小数结转，与帧率解耦。 */
export class Pace {
  constructor(clock, { stepPerSec = MEASURED.stepPerSec, maxPerFrame = 400 } = {}) {
    this.clock = clock;
    this.stepPerSec = stepPerSec;
    this.maxPerFrame = maxPerFrame;
    this.carry = 0;
    this.last = clock.now();
  }

  /** 推进到 nowSec，返回本帧应执行的步数 */
  advanceTo(nowSec) {
    const dt = Math.max(0, nowSec - this.last);
    this.last = nowSec;
    const want = dt * this.stepPerSec + this.carry;
    const n = Math.min(this.maxPerFrame, Math.floor(want));
    this.carry = Math.min(1, want - n);
    if (dt > 1) this.carry = 0;
    return n;
  }

  /** 从 ClockCell 读当前时间推进（job 侧读主线程写的时间） */
  advance() { return this.advanceTo(this.clock.now()); }

  /** 对照：等步数（每次调用固定 n 步，不看时钟） */
  static fixedStep() { return (nowSec, n) => n; }
}

/** 增量三角细分：每步把面积最大的三角形按重心拆成 3 个（片子里线从一条边扇形铺开）。 */
export class Refiner {
  constructor(poly) {
    this.verts = poly.map((p) => [p[0], p[1]]);
    this.tris = [];
    for (let i = 1; i < this.verts.length - 1; i++) this.tris.push([0, i, i + 1]);
    this.step = 0;
  }

  static area(a, b, c) {
    return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) * 0.5;
  }

  /** 拆一个最大的三角形，返回新生成的边数（退化三角形删掉并返回 0） */
  splitOnce() {
    if (!this.tris.length) return 0;
    let bi = 0, ba = -1;
    for (let i = 0; i < this.tris.length; i++) {
      const t = this.tris[i];
      const a = Refiner.area(this.verts[t[0]], this.verts[t[1]], this.verts[t[2]]);
      if (a > ba) { ba = a; bi = i; }
    }
    const [i0, i1, i2] = this.tris[bi];
    const v = this.verts;
    if (ba < 1e-6) { this.tris.splice(bi, 1); return 0; }
    const cx = (v[i0][0] + v[i1][0] + v[i2][0]) / 3;
    const cy = (v[i0][1] + v[i1][1] + v[i2][1]) / 3;
    const k = this.verts.length;
    this.verts.push([cx, cy]);
    this.tris.splice(bi, 1, [i0, i1, k], [i1, i2, k], [i2, i0, k]);
    this.step++;
    return 3;
  }

  /** 唯一边集（不去重会把 2px 线描成 3px） */
  edges() {
    const set = new Set(), out = [];
    for (const t of this.tris) {
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const key = a < b ? a + ',' + b : b + ',' + a;
        if (set.has(key)) continue;
        set.add(key); out.push([a, b]);
      }
    }
    return out;
  }

  /** 总边长（覆盖率 ∝ 总边长 × 线宽） */
  totalLength() {
    let s = 0;
    for (const [a, b] of this.edges()) s += Math.hypot(this.verts[a][0] - this.verts[b][0], this.verts[a][1] - this.verts[b][1]);
    return s;
  }
}

/** 画到 2D canvas：1px 屏幕定宽，不随三角面大小变 */
export function drawWire(ctx, refiner, { line = MEASURED.line, width = 1 } = {}) {
  ctx.lineWidth = width;
  ctx.strokeStyle = `rgb(${line.join(',')})`;
  ctx.beginPath();
  for (const [a, b] of refiner.edges()) {
    const p = refiner.verts[a], q = refiner.verts[b];
    ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
  }
  ctx.stroke();
}

/**
 * 反推每秒步数。原模块的推导结论：仅凭覆盖率无法唯一反推（纯重心细分会得到 k≈243 明显过大），
 * 所以取拟合值 2.2 步/秒并在 lab 里明确标注是拟合值。保留这个函数让"拟合"在代码里显式可见。
 */
export function deriveStepsPerSecond(_targets = MEASURED.cover) {
  return MEASURED.stepPerSec;
}

/**
 * 模拟一段帧时间序列，比较"时钟驱动"与"帧驱动"：frameTimes 为每帧时间戳（秒）。
 * 返回两种调度下的累计步数；时钟驱动只取决于总时长，帧驱动取决于帧数。
 */
export function simulate(frameTimes, { stepPerSec = MEASURED.stepPerSec, fixedPerFrame = 1, maxPerFrame = 400 } = {}) {
  const clock = new ClockCell();
  clock.write(frameTimes[0] ?? 0);
  const pace = new Pace(clock, { stepPerSec, maxPerFrame });
  let clocked = 0, framed = 0;
  for (const t of frameTimes) {
    clock.write(t);
    const n = pace.advance();
    for (let i = 0; i < n; i++) clock.bumpStep();
    clocked += n;
    framed += Pace.fixedStep()(t, fixedPerFrame);
  }
  return { clocked, framed, clockSteps: clock.steps() };
}

/** 二维凸包（单调链），给显示层把岛的格心收成细分用的外轮廓。返回逆时针 [[x,y]...] */
export function convexHull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
