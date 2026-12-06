// 先静后动（r65）：系统工坊执行一条路径 / 一组能力时，先应用静态能力（地形 / 建筑 / 构图 / 配色 / 光照 / 材质），
// 再应用动态能力（浪 / 云 / 单位 / 粒子 / 镜头 / 生长）。阶段取自 catalog/learning-pipeline.json 的 caps[].phase
// （由 build-learning-pipeline 用重构代码与能力文字算出）；表里没有的能力按名称 / 说明文字现场判定，同口径。
import { capabilityPhase, orderStillFirst } from '../../../townscaper-web/REACodeRefactoring/src/core/still-motion.js';

export function phaseIndex(model) {
  return new Map((model?.caps || []).map((c) => [c.id, c.phase]));
}

export function phaseOfStep(step, index = new Map()) {
  return index.get(step?.id) || capabilityPhase({ name: step?.name || '', does: step?.does || step?.contract || '' }).phase;
}

/** 稳定排序：静在前、动在后，同层保持原顺序；返回新数组和每步的阶段。 */
export function stillFirstSteps(steps, index = new Map()) {
  const list = [...(steps || [])];
  const phase = new Map(list.map((s) => [s, phaseOfStep(s, index)]));
  const ordered = orderStillFirst(list, (s) => phase.get(s));
  return { steps: ordered, phases: ordered.map((s) => phase.get(s)), moved: ordered.some((s, i) => s !== list[i]) };
}

let cached = null;
/** 浏览器里懒加载一次学习管线的阶段表；拿不到时回退到文字判定。 */
export function loadPhaseIndex(url = new URL('./catalog/learning-pipeline.json', import.meta.url)) {
  if (!cached) cached = fetch(url).then((r) => (r.ok ? r.json() : null)).then(phaseIndex).catch(() => new Map());
  return cached;
}
