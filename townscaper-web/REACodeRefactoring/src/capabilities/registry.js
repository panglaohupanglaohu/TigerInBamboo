/**
 * registry.js — 能力库入口（纯数据：Worker / Node / 浏览器都能 import）。
 *
 * 能力 = 踏踏实实的代码。每个能力：
 *   meta     id、所属场景层、名字、做什么、来源视频 ID、能作用的物件、关键词、参数
 *   match    (world, ctx, params) → 能作用的物件列表 [{ id, cells, focus, score, reason }]
 *   run      (world, { targets, params, ctx }) → { applied }（只有"改体素"的能力有）
 * kind2：'geometry' 改体素（在副本上执行，走验证）；'layer' 只加显示层（layers.js，主线程）。
 *
 * 新学到的能力：写一个模块、导出上面三样，在下面登记，工坊扫描时就能发现并匹配到场景物件。
 */
import { arch, overhang, seastack, tunnel, ledge } from './terrain.js';
import { lighthouse, assembly } from './build.js';
import { LAYER_CAPS } from './layers-meta.js';
import { pickSpread } from './ops.js';
import { CAPS as R57_COMBAT } from './r57-combat.js';
import { CAPS as R57_WATER } from './r57-water.js';
import { CAPS as R57_BUILD } from './r57-build.js';
import { CAPS as R57_LINES } from './r57-lines.js';
import { CAPS as R57_GRID } from './r57-grid.js';
import { CAPS as R57_PARTIAL } from './r57-partial.js';
import { CAPS as R58_C1 } from './r58-c1.js';
import { CAPS as R58_C2 } from './r58-c2.js';
import { CAPS as R58_C3 } from './r58-c3.js';
import { CAPS as R58_APPROXA } from './r58-approxa.js';
import { CAPS as R58_APPROXB } from './r58-approxb.js';
import { CAPS as R58_NAV } from './r58-nav.js';
import { CAPS as R58_TERRA } from './r58-terra.js';
import { CAPS as R61 } from './r61.js';
import { CAPS as R62 } from './r62.js';
import { CAPS as P4B } from './p4b.js';
import { CAPS as P4C } from './p4c.js';
import { CAPS as P4A } from './p4a.js';
import { CAPS as P5B } from './p5b.js';
import { CAPS as P5A } from './p5a.js';

export const REGISTRY_VERSION = 1;
export const CAPABILITIES = [arch, overhang, seastack, tunnel, ledge, lighthouse, assembly, ...LAYER_CAPS,
  ...R57_COMBAT, ...R57_WATER, ...R57_BUILD, ...R57_LINES, ...R57_GRID, ...R57_PARTIAL,
  ...R58_C1, ...R58_C2, ...R58_C3, ...R58_APPROXA, ...R58_APPROXB, ...R58_NAV, ...R58_TERRA, ...R61, ...R62, ...P4A, ...P4B, ...P4C, ...P5A, ...P5B];
/** 参数简写（`{ count: 14 }` / `{ preset: 'clay' }` / `{ size: { default: '4×5×4' } }`）统一成执行引擎的 schema：
 * 数 → number（min 0、上限 4 倍、整数步 1）；字符串 → choice（已知选项表，否则只有默认值）。只改描述，不改各能力的取值。 */
const CHOICES = { preset: ['clay', 'moss'], mode: ['albedo', 'shaded', 'light', 'aomesh'] };
export function normalizeParam(key, p) {
  if (typeof p === 'number') return Number.isInteger(p) ? { type: 'int', default: p, min: 0, max: Math.max(1, p * 4), step: 1 } : { type: 'number', default: p, min: 0, max: Math.max(1, p * 4) };
  if (typeof p === 'string') return { type: 'choice', default: p, options: CHOICES[key]?.includes(p) ? CHOICES[key] : [p] };
  if (typeof p === 'boolean') return { type: 'bool', default: p };
  if (p && typeof p === 'object' && !p.type && typeof p.default === 'string') return { ...p, type: 'choice', options: p.options ?? [p.default] };
  return p;
}
for (const c of CAPABILITIES) if (c.meta.params) c.meta.params = Object.fromEntries(Object.entries(c.meta.params).map(([k, p]) => [k, normalizeParam(k, p)]));
const byId = new Map(CAPABILITIES.map((c) => [c.meta.id, c]));
export const getCapability = (id) => byId.get(id);

