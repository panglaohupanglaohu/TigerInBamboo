// 高山圣城山体重建 v2（2026-12 用户规划）：
//   建筑 / 雕塑 / 木马 / 港口位置不动，山去适配建筑（mountain.anchor：建筑格钉在建筑自身底面 + 石垫台）；
//   山体 + 海岸崖壁到水线全部按 REACodeRefactoring 能力链重建，海床 / 铁轨 / 高山之门保留；
//   编辑完全 Townscaper 鼠标方式（ui/mountainSculptMode.js，T 键），编辑稀疏落盘；新旧开关并存，验收后删旧。
// 开关：?citadelMountain=v2 | v1（记到 localStorage，之后不带参数也沿用）；默认 v2（用户要直接用 Townscaper 鼠标捏山）。
import { runPlan } from '../../system-workshop/mountain/capabilities.js?v=mountain-v2-r1';
import { probeMountain, previewMountain, revertMountain, liveMountain, setMountainCells, mountainState } from './mountainCandidate.js?v=mountain-r34';
import baked from './mountainDefaultCitadel.js?v=default-r2';
import shipped from './mountainV2Edits.js?v=edits-r1';

const VERSION_KEY = 'tm.citadelMountain';
export const EDITS_KEY = (id) => `tm.citadelMountain.v2.edits:${id}`;

export function mountainVersion(search = globalThis.location?.search || '') {
  const m = /[?&]citadelMountain=(v1|v2)(&|$)/.exec(search);
  try { if (m) localStorage.setItem(VERSION_KEY, m[1]); return m ? m[1] : localStorage.getItem(VERSION_KEY) === 'v1' ? 'v1' : 'v2'; } catch { return m ? m[1] : 'v2'; }
}

/** 能力链：沿用随代码发布的默认山形参数，插入 mountain.anchor；轨道带放开（轨道格在 anchorPlan 里压到轨底下）。 */
export function v2Recipe(over = {}) {
  const p = baked.plan || {};
  const step = (id, key, extra = {}) => ({ id, params: { ...(p[key] || {}), ...extra, ...(over[key] || {}) } });
  return [
    step('mountain.protect', 'protect', { railFree: 1 }),
    step('mountain.anchor', 'anchor'),
    step('mountain.massif', 'massif', { peak: 30 }),
    step('mountain.erode', 'erode'),
    step('mountain.rolling', 'rolling'),
    step('mountain.talus', 'talus'),
    step('mountain.terrace', 'terrace'),
    step('mountain.pathway', 'pathway'),
    step('mountain.lowpoly', 'style'),
  ];
}

function readEdits(id) {
  const out = new Map(), take = (rec) => { if (rec?.edits) for (const [q, h] of Object.entries(rec.edits)) if (Number.isFinite(+h)) out.set(+q, +h); };
  take(shipped);
  try { take(JSON.parse(localStorage.getItem(EDITS_KEY(id)) || 'null')); } catch {}
  return out;
}
let saveTimer = 0;
function flushEdits(id, map, n, step) {
  clearTimeout(saveTimer); saveTimer = 0;
  localStorage.setItem(EDITS_KEY(id), JSON.stringify({ v: 1, n, step, at: Date.now(), edits: Object.fromEntries(map) }));
  return true;
}
function writeEdits(id, map, n, step) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { flushEdits(id, map, n, step); } catch {} }, 400);
}

/** 进游戏换上 v2 山体：等高山圣城场景就绪 → 采样 → 能力链 → 预览（含垫台 / 地面 / 栈道）→ 回放捏山记录。 */
export function deployMountainV2({ getScene = () => globalThis.__tm?.scene, id = 'citadel', firstWaitMs = 4000, retryMs = 3000, recipe = null } = {}) {
  const st = { id, version: 'v2', status: 'checking', reason: '', tries: 0, at: Date.now() };
  globalThis.__tmMountainAuto = st;
  const api = (globalThis.__tmMountainV2 = {
    state: st,
    exportEdits: () => JSON.stringify({ v: 1, n: st.n, step: st.step, edits: Object.fromEntries(st.edits || []) }),
    clearEdits: () => { try { localStorage.removeItem(EDITS_KEY(id)); } catch {} return '已清空本机捏山记录，刷新后生效'; },
    // 「保存当前场景」：立即把捏山记录写到本机（平时每次点击后 0.4 s 也会自动存）；成功返回 true
    save: () => {
      if (st.status !== 'deployed' || !st.edits) throw new Error('v2 山体还没部署，无可保存的捏山记录');
      flushEdits(id, st.edits, st.n, st.step); st.savedAt = Date.now(); st.savedCount = st.edits.size;
      return true;
    },
    redeploy: () => { revertMountain(); st.status = 'checking'; attempt(); return st; },
    mountainState,
  });
  function attempt() {
    const scene = getScene();
    // 必须等启动链（圣城地形 / 台阶测绘 / 雕像木马安置）全部跑完再换山：中途隐藏旧地形会让台阶测绘失败 → 启动报错
    if (globalThis.__tmStartup && globalThis.__tmStartup.status !== 'ready') { st.status = 'waiting'; st.reason = '等启动完成'; setTimeout(attempt, retryMs); return; }
    if (!scene || !globalThis.__tmSceneTargets?.().some((t) => t.id === id && t.root)) { st.status = 'waiting'; st.reason = '场景还没就绪（等进入高山圣城）'; setTimeout(attempt, retryMs); return; }
    st.tries++;
    try {
      revertMountain();
      const t0 = performance.now(), probe = probeMountain({ scene, id });
      if (!probe.ok) throw new Error(probe.reason);
      const site = { field: probe.field }, report = runPlan(site, recipe || v2Recipe());
      const t1 = performance.now(), p = previewMountain({ scene, id, plan: site.plan });
      if (!p.ok) throw new Error(p.reason);
      const c = liveMountain(), edits = readEdits(id);
      st.n = c.n; st.step = c.step; st.edits = edits;
      let replayed = 0;
      if (edits.size) { const r = setMountainCells([...edits]); replayed = r.ok ? r.changed : 0; }
      c.auto = false;
      c.onEdit = (changed) => { for (const [q, h] of changed) edits.set(q, h); writeEdits(id, edits, c.n, c.step); st.editCount = edits.size; };
      Object.assign(st, { status: 'deployed', reason: '', at: Date.now(), triangles: p.triangles, pads: c.pads?.userData.pads || 0, anchor: site.plan.anchor || null,
        editCount: edits.size, replayed, ms: { plan: Math.round(t1 - t0), preview: Math.round(performance.now() - t1) },
        steps: report.map((r) => ({ id: r.id, status: r.status, ms: r.ms, changed: r.changed?.[0] || r.error || '' })) });
    } catch (e) {
      Object.assign(st, { status: st.tries >= 3 ? 'failed' : 'waiting', reason: e?.message || String(e) });
      console.warn('[mountain-v2] 山体重建失败', e);
      if (st.tries < 3) setTimeout(attempt, retryMs);
    }
  }
  setTimeout(attempt, firstWaitMs);
  return api;
}
