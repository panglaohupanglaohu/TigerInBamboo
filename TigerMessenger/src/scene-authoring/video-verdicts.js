// P7 逐视频裁决：用户在逐视频页点「✓ 采用 / ✗ 不采用 / 💬 待讨论」，写回 catalog。
// ⑧「用户采用」只能由这里的点击产生：没有任何生成脚本写 video-verdicts.json，也不会自动标注。
// 规则与 backend/video_verdicts.py 逐条相同（tests/video-verdicts.test.mjs 用同一份输入对拍两边输出）：
//   video-verdicts.json = { schemaVersion: 1, verdicts: { <视频ID>: { video, verdict, caps, note, at, by: 'user' } } }
//   adoptions.json      = 其他来源的采用原样保留 + 每个「采用」视频勾选的能力各一条 { capability, videos, at, by: 'user', source }
export const VERDICTS = Object.freeze({ adopt: '✓ 采用', reject: '✗ 不采用', discuss: '💬 待讨论' });
export const SOURCE = 'learning-video-verdict';
export const LOCAL_KEY = 'tm.learning.verdicts.v1';
export const API = '/api/learning/video-verdict';
const VIDEO_ID = /^\d{6,25}$/, CAP_ID = /^[a-z0-9][a-z0-9._-]{0,79}$/i;

/** 校验一次点击；不合法返回 null。verdict 'clear' 表示撤销这条视频的裁决。 */
export function normalizeVerdict(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const video = String(raw.video ?? ''), verdict = String(raw.verdict ?? '');
  if (!VIDEO_ID.test(video) || !(verdict in VERDICTS || verdict === 'clear')) return null;
  if (raw.by !== 'user') return null;
  const at = raw.at;
  if (typeof at !== 'number' || !Number.isFinite(at) || at <= 0) return null;
  const caps = Array.isArray(raw.caps) ? [...new Set(raw.caps.map(String))] : [];
  if (caps.some((c) => !CAP_ID.test(c)) || caps.length > 200) return null;
  if (verdict === 'adopt' && !caps.length) return null;
  const note = typeof raw.note === 'string' ? raw.note.slice(0, 2000) : '';
  return { video, verdict, caps: verdict === 'adopt' ? caps.sort() : [], note, at, by: 'user' };
}

/** 把一次点击并入裁决表：同一视频以 at 较新的为准；clear 删除该视频（keepClear：本机表留墓碑，合并时才能盖掉 catalog 里的旧裁决）。不改入参。 */
export function applyVerdict(doc, rec, { keepClear = false } = {}) {
  const verdicts = { ...(doc?.verdicts || {}) };
  const cur = verdicts[rec.video];
  if (cur && Number(cur.at) > rec.at) return { schemaVersion: 1, verdicts };
  if (rec.verdict === 'clear' && !keepClear) delete verdicts[rec.video];
  else verdicts[rec.video] = rec;
  return { schemaVersion: 1, verdicts: sortKeys(verdicts) };
}

/** 两份裁决表合并（catalog + 本机）：逐视频取 at 较新的那条。 */
export function mergeVerdicts(a, b) {
  let doc = { schemaVersion: 1, verdicts: { ...(a?.verdicts || {}) } };
  for (const r of Object.values(b?.verdicts || {})) { const n = normalizeVerdict(r); if (n) doc = applyVerdict(doc, n); }
  return doc;
}

/** 由裁决表重算 adoptions.json：别的来源原样保留；本来源按「采用」视频的勾选能力重建（一个能力一条，videos 列出所有采用它的视频）。 */
export function adoptionsFrom(verdictDoc, existing) {
  const keep = (Array.isArray(existing?.adoptions) ? existing.adoptions : []).filter((a) => a?.source !== SOURCE);
  const byCap = new Map();
  for (const r of Object.values(verdictDoc?.verdicts || {})) {
    if (r.verdict !== 'adopt' || r.by !== 'user') continue;
    for (const c of r.caps) {
      const e = byCap.get(c) || { capability: c, videos: [], at: r.at, by: 'user', source: SOURCE };
      e.videos.push(r.video); e.at = Math.max(e.at, r.at); byCap.set(c, e);
    }
  }
  const mine = [...byCap.values()].map((e) => ({ ...e, videos: e.videos.sort() })).sort((x, y) => cmp(x.capability, y.capability));
  return { schemaVersion: 1, adoptions: [...keep, ...mine] };
}

