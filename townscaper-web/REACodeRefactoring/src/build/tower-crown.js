// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/towercrown.js → R src/build/tower-crown.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * towercrown.js — 塔顶的凸挑冠（corbel crown）+ 从檐口垂到地面的单股吊线
 *
 * ── 原文 ─────────────────────────────────────────────────────────────────
 *   1174406613031170049（2019-09-18）：
 *     "Today my good friend @podzimcore became the first outsider to take the new
 *      project for a spin. Behold the glorious monstrosity he constructed"
 *
 *   一句夸人的话，**没有任何实现描述**。但这段片子有个特殊性质，决定了能反解什么：
 *   它是**无光照的粘土渲染**（整体灰白、没有阴影、只有轮廓和 AO 晕），
 *   所以颜色、材质、光照全部无法量 —— 唯一可量的是**几何比例**。
 *   这反而是最干净的一类片子：没有光照污染，量到的长度就是模型长度。
 *
 * ── 帧实测（512², f012 = 2.259s，正交视角，纯灰模）──────────────────────
 *   2× 网格读坐标（grid_mon.png）：
 *     塔身宽         x 95 → 180          ⇒ **85 px**
 *     冠（cap）      x 78 → 195          ⇒ 每侧外挑 **17 px** = **0.20 × 塔宽**
 *     冠总高         y  45（顶）→ 100（挑檐底）  ⇒ **55 px** = **0.65 × 塔宽**
 *       其中上段小顶 y 45 → 62（**17 px**，0.20W，和外挑量巧合相同）
 *            挑檐块 y 62 → 100（**38 px**，0.45W）
 *     吊线            x ≈ 187（距塔右面 7 px），y 130 → 350  ⇒ 长 **220 px** = **2.6 × 塔宽**
 *                     线宽 **2 px** = **0.024 × 塔宽**（= 1/42，细到接近 1 像素抖动）
 *                     末端 y 335 → 350 有个 **5 px** 的小珠 = **0.06W**
 *     冠顶小凸起      沿顶边每 ~12 px 一个，高 ~4 px（**0.05W**）—— 是垛口不是装饰线
 *
 * ── 与已有模块的关系 ─────────────────────────────────────────────────────
 *   `src/italianwires.js` 画的是**楼与楼之间横拉的双股电线**（1px、轻微下垂、两头托架）。
 *   这里是**单股、垂直、从檐口一直垂到地面、末端带珠**，是垂挂件不是连接件。
 *   两者唯一共同点是"细线"。所以没复用，但下垂公式同源（都是抛物线近似）。
 */

export const MEASURED = {
  shaftW: 85,
  overhang: 17,        // 每侧
  overhangRatio: 0.20, // 17/85
  crownH: 55,
  crownRatio: 0.65,    // 55/85
  capSmallH: 17,       // 0.20W
  capBlockH: 38,       // 0.45W
  wireOffset: 7,       // 距塔面
  wireLen: 220,
  wireLenRatio: 2.6,   // 220/85
  wireW: 2,
  wireWRatio: 0.024,
  beadD: 5,
  beadRatio: 0.06,
  merlonPitch: 12,
  merlonH: 4,
};

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;

/**
 * 冠的剖面（从塔身顶往上）。返回由下到上的台阶，每级 {dw, dh, inset}
 * dw 是这一级相对塔宽的一半增量（正=外挑），dh 是这一级高度。
 *
 * 帧里的读法：塔身顶 → 先向外出挑 17px 到挑檐底 → 挑檐块高 38 →
 * 再收进一点 → 小顶高 17 → 顶面上有一圈小垛口。
 * 也就是**外挑一次、收一次、再挑一次**，不是一根直锥。
 */
export function crownProfile(shaftW = MEASURED.shaftW) {
  const o = shaftW * MEASURED.overhangRatio;      // 17
  const b1 = shaftW * 0.45;                        // 38 挑檐块
  const b2 = shaftW * 0.20;                        // 17 小顶
  return [
    { name: 'eave', dw: o, dh: shaftW * 0.06, inset: 0 },        // 挑檐唇（很薄）
    { name: 'block', dw: o * 0.92, dh: b1 - shaftW * 0.06, inset: 0 },
    { name: 'step', dw: o * 0.45, dh: b2 * 0.45, inset: 0 },     // 收进
    { name: 'top', dw: o * 0.30, dh: b2 * 0.55, inset: 0 },
  ];
}

/** 冠顶垛口：沿顶边均分，间距 12px，高 4px */
export function merlons(topW, pitch = MEASURED.merlonPitch, mh = MEASURED.merlonH) {
  const n = Math.max(2, Math.round(topW / pitch));
  const out = [];
  const step = topW / n;
  for (let i = 0; i < n; i++) {
    const cx = -topW / 2 + step * (i + 0.5);
    out.push({ cx, w: step * 0.45, h: mh });
  }
  return out;
}

