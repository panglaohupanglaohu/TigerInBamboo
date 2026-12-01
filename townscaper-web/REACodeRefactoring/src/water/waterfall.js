/**
 * waterfall.js — 瀑布（1007587812462530561 "Proper games have waterfalls"）。
 * 画面（Bad North）：深色台地边上一道道白色水帘，从河口垂到海面，脚下一道白沫带。
 *
 * 第 309 轮按片内近景重改形制（原先是「占边长 70% 的矩形帘 + 26 列粗白条 + 圆片白沫」）：
 * 8× 裁切（frame-0470，`artifacts/coverage/1007587812462530561-review.md`）读出的形制是
 *  ① **窄舌**：水只在凹口里约 3 成宽度上下挂，凹口两侧的暗色墙面看得见 —— 不是把整条边填满；
 *  ② **圆头**：顶端是贴着崖唇的一个圆顶（水刚翻过唇口鼓起来），不是一条平口；
 *  ③ **几乎没有竖条纹**：这一档缩放下帘面是平滑的竖直渐变（冷蓝灰 → 白），原来的 26 列粗白条是加戏；
 *  ④ **沿崖沫带**：脚口的白是顺着墙根摊开的一条**带子**（沿边比帘宽、往海面一侧渐隐、边缘碎），
 *     不是以落点为圆心的正圆片。
 *
 * 做法：河格的边，外面更低（另一段河 / 海），就从河面挂一片竖直的水帘到下面的面；
 * 轮廓（圆头 / 细腰 / 脚口微张）与沫带都在着色器里按归一化横坐标算，几何仍是每道帘 6 顶点。
 *
 * 第 332 轮补「凹口内壁」（r309 记的那条缺口）：片内 f0460 6× 裁切显示水不是贴平墙下的，
 * 而是从崖壁上**切进去的圆顶壁龛**里下来 —— 龛壁比墙面亮一档（朝上收天光）、沿边一圈压暗、
 * 水舌中线从半高往下有一道近黑窄槽。用一片贴片（NOTCH_W / NOTCH_UP）画在墙前，体素不动。
 *
 * 第 368 轮把 r362 留下的两条形制差收掉（都是 7× 裁切重测后直接改常数，体素仍零改动）：
 *  ① 帘/龛宽 0.63 → **0.85**（CURTAIN_W 0.44 → 0.595），片内白水几乎占满拱口，两侧只剩一线暗墙；
 *  ② 水头从崖唇下移到**龛顶下 0.15 落差**（HEAD_DROP），龛顶与水头之间露出一小段偏蓝内壁。
 */

import * as THREE from 'three';

/**
 * 帘宽 = 边长 × CURTAIN_W。
 * r368：片内 f0460 7× 裁切重测 —— 白水几乎占满拱口（帘/龛 ≈ 0.85，两侧只剩一线暗墙），
 * 旧值 0.44/0.70 = 0.63 明显偏窄。取 CURTAIN_W = 0.85 × NOTCH_W = 0.595。
 */
export const CURTAIN_W = 0.595;
/** 脚口白沫带：沿边半宽（× 边长）与往外摊的深度（× 边长）。 */
export const FOAM_ALONG = 0.55;
export const FOAM_OUT = 0.24;
/** 圆头占据的高度比例（相对落差），片内约 1/6 帘高是圆顶。 */
export const HEAD_T = 0.14;
/**
 * 凹口壁龛（r332）：宽 = 边长 × NOTCH_W；顶 = 帘顶 + NOTCH_UP × 落差。
 * r362：NOTCH_UP 改为**有符号**量。片内 f0460 7× 裁切重测：拱口顶端在崖唇线**下方**
 * 0.18–0.22 落差（唇线 y232 → 拱顶 y255–258 → 崖脚 y344，116px 面高），原来的 +0.12
 * 是把龛顶顶到唇线**以上**，在唇口外露出一圈「暗晕」——方向反了。取 −0.18。
 */
