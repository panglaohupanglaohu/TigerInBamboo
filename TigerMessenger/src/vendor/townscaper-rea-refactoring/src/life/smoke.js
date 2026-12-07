/**
 * smoke.js — 浓烟（Bad North：着火的房子冒的黑烟）。
 *
 * 依据（四段连着的视频，同一个效果）：
 *   1015140880666300416 "Smoke effect. A full billowy base tied together by a crisp outline seamlessly transitioned to
 *     a blurry fade"   画面：着火的小屋冒出一股黑烟，底部翻滚饱满、外面一圈清楚的轮廓，往上越来越虚、被风吹斜。
 *   1015142746372366336 "drawing the effect in 2 passes. The first pass is black, and has a full alpha near the base.
 *     The second pass is lighter, more transparent towards the base, and has its cutoff pulled in 1 pixel
 *     (creating the crisp outline)"
 *   1015149712469524480 "I only sample my noise texture once per quad, but I scroll the UVs randomly forward or backward
 *     along the flow of the smoke"   画面：棋盘格调试贴图——每块的格子在沿烟的方向前后滑动。
 *   1015151731804721152 "I change the mip level of the noise texture throughout the smoke trail … crisp at the base to
 *     blurry at the tip"   画面：一块块方片，越往上贴图越糊。
 *
 * 实现：每个烟团是一张朝镜头的方片（InstancedMesh），属性 aAge（0 底 … 1 顶）、aSeed、aDir（UV 前 / 后滚）。
 *   形状 = 圆形衰减 × 噪声贴图（每个片元/每遍一次纹理指令，UV 沿流向滚），alpha 阈值化成硬边；
 *   噪声采样的 mip 偏移 = aAge × 4（越往上越糊）；阈值也随 aAge 变软 → "清楚 → 虚"。
 *   两遍：第一遍黑色、底部 alpha 满；第二遍浅灰、底部更透明、阈值往里收一个像素（fwidth）→ 黑色描边。
 *
 * 轮廓凹凸（第 55 轮补）：原片烟柱上边缘是 10–13 个各自鼓出的圆弧瓣，瓣间有凹陷缺口，
 *   不是一条光滑带。两条来源：① 每个烟团的噪声采样尺度按 seed 取 0.30–0.75（一卡只剩 1–2 个大瓣，
 *   边缘是圆滑的弧而不是细绒）；② 同一火源拆成 3 个错相子发射点，每 0.40s 成簇吐 3 片
 *   → 烟柱沿程自然分组，每组一团、组间留缝。关闭 lobes 回到「0.05s 单片、共用 UV 0.55」的旧观感。
 *
 * 第 63 轮（原尺寸 3 倍裁切 frame-0150 复核，纠正第 60 轮的「9 个偏小偏密」口径）：
 *   原片柱身是 **6–7 个直径≈柱宽的大圆瓣**，瓣与瓣之间只有浅浅一道缝，不是一串小点。
 *   本仓 `fine` 口径是「每 0.15s 一片 × 2 错相子发射点」→ 柱高 2.6 单位里塞 26 张卡，
 *   噪声尺度 0.30–0.75 只够 1–2 个小瓣 → 读起来是细绒。`big` 口径把发射间隔放到 0.36s、
 *   子发射点合 1、噪声尺度收到 0.12–0.30、尺寸离散度拉到 0.86–1.52 → 柱高只剩 9–11 张卡，
 *   每张卡 1 个大瓣，瓣径≈柱宽。两条口径都保留，靠 `setLobeStyle('fine'|'big')` 切换。
 *   ② 原片主柱顶端是**断开**的：柱身到某一高度就没了，上面另有一团独立的深色烟。
 *   机制是「分组发射」——每组 0.62s 吐 2–3 片、组间 0.16s 静默；静默窗在高度上留下一段真空，
 *   最上面那一组于是和柱身脱开成独立顶团（`setTopBreak(true)`，默认关）。
 *   ③ 两柱之间还有一层**低对比、完全模糊**的弥散薄雾，贴地 0.3–1.4 单位、横向铺 8–14 单位、
 *   alpha 只有 0.05–0.12、边缘没有描边（`setHaze(true)`，默认关）。
 *
 * 「先静后动」拆分后本文件是合成器：静层 smoke-still.js（口径表、噪声 / 棋盘贴图、方片、薄雾布局），
 * 动层 smoke-motion.js（uTime 着色器、逐实例属性、发射推进、爆燃 / 火光 / 分层读数、薄雾重铺）。
 * 导出名、实例字段、random 抽签顺序与行为不变；开关类方法仍在本类上。
 */

