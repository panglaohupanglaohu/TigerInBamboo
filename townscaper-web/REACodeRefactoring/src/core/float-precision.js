/**
 * float-precision.js — 第 58 批 terra：floatprobe 的"跨平台精度矩阵"在 CPU 上的精确仿真。
 *
 * 1664565063552847873 "It seems to need 32 bit float render targets, and I don't trust that those will work
 * across platforms." —— 本机只有 SwiftShader，测不到别的 GPU。能做的最好近似：把各家 GPU 真正会走的
 * 精度路径逐一拆开，在 CPU 上**逐运算**仿真，得到一张误差矩阵：
 *   · 存储：fp32 / fp16 就近偶数（RTE）/ fp16 向零截断（RTZ，部分移动端半精度转换）/ UNORM8 就近 / UNORM8 截断
 *   · 着色器运算：highp(fp32) / mediump(fp16，移动端真正按半精度算；桌面端会被提升成 fp32)
 *   · 双线性过滤权重：精确 / 8 位定点子纹素（多数硬件过滤单元的权重精度）
 * core/float-advect.js 只仿真了"存储"，运算一律 f64、权重精确，所以 RTZ 的系统性负偏、mediump 坐标量化
 * 随分辨率变大的误差、过滤权重量化这三类都量不出来。本文件补上，并给 world/float-gpu-caps.js 提供
 * "按本机实测能力选路径"的入口。仍然不是真机矩阵。
 */
import { roundHalf, seedBlob } from './float-advect.js';

