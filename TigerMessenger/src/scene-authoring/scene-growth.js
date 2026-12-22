// Learned recipes are compositions, not new implementations or maturity evidence.
import { createWorkerEngine } from '../pipeline-engine/worker-adapters.js';
import { engineHash, executionContext, validateEngineOutput } from '../pipeline-engine/PipeLineEngine.js';
import { FOCUS_LAYERS } from '../system-workshop/layer-focus.js?v=focus-r1';
import { RELIEF_SCENE_IDS } from '../system-workshop/relief/panel-model.js';

export const BUILDING_SCENES = ['citadel', 'crystal'];
export const GROWTH_LAYERS = { gscene: '材质色彩', object: '物件布局', lightlife: '光影与生命', relief: '地貌', building: '建筑' };
const MODEL = 'Glimmer-1.5';
const generated = new WeakMap();
const verifiedRuns = new WeakMap();
const requireThat = (ok, reason) => { if (!ok) throw Error(reason); };

// A layer is eligible for scanning; the scene-specific scan still has to find targets.
export function layersFor({ id, edit, plugin }) {
  if (id === 'morris-lake' && edit === 'workbench') return ['object', 'voxel', 'planet'];
  if (plugin !== 'generic' || edit === 'view') return [];
  const layers = ['gscene', 'lightlife', 'object', 'planet'];
  for (const [layer, rule] of Object.entries(FOCUS_LAYERS)) if (rule.scenes.includes(id)) layers.push(layer);
  if (BUILDING_SCENES.includes(id)) layers.push('building');
  if (RELIEF_SCENE_IDS.includes(id)) layers.push('relief');
  if (id === 'apostles') layers.push('apostles-terrain');
  return layers;
}

// Preserve the full table for independent contrast/brightness checks. Only the most
// frequently used, unlocked materials fit into gscene.style.preview's 500-slot budget.
export function scopeMaterials(rows) {
  const ranked = rows.filter(m => !m.locked).sort((a,b) => b.uses - a.uses || a.id.localeCompare(b.id));
  if (ranked.length <= 500) return rows;
  const selected = new Set(ranked.slice(0,500));
  return rows.map(m => selected.has(m) ? m : { ...m, locked: true });
}

const reliefReady = (site, scene) => site && site.ok !== false && site.scene === scene.id && site.source === 'probe' &&
  Number.isInteger(site.n) && site.n >= 8 && Array.isArray(site.h) && site.h.length === site.n * site.n &&
  Array.isArray(site.cls) && site.cls.length === site.h.length;
const buildingReady = (site, scene) => site && site.ok !== false && site.source === 'probe' && site.scene?.id === scene.id &&
  (site.terrain === 'original' || site.terrain === 'mountain-candidate') && site.field &&
  Number.isInteger(site.field.n) && site.field.n >= 8 && Array.isArray(site.field.h) && site.field.h.length === site.field.n * site.field.n &&
  Array.isArray(site.field.cls) && site.field.cls.length === site.field.h.length;