/**
 * 吊线：从檐口 (0,0) 垂到 y=len，末端带珠。
 * 帧里这条线**几乎笔直**（两帧叠看不出弯），所以下垂量取极小 —— 实物应该是绷着的
 * 或很短的绳；本实现给 droop 默认 0，只在 sway 时摆。
 * sway(t) 是整体绕挂点的角度摆动，振幅 1.2°（帧里 f012 与 f004 对比，末端横移 ≤ 3px
 * / 220px ≈ 0.78°，取 1.2° 留一点余量）。
 */
export function wirePoints(len = MEASURED.wireLen, n = 12, { droop = 0, sway = 0, phase = 0, t = 0 } = {}) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const y = s * len;
    const sag = droop * s * (1 - s) * 4;                 // 抛物线，两端为 0
    const ang = sway * Math.sin(t * 1.7 + phase) * s;    // 越往下摆越大
    pts.push([Math.sin(ang) * y + sag * 0.15, y]);
  }
  return pts;
}

/**
 * 画一座带冠的塔。unlit=true 时按片子的粘土渲染（无明暗，只有轮廓 + 边缘 AO 晕）。
 * 返回 { crownH, overhang, wireLenPx } 供 lab 对账。
 */
export function drawTower(ctx, opts = {}) {
  const {
    x = 0, y = 0, shaftW = 120, shaftH = 300,
    unlit = true, showWire = true, showMerlons = true,
    wireT = 0, wireSway = 1.2 * Math.PI / 180, seed = 3,
  } = opts;
  const M = MEASURED;
  const k = shaftW / M.shaftW;                 // 比例因子：帧里 85px → 现在 shaftW
  const clay = [232, 230, 226];
  const clayDark = [198, 196, 192];

  const body = (fill) => { ctx.fillStyle = fill; };

  // 塔身（正面 + 侧面各一条，模拟正交下的两个可见面）
  const sw = 26 * k;
  body(`rgb(${clay[0]},${clay[1]},${clay[2]})`);
  ctx.fillRect(x - shaftW / 2, y - shaftH, shaftW, shaftH);
  if (!unlit) {
    body(`rgb(${clayDark[0]},${clayDark[1]},${clayDark[2]})`);
    ctx.fillRect(x + shaftW / 2 - sw, y - shaftH, sw, shaftH);
  }

  // 冠：逐级台阶
  let cy = y - shaftH, cw = shaftW;
  const steps = crownProfile(M.shaftW);
  for (const s of steps) {
    const nw = cw + s.dw * 2 * k;
    const nh = s.dh * k;
    body(`rgb(${clay[0]},${clay[1]},${clay[2]})`);
    ctx.fillRect(x - nw / 2, cy - nh, nw, nh);
    // 挑檐外沿的一条暗线（片子上的 AO 晕）
    ctx.fillStyle = 'rgba(150,148,144,0.45)';
    ctx.fillRect(x - nw / 2, cy - nh, nw, Math.max(1, 1.2 * k));
    cy -= nh; cw = nw;
  }
  // 垛口
  if (showMerlons) {
    for (const m of merlons(cw, M.merlonPitch * k, M.merlonH * k)) {
      body(`rgb(${clay[0]},${clay[1]},${clay[2]})`);
      ctx.fillRect(x + m.cx - m.w / 2, cy - m.h, m.w, m.h);
    }
  }

  // 吊线
  let wireLenPx = 0;
  if (showWire) {
    const len = M.wireLen * k;
    wireLenPx = len;
    const ax = x + shaftW / 2 + M.wireOffset * k;
    const ay = y - shaftH + 5 * k;
    const pts = wirePoints(len, 14, { droop: 0, sway: wireSway, phase: seed, t: wireT });
    ctx.strokeStyle = 'rgba(226,224,220,0.95)';
    ctx.lineWidth = Math.max(1, M.wireW * k);
    ctx.beginPath();
    pts.forEach(([px, py], i) => i ? ctx.lineTo(ax + px, ay + py) : ctx.moveTo(ax + px, ay + py));
    ctx.stroke();
    // 末端小珠
    const [ex, ey] = pts[pts.length - 1];
    ctx.fillStyle = 'rgba(214,212,206,1)';
    ctx.beginPath();
    ctx.arc(ax + ex, ay + ey, Math.max(1.5, M.beadD * k / 2), 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    crownH: steps.reduce((s, v) => s + v.dh, 0) * k,
    overhang: steps[0].dw * k,
    overhangRatio: +(steps[0].dw / (shaftW / 2) * 2 / 2 / (shaftW / 2) * (shaftW / 2) / (shaftW / 2)).toFixed(3),
    wireLenPx,
    wireLenRatio: +(wireLenPx / shaftW).toFixed(2),
  };
}