export const NOTCH_W = 0.70;
export const NOTCH_UP = -0.18;
/**
 * 水头起点（r368）：片内 f0460 逐列亮度扫描，第一个近白像素在拱顶**下方** 22px / 面高 116px
 * = 0.15–0.19 落差 —— 龛顶与水头之间露出一小段偏蓝的龛内壁，水不是从拱口顶端就流出来的。
 * 取 0.15（相对落差，与 NOTCH_UP 同量纲），水头 y = 龛顶 − HEAD_DROP × L。
 */
export const HEAD_DROP = 0.15;

export class Waterfalls {
  constructor({ scene, levelHeight = 0.5, uTime }) {
    this.L = levelHeight;
    this.uTime = uTime;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime },
      vertexShader: /* glsl */ `
        attribute vec2 aUv;          // x = 沿边（世界单位），y = 离顶部的距离（世界单位）
        attribute float aH;          // 这一道的总高度
        attribute float aX;          // 横坐标 [-1,1]：0 = 帘中线，±1 = 帘的边缘（轮廓遮罩用）
        varying vec2 vUv; varying float vH; varying float vX;
        void main() { vUv = aUv; vH = aH; vX = aX; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv; varying float vH; varying float vX;
        float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
        // 轮廓（归一化半宽）：t<HEAD 走圆头，往下细腰，脚口微微张开接沫带
        float halfW(float t) {
          float head = 0.74 * sqrt(max(0.0, 1.0 - pow((0.14 - t) / 0.14, 2.0)));
          if (t < 0.14) return head;
          return mix(0.74, 0.96, smoothstep(0.88, 1.0, t));
        }
        void main() {
          float t = vUv.y / max(vH, 0.01);                  // 0 顶 … 1 底
          float prof = halfW(t), ax = abs(vX);
          float mask = 1.0 - smoothstep(prof - 0.16, prof, ax);   // 边缘 16% 内软收
          if (mask <= 0.004) discard;
          // 片内这一档看不到「一格格」的条纹（旧版按列取整，26 列在斜视下贴成棋盘格）：
          // 改成只沿 x 的细竖纹 + 一个很慢的下移亮度波，振幅都在 5–6%，不产生块状
          float fine = 0.5 + 0.5 * sin(vUv.x * 140.0);   // 140 周期：真实页面放大后也不会到奈奎斯特成摩尔纹
          float flow = 0.5 + 0.5 * sin(vUv.y * 5.0 - uTime * 2.4 + vX * 3.0);
          float streak = 0.03 * fine + 0.04 * flow;
          vec3 water = mix(vec3(0.62, 0.84, 0.90), vec3(1.0), clamp(t * 0.85 + streak, 0.0, 1.0));
          float a = mix(0.78, 0.95, t) * (0.97 + 0.03 * fine) * mask;
          gl_FragColor = vec4(water, a);
          #include <colorspace_fragment>
        }`,
    });
    this.foamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      // 贴在海面上的横向带：绕序朝下是常态（从 +Y 看是背面），必须双面，否则整条沫带被剔掉
      side: THREE.DoubleSide,
      uniforms: { uTime },
      vertexShader: /* glsl */ `
        attribute vec2 aUv; varying vec2 vUv;
        void main() { vUv = aUv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec2 vUv;
        float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
        void main() {
          // vUv.y: 0 = 贴墙根，1 = 往海面一侧的最外沿；vUv.x: -1…1 沿边
          if (abs(vUv.x) > 1.0 || vUv.y > 1.0 || vUv.y < -0.15) discard;
          float ragged = 0.55 + 0.32 * h(vUv.x * 7.0 + 1.7) + 0.10 * h(vUv.x * 23.0);   // 外沿碎
          float along = 1.0 - smoothstep(0.80, 1.0, abs(vUv.x));                        // 沿边两端收
          float band = (1.0 - smoothstep(ragged - 0.30, ragged, vUv.y)) * along;
          float pulse = 0.68 + 0.32 * sin(uTime * 5.0 + vUv.x * 6.0);
          gl_FragColor = vec4(vec3(1.0), band * pulse * (0.55 + 0.40 * (1.0 - clamp(vUv.y, 0.0, 1.0))));
          #include <colorspace_fragment>
        }`,
    });
    this.sheet = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.foam = new THREE.Mesh(new THREE.BufferGeometry(), this.foamMat);
    this.sheet.renderOrder = 3; this.foam.renderOrder = 4;
    this.sheet.frustumCulled = this.foam.frustumCulled = false;
    // 凹口壁龛（r332）：片内 f0460 6× 裁切读出「水是从崖壁上切进去的圆顶壁龛里下来的」——
    // 龛内壁比墙面**亮**（朝上收天光），沿边一圈压暗（自遮蔽），水舌中线从半高往下有一道近黑窄槽。
    // 体素零改动（r307 的取舍），只用一片贴片画在墙面前方 0.018，帘子（3）盖在它上面。
    this.notchMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec2 aUv; attribute float aH; attribute float aX;
        varying vec2 vUv; varying float vH; varying float vX;
        void main() { vUv = aUv; vH = aH; vX = aX; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vH; varying float vX;
        void main() {
          float t = vUv.y / max(vH, 0.01);          // 0 龛顶 … 1 龛底
          float ax = abs(vX);
          float crown = 0.18;                        // 圆顶占龛高的比例（片内约 1/7）
          float hw = t < crown
            ? 0.86 * sqrt(max(0.0, 1.0 - pow((crown - t) / crown, 2.0)))
            : 1.0;
          if (ax > hw) discard;                      // 龛口轮廓外的墙面不动
          float rim = smoothstep(hw - 0.18, hw - 0.03, ax);   // 沿边一圈自遮蔽
          // 注意：这里写的是**线性**色，colorspace_fragment 会再转 sRGB。崖壁 0x3a3742 ≈ sRGB(58,55,66)
          // → 线性 ≈(0.045,0.041,0.058)。龛壁只比墙面亮一档（片内 f0460 就是半档），写成 0.40 会变成白门框。
          vec3 col = mix(vec3(0.058, 0.054, 0.075), vec3(0.026, 0.024, 0.032), rim);
          float slot = (1.0 - smoothstep(0.05, 0.09, ax)) * smoothstep(0.42, 0.55, t);  // 中线窄槽
          col = mix(col, vec3(0.012, 0.012, 0.017), slot);
          gl_FragColor = vec4(col, 0.92);
          #include <colorspace_fragment>
        }`,
    });
    this.notch = new THREE.Mesh(new THREE.BufferGeometry(), this.notchMat);
    this.notch.renderOrder = 2;
    this.notch.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.notch, this.sheet, this.foam);
    scene.add(this.group);
    this.count = 0;
  }

  set visible(on) { this.group.visible = on; }

  refresh(world, shape) {
    const L = this.L;
    const at = (p, s) => (shape ? shape.at(p, s) : [p.x, p.z]);
    const pos = [], uv = [], hh = [], xs = [], fpos = [], fuv = [];
    const npos = [], nuv = [], nhh = [], nxs = [];
    let n = 0;
    // 弯边细分：水帘/壁龛沿 B 样条弯边（edgeAt）分 3×4 网格 —— 水贴着扭动的墙挂下来，
    // 不再是顶底两点间的一条直线（falls-follow-wobble，2026-11-30）。
    const COLS = 3, ROWS = 4;
    for (const c of world.cells) {
      if (!world.river[c.id]) continue;
      const g = world.ground(c);
      for (let i = 0; i < c.n; i++) {
        const o = world.neighbor(c, i);
        if (!o) continue;
        const og = world.top(o);
        if (og >= g) continue;
        if (og > 0 && !world.river[o.id]) continue;     // 只落进下一段河或海里
        const a = c.pts[i], b = c.pts[(i + 1) % c.n];
        const yTop = g * L - 0.06, yBot = og > 0 ? og * L - 0.06 : 0.0;
        const sLo = Math.max(og, 0);
        // 水头（r368）：比龛顶再低 HEAD_DROP 落差 —— 龛顶与水头之间露一段偏蓝内壁（片内口径）。
        const sTop = g + NOTCH_UP - HEAD_DROP, yTopW = sTop * L - 0.06;
        const [ax, az] = at(a, g), [bx, bz] = at(b, g);
        const [ax2, az2] = at(a, sLo), [bx2, bz2] = at(b, sLo);
        // 往外推一点，别和崖壁打架
        const mx = (ax + bx) / 2 - c.cx, mz = (az + bz) / 2 - c.cz, ml = Math.hypot(mx, mz) || 1, ox = (mx / ml) * 0.03, oz = (mz / ml) * 0.03;
        const len = Math.hypot(bx - ax, bz - az), H = yTopW - yBot;
        const lerp = (p, q, t) => p + (q - p) * t;
        // 弯边上 (t, s) 处的点：edgeAt 优先，退化回顶/底两弦的线性插值
        const ePt = (t, s) => {
          if (shape?.edgeAt) return shape.edgeAt(a.id, b.id, s, t);
          const yt = yTop, yb = yBot, f = H > 1e-6 ? (s * L - yb) / (yt - yb) : 0;
          const X = lerp(ax2, ax, f), Z = lerp(az2, az, f), Y = lerp(bx2, bx, f), W = lerp(bz2, bz, f);
          return [X + (Y - X) * t, Z + (W - Z) * t];
        };
        // 水帘只占边长 CURTAIN_W（片内：窄舌，两侧留出暗色墙面）
        const ins = (1 - CURTAIN_W) / 2;
        const u0 = (c.id % 7) * 0.37, u1 = u0 + len * CURTAIN_W;
        // 网格顶点：行 s 从 sTop（水头，龛顶下 HEAD_DROP 落差）到 sLo（底），列 t 从 ins 到 1-ins；外飘随深度加大（顶 1×ox 底 2×ox）
        const cGrid = [];
        for (let r = 0; r <= ROWS; r++) {
          const f = r / ROWS, s = sTop + (sLo - sTop) * f, y = yTopW + (yBot - yTopW) * f, om = 1 + f;
          const row = [];
          for (let k = 0; k <= COLS; k++) {
            const t = ins + (1 - 2 * ins) * (k / COLS);
            const [x, z] = ePt(t, s);
            row.push([x + ox * om, y, z + oz * om]);
          }
          cGrid.push(row);
        }
        for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) {
          const A = cGrid[r][k], B = cGrid[r][k + 1], C = cGrid[r + 1][k + 1], D = cGrid[r + 1][k];
          pos.push(...A, ...B, ...C, ...A, ...C, ...D);
          const ua = u0 + (u1 - u0) * (k / COLS), ub = u0 + (u1 - u0) * ((k + 1) / COLS);
          const ya = (r / ROWS) * H, yb = ((r + 1) / ROWS) * H;
          uv.push(ua, ya, ub, ya, ub, yb, ua, ya, ub, yb, ua, yb);
          for (let m = 0; m < 6; m++) hh.push(H);
          const xa = -1 + 2 * (k / COLS), xb = -1 + 2 * ((k + 1) / COLS);
          xs.push(xa, xb, xb, xa, xb, xa);
        }
        // 凹口壁龛：比帘宽一圈、龛顶在**崖唇下方** NOTCH_UP×落差（负值，r362）——同样贴弯边。
        // 龛顶低于帘顶 ⇒ 可见的是一对「压到唇线下的暗拱肩」，不再是唇口外的一圈暗晕。
        const ins2 = (1 - NOTCH_W) / 2, yNT = yTop + NOTCH_UP * L, HN = yNT - yBot;
        const nGrid = [];
        for (let r = 0; r <= ROWS; r++) {
          const f = r / ROWS, s = (g + NOTCH_UP) + (sLo - g - NOTCH_UP) * f, y = yNT + (yBot - yNT) * f, om = 0.6 + f;
          const row = [];
          for (let k = 0; k <= COLS; k++) {
            const t = ins2 + (1 - 2 * ins2) * (k / COLS);
            const [x, z] = ePt(t, s > g ? g : s);   // 龛顶超出本格顶面 → 钉在本层边
            row.push([x + ox * om, y, z + oz * om]);
          }
          nGrid.push(row);
        }
        for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) {
          const A = nGrid[r][k], B = nGrid[r][k + 1], C = nGrid[r + 1][k + 1], D = nGrid[r + 1][k];
          npos.push(...A, ...B, ...C, ...A, ...C, ...D);
          const ua = k / COLS, ub = (k + 1) / COLS;
          const ya = (r / ROWS) * HN, yb = ((r + 1) / ROWS) * HN;
          nuv.push(ua, ya, ub, ya, ub, yb, ua, ya, ub, yb, ua, yb);
          for (let m = 0; m < 6; m++) nhh.push(HN);
          const xa = -1 + 2 * (k / COLS), xb = -1 + 2 * ((k + 1) / COLS);
          nxs.push(xa, xb, xb, xa, xb, xa);
        }
        // 白沫带：贴墙根顺边摊开（沿边 ±FOAM_ALONG·len，往海面一侧 FOAM_OUT·len）——沿弯边分段
        const FSEGS = 4, fy = yBot + 0.012;
        const fx = (cGrid[ROWS][0][0] + cGrid[ROWS][COLS][0]) / 2, fz = (cGrid[ROWS][0][2] + cGrid[ROWS][COLS][2]) / 2;
        for (let k = 0; k < FSEGS; k++) {
          const t0 = 0.5 - FOAM_ALONG + (2 * FOAM_ALONG) * (k / FSEGS), t1 = 0.5 - FOAM_ALONG + (2 * FOAM_ALONG) * ((k + 1) / FSEGS);
          const [e0x, e0z] = ePt(t0, sLo), [e1x, e1z] = ePt(t1, sLo);
          let ux = e1x - e0x, uz = e1z - e0z; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
          let nx = -uz, nz = ux;
          if (nx * ((e0x + e1x) / 2 - c.cx) + nz * ((e0z + e1z) / 2 - c.cz) < 0) { nx = -nx; nz = -nz; }
          const f0 = [e0x, fy, e0z], f1 = [e1x, fy, e1z];
          const f2 = [e1x + nx * FOAM_OUT * len, fy, e1z + nz * FOAM_OUT * len], f3 = [e0x + nx * FOAM_OUT * len, fy, e0z + nz * FOAM_OUT * len];
          fpos.push(...f0, ...f1, ...f2, ...f0, ...f2, ...f3);
          const va = -1 + 2 * (k / FSEGS), vb = -1 + 2 * ((k + 1) / FSEGS);
          fuv.push(va, 0, vb, 0, vb, 1, va, 0, vb, 1, va, 1);
        }
        n++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aH', new THREE.Float32BufferAttribute(hh, 1));
    g.setAttribute('aX', new THREE.Float32BufferAttribute(xs, 1));
    this.sheet.geometry.dispose(); this.sheet.geometry = g;
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.Float32BufferAttribute(npos, 3));
    ng.setAttribute('aUv', new THREE.Float32BufferAttribute(nuv, 2));
    ng.setAttribute('aH', new THREE.Float32BufferAttribute(nhh, 1));
    ng.setAttribute('aX', new THREE.Float32BufferAttribute(nxs, 1));
    this.notch.geometry.dispose(); this.notch.geometry = ng;
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
    f.setAttribute('aUv', new THREE.Float32BufferAttribute(fuv, 2));
    this.foam.geometry.dispose(); this.foam.geometry = f;
    this.count = n;
    return n;
  }
}