/** IEEE binary16 向零截断（RTZ）：溢出饱和到 65504，次正规数同样截断。 */
export function roundHalfRTZ(v) {
  if (!Number.isFinite(v) || v === 0) return v;
  const a = Math.abs(v), s = Math.sign(v);
  if (a >= 65504) return s * 65504;
  if (a < 2 ** -14) { const q = 2 ** -24; return s * Math.trunc(a / q) * q; }
  const e = Math.floor(Math.log2(a)), q = 2 ** (e - 10);
  return s * Math.trunc(a / q) * q;
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const STORE = Object.freeze({
  f64: (v) => v,
  f32: (v) => Math.fround(v),
  'f16-rte': roundHalf,
  'f16-rtz': roundHalfRTZ,
  'u8-rte': (v) => Math.round(clamp01(v) * 255) / 255,
  'u8-rtz': (v) => Math.floor(clamp01(v) * 255) / 255,
});
/** 着色器运算精度：mantissa 位数。null = f64 参考。 */
export const ARITH = Object.freeze({ f64: (v) => v, highp: (v) => Math.fround(v), mediump: roundHalf });

/** 矩阵里的标准路径（名字 → 存储 / 运算 / 过滤权重位数）。 */
export const PRECISION_PATHS = Object.freeze({
  reference: Object.freeze({ store: 'f64', arith: 'f64', filterBits: null, note: 'f64 参考' }),
  fp32: Object.freeze({ store: 'f32', arith: 'highp', filterBits: null, note: 'RGBA32F + highp + 精确权重' }),
  'fp32-filter8': Object.freeze({ store: 'f32', arith: 'highp', filterBits: 8, note: 'RGBA32F + 8 位子纹素权重（典型硬件过滤单元）' }),
  'fp16-rte': Object.freeze({ store: 'f16-rte', arith: 'highp', filterBits: 8, note: 'RGBA16F 就近偶数（桌面 / 主流移动）' }),
  'fp16-rtz': Object.freeze({ store: 'f16-rtz', arith: 'highp', filterBits: 8, note: 'RGBA16F 向零截断（部分移动 GPU 的半精度转换）' }),
  'unorm8': Object.freeze({ store: 'u8-rte', arith: 'highp', filterBits: 8, note: 'RGBA8 就近（无浮点目标时的退路）' }),
  'unorm8-rtz': Object.freeze({ store: 'u8-rtz', arith: 'highp', filterBits: 8, note: 'RGBA8 截断' }),
  mediump: Object.freeze({ store: 'f16-rte', arith: 'mediump', filterBits: 8, note: 'RGBA16F + mediump 着色器（移动端真半精度运算）' }),
});

/**
 * 按路径逐运算仿真半拉格朗日平流（与 float-advect-gpu.js 的着色器同式：uv=FragCoord/N、固定涡旋、
 * clamp-to-edge、纹素中心）。坐标 uv 与回溯点在着色器精度下计算，采样位置×N 与插值在过滤单元 fp32 里做。
 */
export function advectPath(field, { size, steps = 60, dt = 0.02, spin = 0.35, path = 'fp32' } = {}) {
  const P = typeof path === 'string' ? PRECISION_PATHS[path] : path;
  if (!P || !STORE[P.store] || !ARITH[P.arith] || !Number.isInteger(size) || size < 2 || size > 1024 || field.length !== size * size || !Number.isInteger(steps) || steps < 0 || steps > 10000) throw new RangeError('advectPath options');
  const S = STORE[P.store], R = ARITH[P.arith], hw = P.arith === 'f64' ? (v) => v : Math.fround;
  const q = P.filterBits ? 2 ** P.filterBits : 0, W = q ? (f) => Math.round(f * q) / q : (f) => f;
  let a = Float64Array.from(field, S);
  const at = (arr, i, j) => arr[Math.max(0, Math.min(size - 1, j)) * size + Math.max(0, Math.min(size - 1, i))];
  // 回溯坐标只与像素位置有关，先算好（每步相同）
  const src = new Float64Array(size * size * 4);
  const N = R(size), sp = R(spin), dT = R(dt), half = R(0.5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = R(R(x + 0.5) / N), v = R(R(y + 0.5) / N);
    const vx = R(-R(R(v - half) * sp)), vy = R(R(u - half) * sp);
    const su = R(u - R(vx * dT)), sv = R(v - R(vy * dT));
    const X = hw(hw(su * size) - 0.5), Y = hw(hw(sv * size) - 0.5), x0 = Math.floor(X), y0 = Math.floor(Y);
    const k = (y * size + x) * 4; src[k] = x0; src[k + 1] = y0; src[k + 2] = W(X - x0); src[k + 3] = W(Y - y0);
  }
  for (let s = 0; s < steps; s++) {
    const b = new Float64Array(a.length);
    for (let i = 0; i < b.length; i++) {
      const x0 = src[i * 4], y0 = src[i * 4 + 1], fx = src[i * 4 + 2], fy = src[i * 4 + 3];
      const top = hw(at(a, x0, y0) * (1 - fx) + at(a, x0 + 1, y0) * fx), bot = hw(at(a, x0, y0 + 1) * (1 - fx) + at(a, x0 + 1, y0 + 1) * fx);
      b[i] = S(R(hw(top * (1 - fy) + bot * fy)));
    }
    a = b;
  }
  return a;
}

const mass = (a) => { let s = 0; for (const v of a) s += v; return s; };
/** 误差矩阵：每个路径 × 每个分辨率，对 f64 参考的 平均/最大绝对误差、平均带符号偏差、质量漂移、运动保留率。 */
export function precisionMatrix({ sizes = [32, 128], steps = 60, dt = 0.02, spin = 0.35, paths = Object.keys(PRECISION_PATHS).filter((k) => k !== 'reference') } = {}) {
  const rows = [];
  for (const size of sizes) {
    const start = seedBlob(size), m0 = mass(start);
    const ref = advectPath(start, { size, steps, dt, spin, path: 'reference' });
    let refMotion = 0; for (let i = 0; i < ref.length; i++) refMotion += Math.abs(ref[i] - start[i]);
    for (const name of paths) {
      const out = advectPath(start, { size, steps, dt, spin, path: name });
      let l1 = 0, max = 0, bias = 0, motion = 0, bad = 0;
      for (let i = 0; i < out.length; i++) {
        if (!Number.isFinite(out[i])) { bad++; continue; }
        const d = out[i] - ref[i]; l1 += Math.abs(d); bias += d; if (Math.abs(d) > max) max = Math.abs(d); motion += Math.abs(out[i] - start[i]);
      }
      rows.push({ path: name, size, meanAbsError: l1 / out.length, maxAbsError: max, meanBias: bias / out.length, massDrift: (mass(out) - m0) / m0, motionKept: motion / refMotion, nonFinite: bad });
    }
  }
  return { steps, dt, spin, sizes, rows, paths: PRECISION_PATHS, scope: 'cpu-exact-emulation of per-op GPU precision paths; not measured on other GPUs' };
}

/** 由运行时实测能力（world/float-gpu-caps.js）拼出本机最可能走的路径。 */
export function pathFromCaps(caps, { target = 'RGBA16F' } = {}) {
  const fragMed = caps?.measured?.mediumpBits ?? 23, filterBits = caps?.measured?.filterBits ?? null;
  const arith = fragMed <= 11 ? 'mediump' : 'highp';
  let store = 'f32';
  if (target === 'RGBA16F') {
    // 平流只把线性过滤结果原样写回：过滤单元若已输出半精度（halfFilterRounding=rte/rtz），写入不再舍入，以过滤舍入为准（第 62 批 Metal 实测）
    const fr = caps?.measured?.halfFilterRounding;
    store = fr === 'rte' || fr === 'rtz' ? 'f16-' + fr : caps?.measured?.halfRounding === 'rtz' ? 'f16-rtz' : 'f16-rte';
  }
  else if (target === 'RGBA8') store = caps?.measured?.unorm8Rounding === 'rtz' ? 'u8-rtz' : 'u8-rte';
  return { store, arith, filterBits: filterBits && filterBits < 20 ? filterBits : null, note: `由本机实测推出（${target}）` };
}

/**
 * 第 59 批：跨设备真机矩阵汇总。输入多份 float-precision.html 自报告 JSON（{device, caps, predicted}），
 * 按 渲染器+版本 去重（同设备取最后一份），逐设备×目标格式给出：推出路径、CPU 预测误差、GPU 实跑误差、
 * 二者是否一致（|log10(gpu/pred)| ≤ log10(tol)）。同时统计 PRECISION_PATHS 中哪些仿真路径已被真机
 * 能力"认领"（store/arith/filterBits 吻合），哪些仍只是仿真 —— 本机只有 SwiftShader 时只能认领 fp32/fp16-rte/unorm8，
 * 其余要靠别的设备打开同一页面后把 JSON 粘进来。
 */
export function mergeDeviceReports(reports, { tol = 3 } = {}) {
  const byKey = new Map();
  for (const r of reports || []) {
    if (!r || !r.caps || !r.predicted) continue;
    const renderer = r.device?.renderer || r.caps.unmaskedRenderer || r.caps.renderer || 'unknown';
    byKey.set(renderer + ' | ' + (r.device?.version || r.caps.version || ''), { ...r, renderer });
  }
  // 先要 store+arith 吻合；其中过滤权重位数也吻合的优先，否则（如 SwiftShader 精确权重 vs 仿真 8 位）退回 store+arith 全部
  const claim = (p) => { const same = Object.entries(PRECISION_PATHS).filter(([k, d]) => k !== 'reference' && d.store === p.store && d.arith === p.arith);
    const exact = same.filter(([, d]) => (d.filterBits ?? null) === (p.filterBits ?? null)); return (exact.length ? exact : same).map(([k]) => k); };
  const devices = [], claimed = new Map(), mismatches = [], novel = new Map();
  for (const [key, r] of byKey) {
    const rows = [];
    for (const [target, p] of Object.entries(r.predicted)) {
      const pred = p.predictedVsReference?.meanAbsError, gpu = p.gpuVsReference?.meanAbsError;
      const agree = pred > 0 && gpu > 0 ? Math.abs(Math.log10(gpu / pred)) <= Math.log10(tol) : null;
      const paths = claim(p.path || {});
      for (const k of paths) { if (!claimed.has(k)) claimed.set(k, []); claimed.get(k).push(r.renderer); }
      // 目录里没有的 store×arith 组合（如 RTZ 半精度 + mediump 运算）= 真机带来的新路径，单列出来
      if (!paths.length && p.path) { const nk = `${p.path.store}·${p.path.arith}·w${p.path.filterBits ?? 'exact'}`; if (!novel.has(nk)) novel.set(nk, []); novel.get(nk).push(r.renderer); }
      if (agree === false) mismatches.push({ device: r.renderer, target, pred, gpu });
      rows.push({ target, path: p.path, paths, pred: pred ?? null, gpu: gpu ?? null, agree });
    }
    devices.push({ key, renderer: r.renderer, measured: r.caps.measured || {}, rows });
  }
  const all = Object.keys(PRECISION_PATHS).filter((k) => k !== 'reference');
  return { devices, claimed: Object.fromEntries(claimed), unclaimed: all.filter((k) => !claimed.has(k)), novel: Object.fromEntries(novel), mismatches, n: devices.length };
}
