/**
 * float-gpu-caps.js — 第 58 批 terra：floatprobe 运行时 GPU 精度能力探测 + 自报告。
 *
 * 1664565063552847873 "I don't trust that those will work across platforms." —— 扩展名只说"支持"，不说"怎么舍入"。
 * 这里在一个临时 WebGL2 上下文里**实测**决定平流误差的四件事，再交给 core/float-precision.js 的 pathFromCaps
 * 拼出本机路径、用 CPU 精确仿真给出预测误差，并与本机 GPU 实跑（float-advect-gpu.js）对表：
 *   1. getShaderPrecisionFormat（顶点/片元 × low/medium/high）声明值
 *   2. mediump / highp 片元运算的**实际**尾数位（1 + 2^-k − 1 是否仍非零）
 *   3. RGBA16F 写入的舍入模式（就近偶数 RTE / 向零 RTZ）、RGBA8 写入的舍入模式
 *   4. 浮点线性过滤的子纹素权重位数（2×1 纹理 0→1 之间密采样，数不同取值）
 * 结果只代表当前浏览器 + GPU；页面把 JSON 摆出来，供在别的设备上打开同一页面后人工汇总成真机矩阵。
 */
import { pathFromCaps, advectPath, precisionMatrix } from '../core/float-precision.js';
import { seedBlob, advect } from '../core/float-advect.js';

const VS = '#version 300 es\nlayout(location=0) in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