export async function scanGrowth(scene, layer, input, model, experience = {}) {
  requireThat(Object.hasOwn(GROWTH_LAYERS, layer) && layersFor(scene).includes(layer), '场景不支持此学习层');
  if (layer === 'lightlife') requireThat(input?.scene?.id === scene.id && input.source === 'probe', '实景采样不匹配');
  else if (layer === 'relief') requireThat(reliefReady(input, scene), '实景没有地貌采样');
  else if (layer === 'building') requireThat(buildingReady(input, scene), '实景没有建筑采样');
  else requireThat(Array.isArray(input) && input.length, '实景没有采样目标');
  if (layer === 'gscene') input = scopeMaterials(input);
  const engine = await createWorkerEngine(layer === 'gscene' ? 'materials' : layer);
  const context = executionContext(layer === 'gscene' ? 'scene' : layer, scene.id);
  const scan = await engine.scan(input, { context });
  const stats = layer === 'gscene' ? { materials: input.length, editable: input.filter(m => !m.locked).length, distinctColors: new Set(input.map(m => m.color)).size,
    mainColors: [...input].sort((a,b) => b.uses - a.uses).slice(0,6).map(m => m.color) }
    : layer === 'object' ? { objects: input.length, locked: input.filter(r => r.locked).length }
    : layer === 'relief' ? { cells: input.n * input.n, land: input.h.filter(v => Number.isFinite(v) && v > 0).length,
      protected: input.cls.filter(Boolean).length }
    : layer === 'building' ? { cells: input.field.n * input.field.n, terrain: input.terrain,
      protected: input.field.cls.filter(c => c === 1).length, rail: input.field.cls.filter(c => c === 2).length }
    : { grid: input.n, plants: Object.keys(input.flora || {}).length };
  const allowed = [];
  for (const cap of scan.capabilities) {
    const match = scan.matches.find(m => m.id === cap.id);
    const ref = model.caps.find(c => c.layer === layer && c.id === cap.id);
    if (!ref || !(match?.count > 0) || match.error) continue;
    const exp = experience[cap.id];
    const params = {};
    for (const [key, spec] of Object.entries(cap.params || {})) {
      if (Number.isFinite(spec.min) && Number.isFinite(spec.max)) {
        params[key] = { min: spec.min, max: spec.max, step: spec.step, default: spec.default };
      }
    }
    if (layer === 'gscene' && stats.distinctColors === 1 && !['scene.tone','scene.style-pack'].includes(cap.id)) continue;
    allowed.push({ id: cap.id, name: ref.name, line: ref.line, targets: match.count, params,
      requires: cap.requires || [], runs: exp?.runs || 0, failures: exp?.failed || 0 });
  }
  requireThat(allowed.length, '此场景没有可学习的作用目标（已排除锁定项）');
  allowed.sort((a,b) => b.failures - a.failures || a.runs - b.runs);
  return { scene, layer, engine, context, input, stats, allowed, inputHash: await engineHash(input), catalogHash: scan.engine.catalogHash };
}

const record = v => v && typeof v === 'object' && !Array.isArray(v);
const only = (v, keys) => record(v) && Object.keys(v).every(k => keys.includes(k));
export function validateRecipe(scan, recipe) {
  requireThat(only(recipe, ['name','steps']) && typeof recipe.name === 'string' && recipe.name.trim() && recipe.name.length <= 48,
    '只接受 name、steps 学习配方');
  requireThat(Array.isArray(recipe.steps) && recipe.steps.length >= 1 && recipe.steps.length <= 3, '配方须为 1–3 步');
  const seen = new Set();
  for (const step of recipe.steps) {
    const cap = scan.allowed.find(c => c.id === step?.id);
    requireThat(only(step, ['id','params']) && cap && !seen.has(step.id) && record(step.params), '能力无目标、重复或格式错误');
    requireThat(cap.requires.every(id => seen.has(id)), `缺少 ${cap.id} 的前置步骤`);
    for (const [k,v] of Object.entries(step.params)) {
      requireThat(Object.hasOwn(cap.params, k), `参数未开放：${k}`);
      const {min, max, step} = cap.params[k];
      requireThat(Number.isFinite(v) && v >= min && v <= max && (step !== 1 || Number.isInteger(v)), `${k} 须为 ${min} 至 ${max} 的数字`);
    }
    seen.add(cap.id);
  }
  return recipe;
}