/** 只读描述（给工坊 UI）：不含函数，可 JSON 化 */
/** 能在管线里执行：有 run（改体素），或是带 layer3d 的显示层。其余（默认已在共享渲染路径 / lab 页 / 编辑器能力）只登记，供扫描、Router、学习工坊检索。 */
export const isExecutable = (cap) => typeof cap.run === 'function' || (cap.meta.kind2 === 'layer' && !!cap.meta.layer3d);

/** 只读描述（给工坊 UI）：不含函数，可 JSON 化 */
export function describeCapabilities() {
  return CAPABILITIES.map((cap) => ({ ...cap.meta, params: cap.meta.params || {}, executable: isExecutable(cap) }));
}

const defaults = (meta, params = {}) => Object.fromEntries(Object.entries(meta.params || {}).map(([k, p]) => [k,
  typeof p.default === 'number' ? Math.max(p.min ?? -Infinity, Math.min(p.max ?? Infinity, params[k] ?? p.default))
    : (params[k] ?? p.default)]));

/**
 * 场景扫描：每个能力在当前 World 上能作用到哪些物件。
 * focusCells：用户选中的格子（选中物件时传入）——只保留碰到这些格子的匹配。
 */
export function matchAll(world, ctx = {}, { focusCells = null, limit = 12 } = {}) {
  const focus = focusCells ? new Set(focusCells) : null;
  return CAPABILITIES.map((cap) => {
    let rows = [];
    try { rows = cap.match(world, ctx, defaults(cap.meta)); } catch (e) { return { id: cap.meta.id, error: e.message, count: 0, targets: [] }; }
    if (focus) rows = rows.filter((r) => r.cells.some((c) => focus.has(c)) || focus.has(r.focus) || (r.ends || []).some((c) => focus.has(c)));
    rows.sort((a, b) => b.score - a.score);
    return { id: cap.meta.id, count: rows.length, targets: rows.slice(0, limit) };
  });
}

/**
 * 执行计划：steps = [{ id, params, targets? }]，按顺序在同一个 World 副本上跑。
 * 没给 targets 时由能力自己匹配，按分数挑 params.count 个、彼此隔开。
 */
export function runPlan(world, steps, ctx = {}, { focusCells = null } = {}) {
  const report = [];
  for (const step of steps) {
    const cap = byId.get(step.id);
    if (!cap) { report.push({ id: step.id, status: 'error', error: '能力库里没有这个能力' }); continue; }
    const params = defaults(cap.meta, step.params);
    if (!cap.run) { report.push({ id: step.id, status: 'layer', layer3d: cap.meta.layer3d, params }); continue; }
    let targets = step.targets;
    if (!targets) {
      let rows = cap.match(world, ctx, params);
      if (focusCells) { const f = new Set(focusCells); rows = rows.filter((r) => r.cells.some((c) => f.has(c)) || f.has(r.focus) || (r.ends || []).some((c) => f.has(c))); }
      targets = pickSpread(rows, world.grid.cells, params.count ?? 1);
    }
    const t0 = Date.now();
    const out = cap.run(world, { targets, params, ctx });
    report.push({ id: step.id, status: out.applied.length ? 'applied' : 'no-target', applied: out.applied, tried: targets.length, ms: Date.now() - t0, params, layer3d: cap.meta.layer3d,
      reasons: targets.filter((t) => out.applied.includes(t.id)).map((t) => t.reason), focus: targets.filter((t) => out.applied.includes(t.id)).map((t) => t.focus) });
  }
  return report;
}

/**
 * Router：把改造方向（文字）+ 选中物件 映射成计划。确定性规则：关键词命中 + 场景里确实有可作用的物件。
 * 返回 [{ id, score, why, matches }]，由用户在工坊里勾选 / 调整后再执行。
 */
export function routeGoal(goal, matches, { selected = [] } = {}) {
  const text = String(goal || '').toLowerCase();
  const out = [];
  for (const cap of CAPABILITIES) {
    const m = matches.find((x) => x.id === cap.meta.id);
    if (!m || !m.count) continue;
    const hits = cap.meta.keywords.filter((k) => text.includes(k.toLowerCase()));
    const pinned = selected.includes(cap.meta.id);
    if (!hits.length && !pinned) continue;
    out.push({ id: cap.meta.id, score: hits.length * 2 + (pinned ? 5 : 0) + Math.min(1, m.count / 10), why: pinned ? '已在管线中启用' : '改造方向提到「' + hits.join('、') + '」', matches: m.count });
  }
  return out.sort((a, b) => b.score - a.score);
}