export function probeGpuPrecision() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return { webgl2: false, scope: 'no-webgl2' };
  const res = { tex: [], fb: [], prog: [], sh: [], buf: [] };
  const out = { webgl2: true, scope: 'current-browser-gpu-only', renderer: gl.getParameter(gl.RENDERER), version: gl.getParameter(gl.VERSION), declared: {}, measured: {}, extensions: {}, errors: [] };
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  if (dbg) { out.unmaskedRenderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL); out.unmaskedVendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL); }
  for (const e of ['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear', 'EXT_float_blend', 'OES_texture_half_float_linear']) out.extensions[e] = !!gl.getExtension(e);
  out.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  for (const [st, sn] of [[gl.VERTEX_SHADER, 'vertex'], [gl.FRAGMENT_SHADER, 'fragment']]) for (const [pt, pn] of [[gl.LOW_FLOAT, 'lowp'], [gl.MEDIUM_FLOAT, 'mediump'], [gl.HIGH_FLOAT, 'highp'], [gl.HIGH_INT, 'highInt']]) {
    const f = gl.getShaderPrecisionFormat(st, pt); out.declared[`${sn}.${pn}`] = f ? { rangeMin: f.rangeMin, rangeMax: f.rangeMax, precision: f.precision } : null;
  }
  const shader = (type, src) => { const s = gl.createShader(type); res.sh.push(s); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
  const program = (fs) => { const p = gl.createProgram(); res.prog.push(p); gl.attachShader(p, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, '#version 300 es\n' + fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; };
  const target = (internal, type, w, h, data = null, filter = gl.NEAREST) => {
    const t = gl.createTexture(); res.tex.push(t); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, data);
    const f = gl.createFramebuffer(); res.fb.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, w, h };
  };
  const readF = (tg) => { const px = new Float32Array(tg.w * tg.h * 4); gl.readPixels(0, 0, tg.w, tg.h, gl.RGBA, gl.FLOAT, px); return px; };
  try {
    const buf = gl.createBuffer(); res.buf.push(buf); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.disable(gl.BLEND); gl.disable(gl.DITHER);
    const colorFloat = out.extensions.EXT_color_buffer_float;
    // 2. 实际尾数位：s = a + 2^-k（在给定精度下），输出 s − a；k 最大且结果仍非零 = 尾数位
    if (colorFloat) {
      const t32 = target(gl.RGBA32F, gl.FLOAT, 1, 1); gl.viewport(0, 0, 1, 1);
      for (const prec of ['mediump', 'highp']) {
        // 第 62 批：减数用独立 uniform c（=a 但编译器不知道）。Apple Metal 的 fast-math 会把 (a+b)-a 化简成 b，原写法测成上限 30 位。
        const p = program(`precision highp float;uniform ${prec} float a, b, c;out highp vec4 o;void main(){${prec} float s = a + b; ${prec} float d = s - c; o = vec4(d, 0., 0., 1.);}`);
        gl.useProgram(p); let bits = 0;
        for (let k = 4; k <= 30; k++) {
          gl.uniform1f(gl.getUniformLocation(p, 'a'), 1); gl.uniform1f(gl.getUniformLocation(p, 'c'), 1); gl.uniform1f(gl.getUniformLocation(p, 'b'), 2 ** -k);
          gl.bindFramebuffer(gl.FRAMEBUFFER, t32.f); gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (readF(t32)[0] !== 0) bits = k; else break;
        }
        out.measured[prec + 'Bits'] = bits;
      }
    } else out.errors.push('EXT_color_buffer_float 缺失：无法回读运算精度');
    // 3. RGBA16F 舍入：写 ±(1 + 0.75·2^-10)，RTE → ±(1+2^-10)，RTZ → ±1
    const h16 = target(gl.RGBA16F, gl.HALF_FLOAT, 1, 1);
    if (h16.ok) {
      const p = program('precision highp float;uniform highp float v;out highp vec4 o;void main(){o = vec4(v, -v, 1. + 0.25 * exp2(-10.), 1.);}');
      gl.useProgram(p); gl.uniform1f(gl.getUniformLocation(p, 'v'), 1 + 0.75 * 2 ** -10); gl.bindFramebuffer(gl.FRAMEBUFFER, h16.f); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = readF(h16), up = 1 + 2 ** -10;
      out.measured.halfValues = [px[0], px[1], px[2]];
      out.measured.halfRounding = px[0] === up && px[1] === -up && px[2] === 1 ? 'rte' : px[0] === 1 && px[1] === -1 && px[2] === 1 ? 'rtz' : px[0] === up && px[1] === -1 ? 'rtn' : 'other';
    } else out.measured.halfRounding = 'not-renderable';
    // RGBA8：写 100.6/255 → 就近 101、截断 100
    const u8 = target(gl.RGBA8, gl.UNSIGNED_BYTE, 1, 1);
    { const p = program('precision highp float;uniform highp float v;out highp vec4 o;void main(){o = vec4(v, v, v, 1.);}'); gl.useProgram(p); gl.uniform1f(gl.getUniformLocation(p, 'v'), 100.6 / 255); gl.bindFramebuffer(gl.FRAMEBUFFER, u8.f); gl.drawArrays(gl.TRIANGLES, 0, 3); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.measured.unorm8Value = px[0]; out.measured.unorm8Rounding = px[0] === 101 ? 'rte' : px[0] === 100 ? 'rtz' : 'other'; }
    // 4. 子纹素权重位数：2×1 纹理 [0,1]，线性过滤，在两纹素中心之间采 1024 点，数不同取值
    if (colorFloat) {
      const linear = out.extensions.OES_texture_float_linear;
      const srcT = target(linear ? gl.RGBA32F : gl.RGBA16F, gl.FLOAT, 2, 1, new Float32Array([0, 0, 0, 1, 1, 1, 1, 1]), gl.LINEAR);
      const N = 1024, dst = target(gl.RGBA32F, gl.FLOAT, N, 1); gl.viewport(0, 0, N, 1);
      const p = program(`precision highp float;uniform sampler2D s;out highp vec4 o;void main(){float t = (gl_FragCoord.x - .5) / ${N - 1}.; o = vec4(texture(s, vec2(.25 + .5 * t, .5)).r, 0., 0., 1.);}`);
      gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, srcT.t); gl.uniform1i(gl.getUniformLocation(p, 's'), 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = readF(dst), vals = new Set(); for (let i = 0; i < N; i++) vals.add(px[i * 4]);
      out.measured.filterDistinct = vals.size;
      // 取值数饱和（≥ 采样点数）说明权重精度 ≥ 10 位，按精确插值处理（SwiftShader 即如此）
      out.measured.filterBits = vals.size >= N - 1 ? null : Math.round(Math.log2(Math.max(1, vals.size - 1)));
      out.measured.filterSource = linear ? 'RGBA32F' : 'RGBA16F';
      // 第 62 批（M5 Max Metal 真机发现）：RGBA16F 线性过滤单元的输出精度。2×1 纹理 [1, 1+2^-10]（相邻两个半精度），
      // 在权重 0.25 / 0.75 处采样写进 RGBA32F：fp32 输出 → 1+0.25ulp / 1+0.75ulp；半精度 RTE → 1 / 1+ulp；RTZ → 1 / 1。
      // Metal 上着色器写 RGBA16F 是截断（halfRounding=rtz），但过滤单元已按 RTE 输出半精度，平流只把采样值原样写回，
      // 所以实际路径是 f16-rte —— 只看写入舍入会把 RGBA16F 预测错 3.3 倍（2.56e-3 vs 实测 7.75e-4）。
      const ulp = 2 ** -10, h2 = target(gl.RGBA16F, gl.FLOAT, 2, 1, new Float32Array([1, 0, 0, 1, 1 + ulp, 0, 0, 1]), gl.LINEAR);
      {   // 源纹理只采样不渲染，不要求 RGBA16F 可渲染
        const d2 = target(gl.RGBA32F, gl.FLOAT, 2, 1); gl.viewport(0, 0, 2, 1);
        const p2 = program('precision highp float;uniform highp sampler2D s;out highp vec4 o;void main(){float w = gl_FragCoord.x < 1. ? .25 : .75; o = vec4(texture(s, vec2((.5 + w) / 2., .5)).r, 0., 0., 1.);}');
        gl.useProgram(p2); gl.bindTexture(gl.TEXTURE_2D, h2.t); gl.uniform1i(gl.getUniformLocation(p2, 's'), 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, d2.f); gl.drawArrays(gl.TRIANGLES, 0, 3);
        const px = readF(d2), lo = (px[0] - 1) / ulp, hi = (px[4] - 1) / ulp;
        out.measured.halfFilterValues = [lo, hi];
        out.measured.halfFilterRounding = lo === 0 && hi === 1 ? 'rte' : lo === 0 && hi === 0 ? 'rtz' : Math.abs(lo - 0.25) < 0.02 && Math.abs(hi - 0.75) < 0.02 ? 'none' : 'other';
      }
    }
    const err = gl.getError(); if (err) out.errors.push('GL error ' + err);
  } catch (e) { out.errors.push(e.message); }
  finally {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const x of res.tex) gl.deleteTexture(x); for (const x of res.fb) gl.deleteFramebuffer(x); for (const x of res.prog) gl.deleteProgram(x); for (const x of res.sh) gl.deleteShader(x); for (const x of res.buf) gl.deleteBuffer(x);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return out;
}