import { FIRE_COUPLING } from './fire-coupling.js';
import { HAZE_STYLE, CROWN_STYLE, LOBE_STYLE, buildSmokeKit } from './smoke-still.js';
import { attachSmokeCards, attachSmokeHaze, refreshHaze, burstPuff, fireAt, tierStats, advanceSmoke } from './smoke-motion.js';

export { HAZE_STYLE, CROWN_STYLE };

export class Smoke {
  constructor({ scene, uTime, random = Math.random, lobes = true }) {
    this.random = random; this.serial = 0;
    this.uTime = uTime;
    this.sources = [];
    this.lobes = lobes;
    const kit = buildSmokeKit();
    attachSmokeCards(this, kit, scene, uTime, lobes);
    this.setSolidBase(true);
    // 第 63 轮：瓣尺度 / 顶端断开 / 贴地薄雾三条口径，默认全关（= 第 62 轮及以前的观感，回归不动）
    this.lobeStyle = 'fine';
    this.topBreak = false;
    this.crownOn = true;
    this.crownCount = 0;
    this.clock = 0;
    attachSmokeHaze(this, kit, scene);
    this.p = []; this.acc = 0;
  }

  set debugChecker(on) { this.setDebug(on ? 'checker' : 'off'); }
  setDebug(mode = 'off') {
    const value = { off: 0, checker: 1, noise: 2, cards: 3 }[mode];
    if (value === undefined) throw new RangeError('Unknown smoke debug mode');
    this.back.material.uniforms.uDebug.value = this.front.material.uniforms.uDebug.value = value;
  }
  setSampling({ scroll = true, mip = true } = {}) {
    this.back.material.uniforms.uScroll.value = scroll ? 1 : 0;
    this.back.material.uniforms.uMip.value = mip ? 1 : 0;
  }