export function summarize(doc, total) {
  const n = { adopt: 0, reject: 0, discuss: 0 };
  for (const r of Object.values(doc?.verdicts || {})) if (r.verdict in n) n[r.verdict] += 1;
  return { ...n, decided: n.adopt + n.reject + n.discuss, total };
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
function sortKeys(o) { return Object.fromEntries(Object.entries(o).sort(([a], [b]) => cmp(a, b))); }

/* ---------------- 浏览器侧存取 ---------------- */
/**
 * 裁决存储：先读 catalog/video-verdicts.json（已写回的），再叠本机 localStorage（静态服务器上写不回去的）。
 * 点击时先 POST 到后端写 catalog；后端不在（静态 8799 返回 404/405/501）就只存本机，页面写明“未写回 catalog”，可导出 JSON 再用
 * tools/refactor/import-video-verdicts.mjs 导入。
 */
export function createVerdictStore({ catalogUrl, apiUrl = API, storage = globalThis.localStorage, fetchImpl = globalThis.fetch } = {}) {
  let catalogDoc = { schemaVersion: 1, verdicts: {} }, local = readLocal(storage), loaded = null;
  const listeners = new Set();
  const view = () => mergeVerdicts(catalogDoc, local);
  const store = {
    load() {
      loaded ||= fetchImpl(catalogUrl, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.verdicts) catalogDoc = mergeVerdicts(null, d); }).catch(() => {}).then(() => store);
      return loaded;
    },
    doc: view,
    get: (video) => view().verdicts[video] || null,
    inCatalog: (video) => !!catalogDoc.verdicts[video] && !local.verdicts[video],
    localCount: () => Object.keys(local.verdicts).length,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** 用户点击：返回 { ok, persisted: 'catalog' | 'local', reason } */
    async decide({ video, verdict, caps = [], note = '' }) {
      const rec = normalizeVerdict({ video, verdict, caps, note, at: Date.now(), by: 'user' });
      if (!rec) return { ok: false, reason: verdict === 'adopt' ? '采用至少要勾一个能力' : '裁决不合法' };
      let persisted = 'local', reason = '';
      try {
        const r = await fetchImpl(apiUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(rec) });
        if (r.ok) { persisted = 'catalog'; catalogDoc = applyVerdict(catalogDoc, rec); }
        else reason = `后端 HTTP ${r.status}`;
      } catch (e) { reason = '后端不可达'; }
      if (persisted === 'catalog') { const v = { ...local.verdicts }; delete v[rec.video]; local = { schemaVersion: 1, verdicts: v }; }
      else local = applyVerdict(local, rec, { keepClear: true });
      writeLocal(storage, local);
      for (const fn of listeners) fn(rec, persisted);
      return { ok: true, persisted, reason, rec };
    },
    /** 导出本机还没写回 catalog 的裁决（导入工具读这个格式） */
    exportLocal: () => ({ schemaVersion: 1, exportedAt: new Date().toISOString(), verdicts: local.verdicts })
  };
  return store;
}

function readLocal(storage) {
  let doc = { schemaVersion: 1, verdicts: {} };
  try { for (const r of Object.values(JSON.parse(storage?.getItem(LOCAL_KEY) || 'null')?.verdicts || {})) { const n = normalizeVerdict(r); if (n) doc = applyVerdict(doc, n, { keepClear: true }); } } catch { /* 坏数据当没有 */ }
  return doc;
}
function writeLocal(storage, doc) { try { storage?.setItem(LOCAL_KEY, JSON.stringify(doc)); } catch { /* 本机存储不可用：只在本页有效 */ } }