/** 自报告：本机能力 → 推出的 CPU 路径 → 预测误差；可选再与 GPU 实跑（gpuRows 来自 gpuAdvectionQuality）对表。 */
export function selfReport({ caps = probeGpuPrecision(), gpu = null, size = 32, steps = 60, dt = 0.02, spin = 0.35 } = {}) {
  const start = seedBlob(size), ref = advect(start, { size, steps, dt, spin, storage: 'f64', filter: 'linear' });
  const err = (a, b) => { let s = 0, m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); s += d; if (d > m) m = d; } return { meanAbsError: s / a.length, maxAbsError: m }; };
  const predicted = {};
  for (const target of ['RGBA32F', 'RGBA16F', 'RGBA8']) {
    const path = pathFromCaps(caps, { target }); const emu = advectPath(start, { size, steps, dt, spin, path });
    const row = { path, predictedVsReference: err(emu, ref) };
    const g = gpu?.rows?.find((r) => r.internal === target && r.filter === 'linear' && r.ok);
    if (g) row.gpuVsReference = g.vsReference;
    predicted[target] = row;
  }
  return { device: { renderer: caps.unmaskedRenderer || caps.renderer, version: caps.version }, caps, predicted, matrix: precisionMatrix({ sizes: [size], steps, dt, spin }), scope: '本机实测能力 + CPU 精确仿真；跨设备矩阵需在其他设备打开 float-precision.html 收集 JSON' };
}