  setPasses({ back = true, front = true } = {}) { this.back.visible = back; this.front.visible = front; }
  // 轮廓凹凸开关（第 55 轮）：关掉即回到「0.05s 单片、共用 UV 0.55」的旧观感，供对照与回归
  setLobes(on = true) {
    this.lobes = !!on;
    this.back.material.uniforms.uLobe.value = this.front.material.uniforms.uLobe.value = this.lobes ? 1 : 0;
    for (const s of this.sources) s.em = null;
  }
  clear() { this.p.length = 0; this.acc = 0; this.back.count = this.front.count = 0; }
  // 实心根部（第 59 轮）：原片根部是一整块近不透光的团，新生儿就有半个烟团大，
  // 相邻片互相压住 → 剪影闭合、没有透底的缝。关掉回到旧口径（新生儿 0.11、age 0.55 起淡）。
  setSolidBase(on = true) {
    this.solidBase = !!on;
    this.core = this.solidBase ? 0.76 : 0.55;
    this.back.material.uniforms.uCore.value = this.front.material.uniforms.uCore.value = this.core;
  }
  /* 贴地弥散薄雾（第 63 轮）：原片两根烟柱之间的低空有一层「完全模糊、低对比、无描边」的雾，
   *  横向能铺到 8–14 单位，纵向只有 0.8–1.6 单位。做法是 8 张大而扁的朝镜头方片，
   *  软径向衰减 × 极低 alpha（0.05–0.12），不做阈值化所以永远不会有硬边（和烟的 2 遍描边相反）。
   *  它自己的组、自己的 renderOrder（5，在所有烟之下），开关独立。（建层在 smoke-motion.js 的 attachSmokeHaze）*/
  /** 开关薄雾层；每帧按 sources 重新铺片（源变了才重铺）。 */
  setHaze(on = true) {
    this.hazeOn = !!on;
    this.haze.visible = this.hazeOn;
    this.haze.material.uniforms.uOpacity.value = this.hazeOn ? 1 : 0;
    if (this.hazeOn) refreshHaze(this);
    return this.hazeOn;
  }
  /** 瓣尺度口径（第 63 轮）：'fine' 旧的细绒；'big' 原片的大圆瓣（每卡 1 瓣、瓣径≈柱宽）。 */
  setLobeStyle(style = 'fine') {
    if (!LOBE_STYLE[style]) throw new RangeError('Unknown smoke lobe style');
    this.lobeStyle = style;
    const st = LOBE_STYLE[style];
    this.style = st;
    for (const s of this.sources) s.em = null;   // 换口径要重排子发射点
    return st;
  }
  /** 顶端断开（第 63 轮）：分组发射，每组 0.62s 吐片、组间 0.16s 静默 → 高度上留真空，
   *  最上一组与柱身脱开成独立顶团（原片 frame-0150 上沿那条缝）。 */
  setTopBreak(on = true) { this.topBreak = !!on; for (const s of this.sources) s.em = null; return this.topBreak; }
  /** 顶团与柱身的差异（第 64 轮）：断口后复起的那一组更大 24%、边界更清楚、散得更晚、也更暗。
   *  关掉就回到「顶团只是位置脱开、外观与柱身一样」的第 63 轮观感（对照与回归用）。 */
  setCrown(on = true) {
    this.crownOn = !!on;
    if (!this.crownOn) for (const p of this.p) p.crown = 0;
    return this.crownOn;
  }
  /** 火光 × 烟体积耦合开关（第 89 轮，837027901853810688）。
   *  原片里「火」和「烟」是两条不同步的曲线：爆燃当刻火光最亮，0.18s 掉到 58%、0.39s 掉到 23%；
   *  而烟的体积在前 0.18s 就涨到 1.49×线性（面积 2.3×），之后**不回落**。
   *  所以耦合的方向是「火光当触发器、烟体积做积分」——火灭了烟还粗着，不是跟着火光一起缩。
   *  曲线本身在 `fire-coupling.js`（纯函数，`tests/fire-coupling.mjs` 按实测点零容差断言）。 */
  setFireCoupling(on = true) {
    this.fireOn = !!on;
    if (!this.fireOn) {
      for (const s of this.sources) { s.fireT = null; s.fireSize = 1; }
      for (const p of this.p) p.fm = 1;
    }
    return this.fireOn;
  }
  /** 点火：源 i 从此刻起计时。strength 只缩放光强（不缩放烟体积，体积按实测曲线走）。
   *  源还没铺（sources 为空）时返回 null —— 别静默吞掉，调用方要能判断没点着。 */
  ignite(i = 0, strength = 1) {
    const s = this.sources[i];
    if (!s) return null;
    if (!Number.isFinite(strength) || strength < 0) throw new RangeError('Invalid fire strength');
    this.fireOn = true;
    s.fireT = 0; s.fireStrength = strength; s.fireSize = 1;
    burstPuff(this, s);            // 第 90 轮：爆燃当刻另吐一团新烟（不是柱身变粗）
    return this.fireAt(i);
  }
  /** 爆燃团参数（第 90 轮）。默认取 FIRE_COUPLING.burst；count=0 即关掉这团烟（回到第 89 轮的纯柱身版）。 */
  setFireBurst(cfg = null) {
    this.fireBurst = { ...FIRE_COUPLING.burst, ...(cfg || {}) };
    return this.fireBurst;
  }
  /** 当前火光/体积倍率（不推进时间，纯读）。 */
  fireAt(i = 0) { return fireAt(this, i); }
  /** 爆燃分层读数（第 162 轮）：只读已有 burst 卡片的各层高度区间 / 卡数 / 组间净空，不改渲染状态。 */
  tierStats() { return tierStats(this); }
  dispose() { this.group.parent?.remove(this.group); this.back.geometry.dispose(); this.back.material.uniforms.uNoise.value.dispose(); this.checkerTexture.dispose(); this.back.material.dispose(); this.front.material.dispose(); this.hazeGroup?.parent?.remove(this.hazeGroup); this.haze?.geometry.dispose(); this.haze?.material.dispose(); this.smokeKit.card.dispose(); this.smokeKit.hazeCard.dispose(); this.clear(); }


  update(dt = 0, wind, camera = null) { advanceSmoke(this, dt, wind, camera); }
}
