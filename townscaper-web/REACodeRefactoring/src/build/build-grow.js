/**
 * build-grow.js — 「一块块长出来」的**动层**（r65 先静后动）：每帧配额反解（calibrate）、
 * 构建状态机（createBuild / stepBuild：stream 逐块弹、flush 到点整趟提交）、敞口 / 泡沫判定、
 * 面积曲线与实测对照（areaPct / compareCurve / curveOf）、换色板插值（mixPalette）。
 * 只读静层 build-plan.js 冻结的计划：推进只改状态机自己的 cursor / popped / acc / t / passAt。
 */

import { PASSES } from './build-plan.js';

/** stream 趟的模块数 / (时长 × fps) —— 反解出的每帧配额。 */
export function calibrate(plan, durationSec, mode = 'rebuild', fps = 60) {
  if (mode === 'drag') return Math.max(0.001, plan.order.length / (durationSec * fps));
  // rebuild 模式：stream 只占前面一段，剩下的时间是几趟 flush 的落点。
  // 818 里 stream 段是 0→0.933（= 第一趟 flush 的 t0），所以分母要乘这个比例。
  const stream = plan.order.filter((m) => PASSES[m.passIndex].mode === 'stream').length;
  const firstFlush = PASSES.find((p) => p.mode === 'flush')?.t0 ?? 1;
  return Math.max(0.001, stream / (durationSec * firstFlush * fps));
}

/**
 * 构建状态机。mode：
 *   'rebuild' —— 818/802：stream 趟逐块弹，flush 趟按 PASSES[i].t0 到点整批提交
 *   'drag'    —— 806：全部逐块，没有 flush
 */
export function createBuild(plan, opts = {}) {
  return {
    plan,
    mode: opts.mode || 'rebuild',
    duration: opts.duration ?? 3,
    perFrame: opts.perFrame ?? calibrate(plan, opts.duration ?? 3, opts.mode || 'rebuild'),
    popped: 0,
    cursor: 0,
    acc: 0,
    t: 0,
    passAt: {},
  };
}

export function passIndexOf(st) {
  if (!st.popped) return -1;
  return st.plan.order[st.popped - 1].passIndex;
}

/** 盖板还没画 → 敞口盒，内部填 INTERIOR。802 的纯黑就是这么来的。 */
export function isOpenTop(st) {
  const pi = passIndexOf(st);
  return pi >= 0 && pi < PASSES.findIndex((p) => p.key === 'decks');
}

/** 泡沫只在最后一趟（818：比最后一块盖板晚 0.1s）。 */
export function foamVisible(st) {
  return passIndexOf(st) >= PASSES.findIndex((p) => p.key === 'foam');
}

/** 推进一步，返回本帧新放的模块。 */
export function stepBuild(st, dt) {
  st.t += dt;
  const out = [];
  // 预算必须累加：818 反解出来是 0.62 块/帧，直接跟 1 比就一块也放不出来（踩过）。
  st.acc += st.perFrame * dt * 60;
  const u = st.duration ? st.t / st.duration : 0;
  while (st.cursor < st.plan.order.length) {
    const m = st.plan.order[st.cursor];
    const P = PASSES[m.passIndex];
    if (st.mode === 'rebuild' && P.mode === 'flush') {
      if (u + 1e-6 < P.t0) break;                // 还没到这一趟的时间点
      while (st.cursor < st.plan.order.length && st.plan.order[st.cursor].passIndex === m.passIndex) {
        out.push(st.plan.order[st.cursor]);
        st.cursor++; st.popped++;
      }
      if (st.passAt[m.passIndex] === undefined) st.passAt[m.passIndex] = st.t;
      continue;
    }
    if (st.acc < 1) break;
    out.push(m);
    st.cursor++; st.popped++; st.acc -= 1;
    if (st.passAt[m.passIndex] === undefined) st.passAt[m.passIndex] = st.t;
  }
  return out;
}

/** 当前体量占最终体量的百分比。 */
export function areaPct(st) {
  let a = 0;
  for (let i = 0; i < st.popped; i++) a += st.plan.order[i].area;
  return (100 * a) / st.plan.total;
}

/**
 * 与实测比。baseline：
 *   'pass'  （默认）本模型
 *   'equal' 每块模块一样重（其余相同）—— 检验"权重"是不是必要的
 *   'linear'不分趟、匀速铺（其余相同）—— 检验"分趟 flush"是不是必要的
 * 返回 RMS 百分点与最大偏差点。
 */
export function compareCurve(plan, measured, durationSec, opts = {}) {
  const baseline = opts.baseline || 'pass';
  let use = plan;
  if (baseline === 'equal') use = { ...plan, order: plan.order.map((m) => ({ ...m, area: 1 })), total: plan.order.length };
  const mode = baseline === 'linear' ? 'drag' : (opts.mode || 'rebuild');
  const perFrame = calibrate(use, durationSec, mode);
  const st0 = { plan: use, mode, duration: durationSec, perFrame };

  const t0 = measured[0][0];
  const finalWant = measured[measured.length - 1][1] || 1;
  // 实测口径是"占画面 %"，模型是"占最终体量 %" → 把实测归一化到它自己的终值
  const samples = measured.map(([t, v]) => [(t - t0) / durationSec, (100 * v) / finalWant]);
  let sum = 0, worst = 0, worstAt = 0;
  for (const [u, want] of samples) {
    const probe = createBuild(st0.plan, { mode: st0.mode, duration: durationSec, perFrame });
    const steps = Math.round(u * durationSec * 60);
    for (let i = 0; i < steps; i++) stepBuild(probe, 1 / 60);
    const e = areaPct(probe) - want;
    sum += e * e;
    if (Math.abs(e) > Math.abs(worst)) { worst = e; worstAt = t0 + u * durationSec; }
  }
  return { rms: Math.sqrt(sum / samples.length), worst, worstAt, perFrame };
}

/** 归一化时间 → 模型曲线（lab 画对照图用）。 */
export function curveOf(plan, durationSec, n = 60, opts = {}) {
  const md = opts.mode || 'rebuild';
  const st = createBuild(plan, { mode: md, duration: durationSec, perFrame: calibrate(plan, durationSec, md) });
  const out = [];
  for (let i = 0; i <= n; i++) {
    // 均匀推进到 u=i/n
    while (st.t < (i / n) * durationSec - 1e-9) stepBuild(st, 1 / 60);
    out.push([i / n, areaPct(st)]);
  }
  return out;
}

/** 色板插值：保 v、最短弧转 h、重映射 s（806 的换色规律）。 */
export function mixPalette(a, b, t) {
  const k = t * t * (3 - 2 * t);
  let dh = b.h - a.h;
  if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
  const h = a.h + dh * k, s = a.s + (b.s - a.s) * k, v = a.v + (b.v - a.v) * k;
  return { h, s, v, css: `hsl(${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${((v * (1 - s / 2)) * 100).toFixed(1)}%)` };
}
