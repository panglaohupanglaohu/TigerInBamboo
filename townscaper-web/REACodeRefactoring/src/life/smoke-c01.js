/**
 * 【已 native 化 · 第 74 轮标注】本文件的三条口径（大瓣 / 顶端断开 / 弥散薄雾）在第 63 轮就搬进了
 * `src/life/smoke.js` 本体（`setLobeStyle('big'|'fine')` / `setTopBreak()` / `setHaze()`），smoke.html
 * 也不再调用 `installSmokeShape()` —— 页面走的是 native 那一套。**本文件因此没有生产调用方**，
 * 只剩两个测试还拿它做「外挂近似 vs native」的对照：`tests/smoke-c01.mjs`、`tests/smoke-c01-probe.js`。
 * 保留（不删）原因：它是第 56 批唯一一份可复跑的近似实现记录，删了就没有对照基线。
 * 新代码请一律改 smoke.js 的 native API，不要再往这里加分支。
 *
 * 第 56 批 C01 · 1015142746372366336「drawing the effect in 2 passes …」原片逐帧实核后留下的三条缺口，
 * 作为 Smoke 的外挂层实现（不改 smoke.js 本体，旧行为不变；installSmokeShape(smoke).set({...}) 打开）：
 *
 *   bigLobes  原片柱身是 6–7 个「直径≈柱宽」的大瓣：每 3 片只留 2 片、留下的放大 1.32 倍 → 瓣更少更大
 *   detach    原片主柱顶端之后断开、另有一团独立烟：发射按 3.6s 周期留出 1.2s 空档（空档里出生的片不画），
 *             空档随烟上升 → 柱顶之上是一团与主柱分开的独立烟团
 *   haze      两柱之间的低对比弥散薄雾：每个较老的烟团再画一张 2.4 倍的软圆卡（alpha ≤ 0.13、无硬边），
 *             在两遍烟之前画（renderOrder 5），只把背景压暗一点点
 *
 * 做法：包一层 smoke.update —— 原 update 照旧写完实例矩阵后，按 drawOrder（serial）逐实例改缩放；薄雾是独立 InstancedMesh。
 *
 * 「先静后动」拆分后本文件是合成器：静层 smoke-c01-still.js（薄雾卡方片与着色器），
 * 动层 smoke-c01-motion.js（lobeFactor、aA、update 包装）。导出名与行为不变。
 */
import { buildSmokeShapeKit } from './smoke-c01-still.js';
import { lobeFactor, attachSmokeShape } from './smoke-c01-motion.js';

export { lobeFactor };

export function installSmokeShape(smoke) {
  if (smoke.shape) return smoke.shape;
  return attachSmokeShape(smoke, buildSmokeShapeKit());
}