// /api/llm/status reports configuration only. Never fall back to a remote provider
// or the engineering gateway with its unrelated place/animate instructions.
export async function generateRecipe(scan, goal, history, send = fetch) {
  if (globalThis.location) requireThat(['localhost','127.0.0.1','[::1]'].includes(location.hostname), '仅本机可用 Glimmer-1.5');
  const options = { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(90000) };
  const status = await send('/api/llm/status', options);
  const local = status.ok && await status.json();
  requireThat(local.available && local.model === MODEL && /^http:\/\/(127\.0\.0\.1|localhost):8081(\/v1)?$/.test(local.provider), '未配置本机直连 Glimmer-1.5（8081）');
  const feedback = history.slice(0,3).map(({ recipe, status, evidence }) =>
    ({ steps: recipe.steps, status, issue: evidence?.issue }));
  const first = scan.allowed.find(c => !c.requires.length && Object.keys(c.params).length) || scan.allowed[0];
  const example = { name: '配方名', steps: [{ id: first.id, params: Object.fromEntries(Object.entries(first.params).map(([k,p]) => [k,p.default])) }] };
  const messages = [
    { role: 'system', content: `You are a strict JSON API. Return ONLY one compact JSON object, no markdown, no commentary. Choose 1-3 unique steps matching the goal from allowed only. Include requires first. Use a SINGLE number for each parameter, never arrays or objects. Learn from failures and avoid repeating old recipes. Format example: ${JSON.stringify(example)}` },
    { role: 'user', content: JSON.stringify({ scene: scan.scene.label, stats: scan.stats, allowed: scan.allowed, feedback, goal: goal.slice(0,160) }) +
      '\n只输出一行 JSON。用简短中文命名，参数值必须是范围内的单个数字。不得解释，不要代码块。' }
  ];
  const res = await send('/api/llm/chat', { ...options, method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, max_tokens: 1000, temperature: 0.1 }) });
  requireThat(res.ok, '本机 Glimmer-1.5 请求失败：HTTP ' + res.status);
  const data = await res.json(), choice = data.choices?.[0];
  requireThat(data.model === MODEL && choice?.finish_reason === 'stop', '本机 Glimmer-1.5 返回不完整或模型不符');
  let recipe;
  try { recipe = JSON.parse(choice.message.content); } catch { throw Error('模型没有返回纯 JSON 配方，请重新生成'); }
  validateRecipe(scan, recipe);
  requireThat(typeof data.id === 'string' && data.id.length > 0, '模型未提供生成回执');
  generated.set(recipe, { kind: 'local-glimmer-recipe', model: data.model, completion: data.id, provider: local.provider,
    scene: scan.scene.id, layer: scan.layer, original: JSON.stringify(recipe) });
  return recipe;
}

// Attribute the returned composition, never its existing capability implementations.
// A model name alone, an old manual entry or an edited composition is not provenance.
export {isGlimmerSupplement as isQwenSupplement}; // Legacy workshop clients.
export function isGlimmerSupplement({ source, recipe, scene, layer }) {
  return ['local-glimmer-recipe','local-qwen4-recipe'].includes(source?.kind) && source.model === MODEL && source.scene === scene && source.layer === layer &&
    /^http:\/\/(127\.0\.0\.1|localhost):8081(\/v1)?$/.test(source.provider) && typeof source.completion === 'string' &&
    !!source.completion && source.original === JSON.stringify(recipe);
}

export async function verifyRecipe(scan, recipe) {
  const { input, layer, engine, context } = scan;
  const run = await engine.run(input, validateRecipe(scan, recipe).steps, { context });
  const receipt = await validateEngineOutput(run);
  requireThat(receipt.inputHash === scan.inputHash && receipt.catalogHash === scan.catalogHash, '样本或能力库已变化');
  let verification, changed;
  const opts = { steps: run.report };
  if (layer === 'object') {
    const { verifyObjects } = await import('../system-workshop/object/verify.js');
    verification = verifyObjects(input, run.edits, opts);
    changed = input.filter(r => run.edits[r.id] && Object.keys(run.edits[r.id]).some(k => run.edits[r.id][k] !== r.edit[k])).length;
  } else if (layer === 'gscene') {
    const { verifyGscene } = await import('../system-workshop/gscene/verify.js?v=contract-r1');
    verification = verifyGscene(input, run.colors, opts);
    changed = Object.keys(run.colors).length;
  } else if (layer === 'relief') {
    const { verifyRelief } = await import('../system-workshop/relief/verify.js');
    verification = verifyRelief(input, run.plan, { ...opts, scene: scan.scene.id });
    const base = input.h, next = run.plan?.h || [];
    let cells = 0;
    for (let i = 0; i < next.length; i++) {
      const a = Number.isFinite(base[i]) ? base[i] : null, b = Number.isFinite(next[i]) ? next[i] : null;
      if (a !== b && Math.abs((a || 0) - (b || 0)) > 1e-6) cells++;
    }
    const p = run.plan || {};
    changed = cells + (p.lips?.length || 0) + (p.ladders?.length || 0) + (p.contours?.segs?.length || 0) +
      (p.valley?.river?.length || 0) + (p.river2?.cells?.length || 0) + (p.fields?.plots?.length || 0) + (p.nav?.path?.length || 0);
  } else if (layer === 'building') {
    const { verifyBuilding } = await import('../system-workshop/building/verify.js');
    verification = verifyBuilding(input.field, run.plan, { steps: run.report, sceneId: scan.scene.id });
    changed = run.plan?.layout?.placements?.length || 0;
  } else {
    const { verifyLightLife } = await import('../system-workshop/lightlife/verify.js?v=light-r66');
    verification = verifyLightLife(input, run.plan, opts);
    // A diagnostic, atlas or graph alone is not a change to the scene preview.
    const p = run.plan;
    changed = [p.light?.strength > 0 && p.metrics.ao?.touched > 0, p.light?.mix > 0 && p.light.tint?.length,
      p.wind?.lines?.length, p.smoke?.puffs?.length, p.animals?.agents].filter(Boolean).length;
  }
  const checks = verification.checks;
  // Relief and building keep advisory warnings visible. A failed protect, coast, footprint or bury check still rejects the copy.
  const advisory = layer === 'relief' || layer === 'building';
  const hardFail = advisory ? verification.status === 'fail' || checks.some(c => c.status === 'fail')
    : verification.status !== 'pass' || !checks.length || checks.some(c => c.status !== 'pass');
  const issue = run.report.some(r => r.status !== 'applied') || !changed ? '有步骤无目标或没有实际改动'
    : (layer === 'gscene' && changed > 500) || (layer === 'object' && changed > 2000) || (layer === 'building' && changed > 2000) ? '超出工坊预览容量'
    : hardFail ? verification.summary || '独立验证未过' : '';
  const evidence = { status: issue ? 'failed' : 'verified', changed, issue, checks, inputHash: scan.inputHash,
    catalogHash: scan.catalogHash, planHash: receipt.planHash, outputHash: receipt.outputHash, at: Date.now() };
  verifiedRuns.set(evidence, { scan, original: JSON.stringify(recipe) });
  return evidence;
}

// Separate from gameplay saves and experience: checking a copy is not a live preview.
export function growthStore(storage = localStorage) {
  const key = s => `tm.learning.recipes.v1:${s.scene.id}:${s.layer}`;
  function load(s) {
    const rows = JSON.parse(storage.getItem(key(s)) || '[]');
    requireThat(Array.isArray(rows), '配方存储损坏');
    return rows;
  }
  const known = (s, r) => r?.scene === s.scene.id && r.layer === s.layer && typeof r.id === 'string' &&
    Array.isArray(r.recipe?.steps) && r.recipe.steps.length && r.recipe.steps.every(step => typeof step?.id === 'string') && isGlimmerSupplement(r);
  function read(s) {
    return load(s).filter(r => known(s, r))
      .map(r => {
        const e = r.evidence, valid = typeof e?.planHash === 'string' && e.planHash && Array.isArray(e.checks) && e.checks.every(record);
        const current = valid && s.inputHash && e.catalogHash === s.catalogHash && e.inputHash === s.inputHash;
        const accepted = c => c.status === 'pass' || ((r.layer === 'relief' || r.layer === 'building') && c.status === 'warn');
        return { ...r, evidence: valid ? e : null, status: current && e.status === 'verified' && e.changed > 0 && e.checks.length &&
          e.checks.every(accepted) ? 'verified' : current && e.status === 'failed' ? 'failed' : 'candidate' };
      });
  }
  function save(s, item) {
    const rows = load(s);
    const keep = rows.filter(r => known(s, r) && r.id !== item.id).slice(0, 29);
    storage.setItem(key(s), JSON.stringify([item, ...keep, ...rows.filter(r => !known(s, r))]));
    return item;
  }
  return {
    read,
    propose(s, recipe, goal) {
      validateRecipe(s, recipe);
      const item = { id: crypto.randomUUID(), scene: s.scene.id, layer: s.layer, source: generated.get(recipe),
        goal, recipe, at: Date.now(), status: 'candidate' };
      requireThat(isGlimmerSupplement(item), '缺少对应场景的本机 Glimmer-1.5 生成回执');
      return save(s, item);
    },
    record(s, item, evidence) {
      const run = verifiedRuns.get(evidence);
      requireThat(known(s, item) && run?.scan === s && run.original === item.source.original, '配方场景或验证样本不符');
      return save(s, { ...item, evidence, status: evidence.status });
    }
  };
}
