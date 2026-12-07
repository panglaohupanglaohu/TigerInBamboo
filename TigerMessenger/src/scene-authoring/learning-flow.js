// r63 学习管线主视图：视频（看到的效果）→ 初学 REACode（第一次学会）→ 重构能力（重新构造出来的能力）→ 能力树（可执行能力接系统工坊）。
// 唯一数据源 catalog/learning-pipeline.json（tools/refactor/build-learning-pipeline.mjs 生成）；这里只渲染、不另算数字。
// 三个视图：renderLearningFlow（默认全景：汇总条 + Sankey 汇总流 + 四列完整分组列表；点任一节点聚焦 + SVG 连线双向追溯）、renderVideoWalk（逐个视频）、renderRebuilt（重构能力卡片）。
import { VERDICTS, summarize } from './video-verdicts.js?v=verdict-r1';
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
const SVG = 'http://www.w3.org/2000/svg';
const roundLabel = (r) => (r.round && !String(r.title).includes('第 ' + r.round + ' 轮') ? `第 ${r.round} 轮 · ` : '') + r.title;

export function indexModel(model) {
  if (model.__idx) return model.__idx;
  const by = (list, key = 'id') => new Map(list.map((x) => [x[key], x]));
  const idx = { videos: by(model.videos), rounds: by(model.rounds), files: by(model.files, 'path'), rebuilt: by(model.rebuilt), caps: by(model.caps), lines: by(model.lines), branches: by(model.branches) };
  idx.lineBranch = new Map(model.branches.flatMap((b) => b.lines.map((l) => [l, b])));
  Object.defineProperty(model, '__idx', { value: idx });
  return idx;
}

/** 聚焦一个节点：算出四列各自的关联集合（双向：从视频往后追，从能力往前追）。 */
export function relatedOf(model, focus) {
  const idx = indexModel(model), R = { videos: new Set(), rounds: new Set(), files: new Set(), rebuilt: new Set(), caps: new Set(), lines: new Set() };
  const addVideo = (v, deep = true) => { if (!v) return; R.videos.add(v.id); if (!deep) return; v.rounds.forEach((x) => R.rounds.add(x)); v.files.forEach((x) => R.files.add(x)); v.rebuilt.forEach((x) => R.rebuilt.add(x)); v.caps.forEach((x) => R.caps.add(x)); v.lines.forEach((x) => R.lines.add(x)); };
  const roundsOfVideos = () => { for (const r of model.rounds) if (r.videos.some((v) => R.videos.has(v))) R.rounds.add(r.id); };
  const capLines = () => { for (const id of R.caps) for (const l of idx.caps.get(id)?.lines || []) R.lines.add(l); };
  if (!focus) return null;
  const { type, id } = focus;
  if (type === 'video') addVideo(idx.videos.get(id));
  else if (type === 'round') { const r = idx.rounds.get(id); R.rounds.add(id); for (const v of r?.videos || []) addVideo(idx.videos.get(v)); R.rounds.clear(); R.rounds.add(id); }
  else if (type === 'file') { const f = idx.files.get(id); R.files.add(id); for (const v of f?.videos || []) addVideo(idx.videos.get(v), false); for (const x of f?.rebuilt || []) R.rebuilt.add(x); for (const x of R.rebuilt) for (const c of idx.rebuilt.get(x)?.caps || []) R.caps.add(c); roundsOfVideos(); capLines(); }
  else if (type === 'rebuilt') { const r = idx.rebuilt.get(id); R.rebuilt.add(id); for (const v of r?.videos || []) addVideo(idx.videos.get(v), false); (r?.files || []).forEach((x) => R.files.add(x)); (r?.caps || []).forEach((x) => R.caps.add(x)); roundsOfVideos(); capLines(); }
  else if (type === 'cap') { const c = idx.caps.get(id); R.caps.add(id); (c?.videos || []).forEach((v) => addVideo(idx.videos.get(v), false)); (c?.rebuilt || []).forEach((x) => R.rebuilt.add(x)); (c?.files || []).forEach((x) => R.files.add(x)); roundsOfVideos(); capLines(); }
  else if (type === 'line') { const l = idx.lines.get(id); R.lines.add(id); (l?.caps || []).forEach((c) => R.caps.add(c)); for (const c of l?.caps || []) { const cap = idx.caps.get(c); (cap?.videos || []).forEach((v) => R.videos.add(v)); (cap?.rebuilt || []).forEach((x) => R.rebuilt.add(x)); (cap?.files || []).forEach((x) => R.files.add(x)); } roundsOfVideos(); }
  return R;
}

/** 相邻两列之间的连线（只连聚焦集合内部真实存在的关系）。 */
export function edgesOf(model, R) {
  const idx = indexModel(model), E = [];
  for (const v of R.videos) { const x = idx.videos.get(v); if (!x) continue;
    for (const r of x.rounds) if (R.rounds.has(r)) E.push(['video:' + v, 'round:' + r]);
    for (const f of x.files) if (R.files.has(f)) E.push(['video:' + v, 'file:' + f]);
    // 视频没经过 REACode 文件就直接长成重构能力（lab 页直接对应视频）时，视频直连重构能力
    for (const b of x.rebuilt) if (R.rebuilt.has(b) && !(idx.rebuilt.get(b)?.files || []).some((f) => x.files.includes(f) && R.files.has(f))) E.push(['video:' + v, 'rebuilt:' + b]); }
  for (const f of R.files) for (const b of idx.files.get(f)?.rebuilt || []) if (R.rebuilt.has(b)) E.push(['file:' + f, 'rebuilt:' + b]);
  for (const b of R.rebuilt) for (const c of idx.rebuilt.get(b)?.caps || []) if (R.caps.has(c)) E.push(['rebuilt:' + b, 'cap:' + c]);
  return E;
}

/** 默认聚焦：四段都齐、重构能力有演示页、能力实践通过的最近一条视频。 */
export function defaultVideo(model) {
  const idx = indexModel(model), full = (v) => v.rounds.length && v.files.length && v.rebuilt.some((b) => idx.rebuilt.get(b)?.demo) && v.caps.length;
  const pool = model.videos.filter(full), passed = pool.filter((v) => v.caps.some((c) => idx.caps.get(c)?.practice?.pass));
  const pick = (passed.length ? passed : pool.length ? pool : model.videos).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return pick[0]?.id || null;
}

function practiceBadge(cap) {
  const p = cap?.practice;
  const M = { direct: ['✓ 实践通过', 'ok'], 'with-fix': ['✓ 补齐后通过', 'ok'], 'with-chain': ['✓ 整链通过', 'ok'], exempt: ['✓ 整链通过 · 分支豁免', 'ok'], 'with-target': ['✓ 目标场景通过', 'ok'], 'no-target': ['◐ 已执行 · 本场景无目标', 'idle'], fail: ['✗ 实践未过', 'bad'] };
  const [txt, cls] = p ? (M[p.mode] || (p.pass ? M.direct : M.fail)) : ['· 未实践', 'none'];
  const b = el('span', txt, 'lf-practice ' + cls);
  b.title = p ? p.detail + (p.at ? '（' + String(p.at).slice(0, 10) + '）' : '') : '还没在系统工坊实践检验（tests/capability-practice-browser.mjs）';
  return b;
}

function urls({ repoRoot, refRoot }) {
  return {
    repo: (p) => new URL(p, repoRoot).href,
    ref: (p) => new URL(p, refRoot).href,
    thumb: (v) => new URL(v.thumb, refRoot).href,
    reacode: (p) => new URL('townscaper-web/REACode/' + p, repoRoot).href,
  };
}

function capRunButton(cap, onRun) {
  const b = el('button', '⚙ 在系统工坊执行', 'lf-run'); b.dataset.cap = cap.id;
  if (!onRun) { b.disabled = true; b.title = '系统工坊未挂载'; }
  b.onclick = (e) => { e.stopPropagation(); onRun?.(cap); };
  return b;
}

/* ---------------- 先静后动（r65） ---------------- */
export const PHASE = { still: ['静', '不动的：地形 / 建筑 / 构图 / 配色 / 光照 / 材质'], motion: ['动', '动的：浪 / 云 / 单位 / 粒子 / 镜头 / 生长'], both: ['静+动', '笔记里静、动都有（先看静）'], mixed: ['静动混合', '代码里静层、动层写在一起（待拆）'], none: ['未归类', '没有静 / 动依据，不编造'] };
const phaseBadge = (ph, title = '') => { const k = PHASE[ph] ? ph : 'none', b = el('span', PHASE[k][0], 'lf-ph ph-' + k); b.dataset.phase = k; b.title = title || PHASE[k][1]; return b; };
/** 筛选：静 = 视频里有静 / 代码在静层（含混合）；动同理。all 全部通过。 */
export function phaseMatch(ph, want) {
  if (!want || want === 'all') return true;
  if (want === 'still') return ph === 'still' || ph === 'both' || ph === 'mixed';
  if (want === 'motion') return ph === 'motion' || ph === 'both' || ph === 'mixed';
  return ph === want;
}
/** 能力线里的能力按 model.lines[].caps 的顺序（生成器已排成先静后动）。 */
export function lineCaps(model, lineId, list) {
  const order = indexModel(model).lines.get(lineId)?.caps || [], rank = new Map(order.map((id, i) => [id, i]));
  return list.slice().sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9));
}
function capNode(node, c, onRun, idx) {
  const n = node('cap', c.id, 'lf-cap'); n.dataset.phase = c.phase || 'none';
  n.append(phaseBadge(c.phase, c.phase === 'motion' && c.requires?.length ? '动态能力，前置静态能力：' + c.requires.map((x) => idx.caps.get(x)?.name || x).join('、') : ''), el('strong', c.name), el('code', c.id));
  return n;
}

/* ---------------- 四列管线 ---------------- */
export function renderLearningFlow(host, { model, repoRoot, refRoot, focus = null, query = '', group = 'branch', phase = 'all', onFocus = () => {}, onGroup = () => {}, onPhase = () => {}, onRun = null, onWalk = () => {}, onRebuilt = () => {} }) {
  const idx = indexModel(model), U = urls({ repoRoot, refRoot }), C = model.counts;
  host.replaceChildren();
  const wrap = el('section', undefined, 'lf'); wrap.dataset.view = 'flow'; host.append(wrap);
  // 顶部：四段标题 + 统一计数（全部来自 model.counts）
  const head = el('div', undefined, 'lf-stages');
  const stageCount = {
    video: [`${C.videos} 条视频`, `缩略图 ${C.videosWithThumb}/${C.videos}`],
    study: [`${C.rounds} 轮学习 · ${C.reacodeFilesLinked} 个文件`, `REACode 全集 ${C.reacodeFiles} 个文件 · ${C.videosStudied} 条视频已学`],
    rebuild: [`${C.rebuilt} 个重构能力`, `${C.rebuiltWithDemo} 个有演示页 · ${C.rebuiltWithShots} 个有效果截图`],
    tree: [`${C.capabilities} 个可执行能力`, `${C.branches} 分支 × ${C.lines} 条能力线 · 实践 ✓${C.practicePass ?? 0} ◐${C.practiceNoTarget ?? 0} ✗${C.practiceFail ?? 0} / ${C.capabilities}`],
  };
  for (const [i, s] of model.stages.entries()) {
    const card = el('div', undefined, 'lf-stage'); card.dataset.stage = s.id;
    card.append(el('span', '①②③④'[i], 'lf-stage-no'), el('strong', s.name), el('b', stageCount[s.id][0]), el('small', stageCount[s.id][1]), el('p', s.means));
    if (s.id === 'tree' && model.builtins?.length) {
      const b = el('details', undefined, 'lf-builtins'); b.dataset.role = 'builtins';
      b.append(el('summary', `另有 ${model.builtins.length} 个内置能力（默认渲染 / 工具链已接入，不单独执行，不计入可执行数）`), el('p', model.builtins.map((x) => x.name || x.id).join(' · ')));
      card.append(b);
    }
    head.append(card); if (i < 3) head.append(el('span', '→', 'lf-arrow'));
  }
  wrap.append(head);
  // 工具条
  const bar = el('div', undefined, 'lf-bar');
  const crumb = el('span', '', 'lf-crumb');
  const walk = el('button', `▶ 逐个视频看（共 ${C.videos} 个）`, 'primary lf-walk'); walk.onclick = () => onWalk(focus?.type === 'video' ? focus.id : null);
  const clear = el('button', '显示全部'); clear.onclick = () => onFocus(null); clear.hidden = !focus;
  const s = el('input'); s.type = 'search'; s.placeholder = '搜索视频 / 文件 / 能力 / 能力线'; s.value = query; s.className = 'lf-search';
  s.onkeydown = (e) => { if (e.key === 'Enter') onFocus(focus, s.value.trim()); };
  bar.append(crumb, s, clear, walk); wrap.append(bar);
  if (!focus) {
    crumb.textContent = '全景：全部视频一起看它们怎么流到能力树；点任一视频、轮次、文件、重构能力或能力进入聚焦。';
    wrap.dataset.focus = '';
    return renderPanorama(wrap, { model, U, query, group, phase, onFocus, onGroup, onPhase, onRun });
  }
  const R = relatedOf(model, focus);
  if (focus) {
    const label = { video: '视频', round: '学习轮次', file: 'REACode 文件', rebuilt: '重构能力', cap: '可执行能力', line: '能力线' }[focus.type];
    crumb.textContent = `聚焦${label}：${nameOf(model, focus)} · 关联 ${R.videos.size} 视频 → ${R.rounds.size} 轮 / ${R.files.size} 文件 → ${R.rebuilt.size} 重构能力 → ${R.caps.size} 能力（${R.lines.size} 条线）`;
  } else crumb.textContent = '点任一视频、学习轮次、文件、重构能力或能力，顺着连线看它的来龙去脉。';
  const q = query.toLowerCase(), hit = (o) => !q || JSON.stringify(o).toLowerCase().includes(q);
  const grid = el('div', undefined, 'lf-grid' + (focus ? ' focused' : '')); wrap.append(grid);
  const svg = document.createElementNS(SVG, 'svg'); svg.classList.add('lf-wires'); grid.append(svg);
  const col = (id, title) => { const c = el('div', undefined, 'lf-col'); c.dataset.col = id; c.append(el('h3', title)); grid.append(c); return c; };
  const node = (kind, id, cls) => { const n = el('div', undefined, 'lf-node ' + cls); n.dataset.node = kind + ':' + id; n.tabIndex = 0; if (focus && focus.type === kind && focus.id === id) n.classList.add('is-focus');
    n.onclick = () => onFocus({ type: kind, id }); n.onkeydown = (e) => { if (e.key === 'Enter') onFocus({ type: kind, id }); }; return n; };
  // ① 视频
  const c1 = col('video', '① 视频 · 看到的效果');
  const vids = (R ? model.videos.filter((v) => R.videos.has(v.id)) : model.videos.filter(hit)).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  for (const v of vids) {
    const n = node('video', v.id, 'lf-video'), img = el('img'); img.loading = 'lazy'; img.alt = ''; img.src = U.thumb(v);
    const t = el('div', undefined, 'lf-txt'); t.append(el('strong', v.title), el('small', `${v.date || ''} · ${v.statusLabel || ''}`));
    n.append(img, t); c1.append(n);
  }
  // ② 初学 REACode：轮次 + 文件
  const c2 = col('study', '② 初学 REACode · 第一次学会');
  const rounds = R ? model.rounds.filter((r) => R.rounds.has(r.id)) : model.rounds.filter(hit);
  for (const r of rounds) { const n = node('round', r.id, 'lf-round'); const [rh, rt] = roundParts(r); n.append(el('strong', rh), el('span', rt), el('small', `${r.videos.length} 条视频`)); c2.append(n); }
  if (R || q) {
    const files = R ? model.files.filter((f) => R.files.has(f.path)) : model.files.filter((f) => f.videos.length && hit(f));
    if (files.length) c2.append(el('h4', `REACode 原版文件 ${files.length}`));
    for (const f of files) { const n = node('file', f.path, 'lf-file'); n.append(el('code', f.path), el('small', `${f.kind || ''} · ${f.state || ''}`)); c2.append(n); }
  }
  // ③ 重构能力
  const c3 = col('rebuild', '③ 重构能力 · 重新构造出来的能力');
  const reb = (R ? model.rebuilt.filter((b) => R.rebuilt.has(b.id)) : model.rebuilt.filter(hit)).slice().sort((a, b) => (!!b.demo - !!a.demo) || b.videos.length - a.videos.length);
  for (const b of reb) {
    const n = node('rebuilt', b.id, 'lf-rebuilt');
    if (b.shots[0]) { const img = el('img'); img.loading = 'lazy'; img.alt = ''; img.src = U.ref(b.shots[0]); n.append(img); }
    const t = el('div', undefined, 'lf-txt'); t.append(el('strong', b.name));
    if (b.does[0]) t.append(el('span', b.does[0]));
    const foot = el('small'); if (b.demo) { const a = el('a', '▶ 演示'); a.href = U.ref(b.demo); a.target = '_blank'; a.rel = 'noopener'; a.onclick = (e) => e.stopPropagation(); foot.append(a, ' '); }
    foot.append(`${b.shots.length} 张效果截图`); t.append(foot); n.append(t); c3.append(n);
  }
  // ④ 能力树：分支 › 能力线 › 能力
  const c4 = col('tree', '④ 能力树 · 分支 › 能力线 › 可执行能力');
  const caps = R ? model.caps.filter((c) => R.caps.has(c.id)) : model.caps.filter(hit);
  const byLine = new Map(); for (const c of caps) { const l = c.line || 'none'; if (!byLine.has(l)) byLine.set(l, []); byLine.get(l).push(c); }
  for (const b of model.branches) for (const lid of b.lines) {
    const list = byLine.get(lid); if (!list?.length && !(R?.lines.has(lid) && focus?.type === 'line')) continue;
    const L = idx.lines.get(lid), h = node('line', lid, 'lf-line'); h.append(el('small', b.name + ' ›'), el('strong', L?.name || lid)); c4.append(h);
    for (const c of lineCaps(model, lid, list || [])) { const n = capNode(node, c, onRun, idx); n.append(el('span', 'L' + c.level, 'lf-level'), practiceBadge(c), capRunButton(c, onRun)); c4.append(n); }
  }
  const loose = byLine.get('none'); for (const c of loose || []) { const n = node('cap', c.id, 'lf-cap'); n.append(el('strong', c.name), el('code', c.id), practiceBadge(c), capRunButton(c, onRun)); c4.append(n); }
  if (!c4.querySelector('.lf-node')) c4.append(el('p', '没有落到能力树的可执行能力（这条链停在重构能力：可作为补学 / 嫁接的候选）。', 'muted'));
  // 连线：聚焦时才画（未聚焦时列表很长，连线没有信息量）
  const draw = () => {
    svg.replaceChildren(); if (!R) return;
    const g = grid.getBoundingClientRect(); svg.setAttribute('width', g.width); svg.setAttribute('height', g.height); svg.setAttribute('viewBox', `0 0 ${g.width} ${g.height}`);
    let n = 0;
    for (const [a, b] of edgesOf(model, R)) {
      const A = grid.querySelector(`[data-node="${CSS.escape(a)}"]`), B = grid.querySelector(`[data-node="${CSS.escape(b)}"]`); if (!A || !B) continue;
      const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect();
      const x1 = ra.right - g.left, y1 = ra.top + ra.height / 2 - g.top, x2 = rb.left - g.left, y2 = rb.top + rb.height / 2 - g.top, dx = Math.max(30, (x2 - x1) / 2);
      const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`); p.dataset.edge = a + '>' + b;
      p.setAttribute('class', 'lf-wire ' + a.split(':')[0] + '-' + b.split(':')[0]); svg.append(p); n++;
    }
    wrap.dataset.edges = n;
  };
  requestAnimationFrame(draw);
  const ro = new ResizeObserver(() => draw()); ro.observe(grid);
  for (const img of grid.querySelectorAll('img')) img.addEventListener('load', draw, { once: true });
  wrap.dataset.focus = focus ? focus.type + ':' + focus.id : '';
  return { redraw: draw };
}

/* ---------------- 全景（默认，不聚焦） ---------------- */
const NO_TREE = '未进能力树';
const PROJECT = { badnorth: ['Bad North', '#c0563f'], townscaper: ['Townscaper', '#3f7fc0'], next: ['Next', '#4f9a5f'], other: ['其他', '#9a8f7a'] };
const projectOf = (v) => (PROJECT[v.project] ? v.project : 'other');

/** 视频按分支 / 能力线 / 学习轮次分组；每条视频只进一个组（主归属），所以各组相加 = 全部视频。 */
export function groupVideos(model, by, list = model.videos) {
  const idx = indexModel(model), groups = new Map(), order = [];
  const put = (key, label, v) => { if (!groups.has(key)) { groups.set(key, { key, label, items: [] }); order.push(key); } groups.get(key).items.push(v); };
  if (by === 'round') {
    const rank = new Map(model.rounds.map((r, i) => [r.id, i]));
    for (const v of list) { const r = v.rounds.slice().sort((a, b) => rank.get(a) - rank.get(b))[0]; const R = idx.rounds.get(r); put(r ? 'round:' + r : 'none', R ? roundLabel(R) : '没有学习轮次', v); }
    order.sort((a, b) => (rank.get(a.slice(6)) ?? 1e9) - (rank.get(b.slice(6)) ?? 1e9));
  } else if (by === 'line') {
    const rank = new Map(model.branches.flatMap((b) => b.lines).map((l, i) => [l, i]));
    for (const v of list) { const l = v.caps.map((c) => idx.caps.get(c)?.lines[0]).find(Boolean); put(l ? 'line:' + l : 'none', l ? `${idx.lineBranch.get(l)?.name || ''} › ${idx.lines.get(l)?.name || l}` : NO_TREE + '（补学候选）', v); }
    order.sort((a, b) => (rank.get(a.slice(5)) ?? 1e9) - (rank.get(b.slice(5)) ?? 1e9));
  } else {
    const rank = new Map(model.branches.map((b, i) => [b.id, i]));
    for (const v of list) put(v.branch ? 'branch:' + v.branch : 'none', v.branch ? idx.branches.get(v.branch)?.name || v.branch : NO_TREE + '（补学候选）', v);
    order.sort((a, b) => (rank.get(a.slice(7)) ?? 1e9) - (rank.get(b.slice(7)) ?? 1e9));
  }
  const byDate = (a, b) => String(b.date).localeCompare(String(a.date)) || a.id.localeCompare(b.id);
  return order.map((k) => { const g = groups.get(k); g.items.sort(byDate); return g; });
}

/** Sankey 汇总流：每列都以「视频」为单位（每列合计 = 全部视频），线宽 = 视频数；颜色跟随来源项目或静 / 动。
 *  第二列「先静后动」= 视频学习笔记里看到的是静、动还是先静后动，后面各列能看出静与动各自流到哪里。 */
export function sankeyOf(model) {
  const idx = indexModel(model), C = model.counts;
  const cols = [
    { id: 'video', title: `① ${C.videos} 视频`, of: (v) => projectOf(v), nodes: Object.entries(PROJECT).map(([id, [name]]) => ({ id, name })) },
    { id: 'phase', title: '先静后动', of: (v) => v.phase || 'none',
      nodes: [{ id: 'still', name: '只看到静' }, { id: 'both', name: '先静后动' }, { id: 'motion', name: '只看到动' }, { id: 'none', name: '未归类', gap: true }] },
    { id: 'study', title: `② ${C.rounds} 轮 / ${C.reacodeFilesLinked} 文件`, of: (v) => (v.files.length ? 'files' : v.rounds.length ? 'rounds' : 'none'),
      nodes: [{ id: 'files', name: '学了轮次 + REACode 原版文件' }, { id: 'rounds', name: '只在学习轮次里学（无原版文件）', gap: true }, { id: 'none', name: '没学', gap: true }] },
    { id: 'rebuild', title: `③ ${C.rebuilt} 重构能力`, of: (v) => (!v.rebuilt.length ? 'none' : v.rebuilt.some((b) => idx.rebuilt.get(b)?.demo) ? 'demo' : 'plain'),
      nodes: [{ id: 'demo', name: '重构出能力 · 有演示页' }, { id: 'plain', name: '重构出能力 · 无演示页' }, { id: 'none', name: '未重构', gap: true }] },
    { id: 'tree', title: `④ ${C.branches} 分支 · ${C.lines} 线 · ${C.capabilities} 能力`, of: (v) => v.branch || 'none',
      nodes: [...model.branches.map((b) => ({ id: b.id, name: b.name })), { id: 'none', name: NO_TREE + '（补学候选）', gap: true }] },
  ];
  for (const c of cols) { for (const n of c.nodes) n.count = 0; const by = new Map(c.nodes.map((n) => [n.id, n])); for (const v of model.videos) by.get(c.of(v)).count++; c.nodes = c.nodes.filter((n) => n.count); }
  const links = [];
  for (let i = 0; i < cols.length - 1; i++) {
    const m = new Map();
    for (const v of model.videos) { const k = [projectOf(v), v.phase || 'none', cols[i].of(v), cols[i + 1].of(v)].join('|'); m.set(k, (m.get(k) || 0) + 1); }
    for (const [k, n] of m) { const [origin, phase, a, b] = k.split('|'); links.push({ col: i, origin, phase, from: a, to: b, n }); }
  }
  return { cols, links, total: model.videos.length };
}

const PH_RANK = { still: 0, both: 1, motion: 2, none: 3 };
const PHASE_COLOR = { still: '#5b7fa6', both: '#8a6bb0', motion: '#d0803a', none: '#b9b2a3' };
function drawSankey(host, model, { colorBy = 'project', phase = 'all' } = {}) {
  const { cols, links, total } = sankeyOf(model);
  const W = 1200, H = 340, TOP = 30, BAR = 14, GAP = 10, xs = cols.map((_, i) => 8 + i * ((W - 16 - BAR) / (cols.length - 1)));
  const k = Math.min(...cols.map((c) => (H - TOP - 6 - (c.nodes.length - 1) * GAP) / total));
  const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.classList.add('lf-sankey'); svg.dataset.total = total;
  const mk = (tag, attrs, text) => { const n = document.createElementNS(SVG, tag); for (const [a, v] of Object.entries(attrs)) n.setAttribute(a, v); if (text !== undefined) n.textContent = text; return n; };
  const pos = cols.map((c) => { let y = TOP; const m = new Map(); for (const n of c.nodes) { m.set(n.id, { y, h: n.count * k, out: y, in: y }); y += n.count * k + GAP; } return m; });
  const colOrder = cols.map((c) => new Map(c.nodes.map((n, i) => [n.id, i]))), originRank = new Map(Object.keys(PROJECT).map((p, i) => [p, i]));
  const sorted = links.slice().sort((a, b) => a.col - b.col || colOrder[a.col].get(a.from) - colOrder[a.col].get(b.from) || colOrder[a.col + 1].get(a.to) - colOrder[a.col + 1].get(b.to) || originRank.get(a.origin) - originRank.get(b.origin) || (PH_RANK[a.phase] - PH_RANK[b.phase]));
  const outY = new Map(), inY = new Map();
  for (const L of sorted) {
    const A = pos[L.col].get(L.from), h = L.n * k, ka = L.col + ':' + L.from; const y0 = outY.get(ka) ?? A.y; outY.set(ka, y0 + h); L.y0 = y0; L.h = h;
  }
  const byTarget = links.slice().sort((a, b) => a.col - b.col || colOrder[a.col + 1].get(a.to) - colOrder[a.col + 1].get(b.to) || colOrder[a.col].get(a.from) - colOrder[a.col].get(b.from) || originRank.get(a.origin) - originRank.get(b.origin) || (PH_RANK[a.phase] - PH_RANK[b.phase]));
  for (const L of byTarget) { const B = pos[L.col + 1].get(L.to), kb = (L.col + 1) + ':' + L.to; const y1 = inY.get(kb) ?? B.y; inY.set(kb, y1 + L.h); L.y1 = y1; }
  const flows = mk('g', { class: 'lf-sk-flows' });
  for (const L of links) {
    const x0 = xs[L.col] + BAR, x1 = xs[L.col + 1], mx = (x0 + x1) / 2;
    const d = `M${x0},${L.y0} C${mx},${L.y0} ${mx},${L.y1} ${x1},${L.y1} L${x1},${L.y1 + L.h} C${mx},${L.y1 + L.h} ${mx},${L.y0 + L.h} ${x0},${L.y0 + L.h} Z`;
    const dim = !phaseMatch(L.phase, phase);
    const p = mk('path', { d, fill: colorBy === 'phase' ? PHASE_COLOR[L.phase] : PROJECT[L.origin][1], class: 'lf-sk-flow' + (dim ? ' dim' : '') }); p.dataset.flow = `${cols[L.col].id}:${L.from}>${cols[L.col + 1].id}:${L.to}`; p.dataset.n = L.n; p.dataset.phase = L.phase;
    p.append(mk('title', {}, `${PROJECT[L.origin][0]} · ${PHASE[L.phase]?.[0] || ''}：${cols[L.col].nodes.find((n) => n.id === L.from).name} → ${cols[L.col + 1].nodes.find((n) => n.id === L.to).name} · ${L.n} 个视频`)); flows.append(p);
  }
  svg.append(flows);
  for (const [i, c] of cols.entries()) {
    const last = i === cols.length - 1;
    svg.append(mk('text', { x: last ? xs[i] + BAR : xs[i], y: 16, class: 'lf-sk-title', 'text-anchor': last ? 'end' : 'start' }, c.title));
    for (const n of c.nodes) {
      const P = pos[i].get(n.id), g = mk('g', { class: 'lf-sk-node' + (n.gap ? ' gap' : '') }); g.dataset.node = c.id + ':' + n.id; g.dataset.n = n.count;
      g.append(mk('rect', { x: xs[i], y: P.y, width: BAR, height: Math.max(1, P.h), rx: 2, fill: i === 0 ? PROJECT[n.id][1] : c.id === 'phase' ? PHASE_COLOR[n.id] : '' }));
      g.append(mk('text', { x: last ? xs[i] - 6 : xs[i] + BAR + 6, y: P.y + Math.max(P.h, 10) / 2 + 4, 'text-anchor': last ? 'end' : 'start' }, `${n.name} ${n.count}`));
      svg.append(g);
    }
  }
  host.append(svg);
  return svg;
}

function renderPanorama(wrap, { model, U, query, group, phase = 'all', onFocus, onGroup, onPhase = () => {}, onRun }) {
  const idx = indexModel(model), C = model.counts, q = query.toLowerCase(), hit = (o) => !q || JSON.stringify(o).toLowerCase().includes(q);
  const SM = C.stillMotion || null;
  wrap.classList.add('lf-pano'); wrap.dataset.group = group; wrap.dataset.phase = phase;
  // 汇总：四段全通 / 到重构未全通 / 未重构 / 未进能力树（补学候选）—— 全部来自 model.counts
  const sum = el('div', undefined, 'lf-summary');
  const chip = (key, n, label, cls = '') => { const c = el('span', undefined, 'lf-chip ' + cls); c.dataset.metric = key; c.append(el('b', String(n)), ' ' + label); return c; };
  sum.append(chip('full', C.videosFullChain, '四段全通（轮次 + 原版文件 + 重构能力 + 可执行能力）', 'ok'),
    chip('partial', C.videosRebuiltPartial, `到了重构、未全通（${C.videosRebuilt} − ${C.videosFullChain}）`),
    chip('notRebuilt', C.gapNotRebuilt ?? C.videosNotRebuilt, '还没重构（不含判不适用）', 'bad'), chip('noCap', C.gapNoCap ?? C.videosNoCap, '没进能力树（无可执行能力，不含判不适用）', 'bad'),
    chip('na', C.videosNA || 0, '判不适用（展示片 / 广告 / 无法解码，分诊依据见 video-triage.json）'));
  const gapList = (title, list, role) => {
    const d = el('details', undefined, 'lf-gaps'); d.dataset.role = role; d.append(el('summary', `${title} ${list.length} 个 · ${role === 'na' ? '不计入缺口' : '补学候选'}`));
    const ul = el('ul');
    for (const v of list) { const li = el('li'), a = el('a', v.title); a.href = '#'; a.dataset.video = v.id; a.onclick = (e) => { e.preventDefault(); onFocus({ type: 'video', id: v.id }); };
      const stop = !v.rebuilt.length ? '停在初学' : v.rebuilt.length && !v.caps.length ? `停在重构（${v.rebuilt.map((b) => idx.rebuilt.get(b)?.name).filter(Boolean).join('、')}）` : '';
      li.append(el('small', (v.date || '') + ' '), a, el('small', role === 'na' ? ` · 判不适用：${v.triage?.basis || ''}` : ` · ${v.statusLabel || ''}${stop ? ' · ' + stop : ''}`)); ul.append(li); }
    d.append(ul); return d;
  };
  const byDate = (a, b) => String(b.date).localeCompare(String(a.date));
  const isNA = (v) => v.triage?.verdict === 'na';
  sum.append(gapList('没进能力树的视频', model.videos.filter((v) => !v.caps.length && !isNA(v)).sort(byDate), 'no-cap'), gapList('还没重构的视频', model.videos.filter((v) => !v.rebuilt.length && !isNA(v)).sort(byDate), 'not-rebuilt'),
    gapList('判不适用的视频', model.videos.filter(isNA).sort(byDate), 'na'));
  wrap.append(sum);
  // 先静后动：看片子先看不动的、再看动的；代码、重构能力、能力树同口径（数字都来自 model.counts.stillMotion）
  if (SM) {
    const sm = el('div', undefined, 'lf-stillmotion'); sm.dataset.role = 'still-motion';
    sm.append(el('strong', '先静后动'), el('span', '：'));
    const pbar = el('span', undefined, 'lf-phasebar');
    for (const [k, label] of [['all', '全部'], ['still', '静 · 不动的'], ['motion', '动 · 动的']]) { const b = el('button', label); b.dataset.phase = k; if (k === phase) b.classList.add('primary'); b.onclick = () => onPhase(k); pbar.append(b); }
    const line = (k, txt) => { const x = el('span', txt, 'lf-sm-item'); x.dataset.sm = k; return x; };
    sm.append(pbar,
      line('videos', `视频 静 ${SM.videos.still} · 先静后动 ${SM.videos.both} · 动 ${SM.videos.motion} · 未归类 ${SM.videos.none}${SM.videos.supplemented ? `（其中 ${SM.videos.supplemented} 个按原文补注）` : ''}（笔记 静 ${SM.notes.still} 条 / 动 ${SM.notes.motion} 条 / 无依据 ${SM.notes.unsortedNoBasis} 条）`),
      line('files', `REACode ${C.reacodeFiles} 文件：静层 ${SM.reacodeFiles.still} · 动层 ${SM.reacodeFiles.motion} · 静动混合 ${SM.reacodeFiles.mixed} · 无信号 ${SM.reacodeFiles.none}`),
      line('rebuilt', `重构能力 静 ${SM.rebuilt.still} · 动 ${SM.rebuilt.motion}`),
      line('caps', `可执行能力 静 ${SM.caps.still} · 动 ${SM.caps.motion}（动态能力都有静态前置，孤儿 ${SM.prereqs.orphans}）`));
    wrap.append(sm);
  }
  const sk = el('div', undefined, 'lf-sankey-wrap'); wrap.append(sk); drawSankey(sk, model, { colorBy: phase === 'all' ? 'project' : 'phase', phase });
  sk.append(el('p', '线宽 = 视频数，颜色 = ' + (phase === 'all' ? '来源项目' : '静（蓝）/ 先静后动（紫）/ 动（橙）') + '；每列都以视频计（每列合计 ' + C.videos + '），红色节点是掉队的地方。', 'muted lf-sk-note'));
  // 分组切换
  const gbar = el('div', undefined, 'lf-groupbar'); gbar.append(el('span', '视频分组：'));
  for (const [g, label] of [['branch', '按能力树分支'], ['line', '按能力线'], ['round', '按学习轮次']]) { const b = el('button', label); b.dataset.group = g; if (g === group) b.classList.add('primary'); b.onclick = () => onGroup(g); gbar.append(b); }
  wrap.append(gbar);
  // 四列完整列表（可滚动 + 分组折叠，不截断）
  const grid = el('div', undefined, 'lf-grid lf-pano-grid'); wrap.append(grid);
  const col = (id, title) => { const c = el('div', undefined, 'lf-col'); c.dataset.col = id; c.append(el('h3', title)); grid.append(c); return c; };
  const box = (c, label, n, key, open = true) => { const d = el('details', undefined, 'lf-group'); d.open = open; d.dataset.group = key; d.append(el('summary', `${label} · ${n}`)); c.append(d); return d; };
  const node = (kind, id, cls) => { const n = el('div', undefined, 'lf-node ' + cls); n.dataset.node = kind + ':' + id; n.tabIndex = 0;
    n.onclick = () => onFocus({ type: kind, id }); n.onkeydown = (e) => { if (e.key === 'Enter') onFocus({ type: kind, id }); }; return n; };
  const ok = (ph) => phaseMatch(ph || 'none', phase);
  const vids = model.videos.filter((v) => hit(v) && ok(v.phase));
  const c1 = col('video', `① 视频 · ${vids.length}${q ? ' / ' + C.videos : ''}`);
  for (const g of groupVideos(model, group, vids)) {
    const d = box(c1, g.label, g.items.length, g.key);
    for (const v of g.items) {
      const n = node('video', v.id, 'lf-video lf-compact' + (v.full ? ' is-full' : '') + (!v.caps.length ? ' is-gap' : '')), img = el('img'); img.loading = 'lazy'; img.alt = ''; img.src = U.thumb(v);
      const t = el('div', undefined, 'lf-txt'), chain = el('span', '', 'lf-chain');
      chain.textContent = [v.rounds.length, v.files.length, v.rebuilt.length, v.caps.length].map((x, i) => (x ? '①②③④'[i] : '·')).join('');
      chain.title = '四段：①轮次 ②原版文件 ③重构能力 ④可执行能力（· = 缺）';
      n.dataset.phase = v.phase || 'none';
      t.append(el('strong', v.title), el('small', `${v.date || ''} · ${PROJECT[projectOf(v)][0]}`)); n.append(img, t, phaseBadge(v.phase || 'none', `静 ${v.still?.length || 0} 条 · 动 ${v.motion?.length || 0} 条`), chain); d.append(n);
    }
  }
  const c2 = col('study', `② 初学 REACode · ${C.rounds} 轮 / ${C.reacodeFilesLinked} 文件`);
  const rounds = model.rounds.filter(hit), rd = box(c2, '学习轮次', rounds.length, 'rounds');
  for (const r of rounds) { const n = node('round', r.id, 'lf-round'); const [rh, rt] = roundParts(r); n.append(el('strong', rh), el('span', rt), el('small', `${r.videos.length} 条视频`)); rd.append(n); }
  const fileGroups = new Map(); for (const f of model.files.filter((f) => hit(f) && ok(f.phase))) { const top = f.path.includes('/') ? f.path.split('/')[0] + '/' : '（根目录 lab 页）'; if (!fileGroups.has(top)) fileGroups.set(top, []); fileGroups.get(top).push(f); }
  for (const [top, list] of [...fileGroups].sort((a, b) => b[1].length - a[1].length)) {
    const d = box(c2, 'REACode ' + top, list.length, 'files:' + top, false);
    for (const f of list) { const n = node('file', f.path, 'lf-file'); n.dataset.phase = f.phase || 'none'; n.append(phaseBadge(f.phase), el('code', f.path), el('small', `${f.kind || ''} · ${f.state || ''} · ${f.videos.length} 视频`)); d.append(n); }
  }
  const c3 = col('rebuild', `③ 重构能力 · ${C.rebuilt}`);
  const rebBranch = (b) => { const l = b.caps.map((c) => idx.caps.get(c)?.lines[0]).find(Boolean); return l ? idx.lineBranch.get(l)?.id : null; };
  const reb = model.rebuilt.filter((b) => hit(b) && ok(b.phase)), rg = new Map();
  for (const b of reb) { const k = rebBranch(b) || 'none'; if (!rg.has(k)) rg.set(k, []); rg.get(k).push(b); }
  for (const k of [...model.branches.map((b) => b.id), 'none']) {
    const list = rg.get(k); if (!list?.length) continue;
    const d = box(c3, k === 'none' ? NO_TREE + '（补学候选）' : idx.branches.get(k)?.name || k, list.length, 'branch:' + k);
    for (const b of list.sort((a, c) => (!!c.demo - !!a.demo) || c.videos.length - a.videos.length)) {
      const n = node('rebuilt', b.id, 'lf-rebuilt lf-compact');
      if (b.shots[0]) { const img = el('img'); img.loading = 'lazy'; img.alt = ''; img.src = U.ref(b.shots[0]); n.append(img); }
      n.dataset.phase = b.phase || 'none';
      const t = el('div', undefined, 'lf-txt'); t.append(el('strong', b.name), el('small', `${b.demo ? '▶ 有演示 · ' : ''}${b.videos.length} 视频 → ${b.caps.length} 能力`)); n.append(t, phaseBadge(b.phase)); d.append(n);
    }
  }
  const c4 = col('tree', `④ 能力树 · ${C.branches} 分支 / ${C.lines} 线 / ${C.capabilities} 能力`);
  const caps = model.caps.filter((c) => hit(c) && ok(c.phase));
  for (const br of model.branches) {
    const inBr = caps.filter((c) => br.lines.includes(c.line)); if (!inBr.length) continue;
    const d = box(c4, br.name, inBr.length, 'branch:' + br.id);
    for (const lid of br.lines) {
      const list = inBr.filter((c) => c.line === lid); if (!list.length) continue;
      const ns = list.filter((c) => c.phase === 'still').length;
      const h = node('line', lid, 'lf-line'); h.append(el('strong', idx.lines.get(lid)?.name || lid), el('small', `${list.length} 个能力 · 静 ${ns} → 动 ${list.length - ns}`)); d.append(h);
      for (const c of lineCaps(model, lid, list)) { const n = capNode(node, c, onRun, idx); n.append(practiceBadge(c), capRunButton(c, onRun)); d.append(n); }
    }
  }
  const loose = caps.filter((c) => !c.line || !idx.lineBranch.has(c.line));
  if (loose.length) { const d = box(c4, '未归能力线', loose.length, 'loose'); for (const c of loose) { const n = capNode(node, c, onRun, idx); n.append(practiceBadge(c), capRunButton(c, onRun)); d.append(n); } }
  wrap.dataset.videos = c1.querySelectorAll('.lf-node').length;
  return { redraw: () => {} };
}

// 「第 12 轮 B（2026-10-31 16:59–17:20）：…」→ ['第 12 轮 B', '…']。括号里有时间冒号、也会嵌套，按括号配对截；正文为空时退回括号里去掉时间的部分。
export function roundParts(r) {
  const t = String(r.title || ''), m = t.match(/^(第\s*\d+\s*轮(?:\s*[A-Z])?)\s*/);
  const tidy = (x) => x.replace(/\*\*/g, '').replace(/^[\s：:—–\-]+/, '').trim();
  if (!m) return [r.round ? `第 ${r.round} 轮` : '学习轮次', tidy(t) || t];
  let i = m[0].length, inner = '';
  if (t[i] === '（' || t[i] === '(') { let d = 0, j = i; for (; j < t.length; j++) { if (t[j] === '（' || t[j] === '(') d++; else if ((t[j] === '）' || t[j] === ')') && !--d) break; } inner = t.slice(i + 1, j); i = j + 1; }
  const rest = tidy(t.slice(i)) || tidy(inner.replace(/^[\d\-:：–\s]*(起跑)?[，,]?\s*/, ''));
  return [m[1].replace(/\s+/g, ' '), rest || t];
}

export function nameOf(model, f) {
  const idx = indexModel(model);
  if (!f) return '';
  if (f.type === 'video') return idx.videos.get(f.id)?.title || f.id;
  if (f.type === 'round') { const r = idx.rounds.get(f.id); return r ? roundLabel(r) : f.id; }
  if (f.type === 'file') return f.id;
  if (f.type === 'rebuilt') return idx.rebuilt.get(f.id)?.name || f.id;
  if (f.type === 'cap') return idx.caps.get(f.id)?.name || f.id;
  if (f.type === 'line') return idx.lines.get(f.id)?.name || f.id;
  return f.id;
}

/* ---------------- 逐个视频 ---------------- */
export function renderVideoWalk(host, { model, repoRoot, refRoot, videoId, onNav = () => {}, onRun = null, onFocus = () => {}, verdicts = null }) {
  const idx = indexModel(model), U = urls({ repoRoot, refRoot });
  const list = model.videos.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.id.localeCompare(b.id));
  let i = Math.max(0, list.findIndex((v) => v.id === videoId)); if (!videoId) i = Math.max(0, list.findIndex((v) => v.id === defaultVideo(model)));
  const v = list[i];
  host.replaceChildren();
  const wrap = el('section', undefined, 'lw'); wrap.dataset.view = 'video'; wrap.dataset.video = v.id; host.append(wrap);
  // 导航
  const nav = el('div', undefined, 'lw-nav');
  const prev = el('button', '← 上一个视频'), next = el('button', '下一个视频 →'), pos = el('span', `第 ${i + 1} / ${list.length} 个`, 'lw-pos');
  prev.disabled = i === 0; next.disabled = i === list.length - 1; prev.dataset.walk = 'prev'; next.dataset.walk = 'next';
  prev.onclick = () => onNav(list[i - 1].id); next.onclick = () => onNav(list[i + 1].id);
  const pick = el('select'); pick.setAttribute('aria-label', '跳到视频');
  const optText = (j, x) => `${verdicts?.get(x.id) ? VERDICT_MARK[verdicts.get(x.id).verdict] + ' ' : ''}${j + 1}. ${x.date || ''} ${x.title}`;
  for (const [j, x] of list.entries()) { const o = el('option', optText(j, x)); o.value = x.id; if (x.id === v.id) o.selected = true; pick.append(o); }
  pick.onchange = () => onNav(pick.value);
  const back = el('button', '看它在管线里的连线'); back.onclick = () => onFocus({ type: 'video', id: v.id });
  nav.append(prev, pos, next, pick, back); wrap.append(nav);
  const verdictHost = el('section', undefined, 'lw-verdict'); verdictHost.dataset.role = 'verdict'; if (verdicts) wrap.append(verdictHost);
  document.onkeydown = (e) => { if (!wrap.isConnected) { document.onkeydown = null; return; } if (e.target.closest?.('input,select,textarea')) return; if (e.key === 'ArrowLeft' && i > 0) onNav(list[i - 1].id); if (e.key === 'ArrowRight' && i < list.length - 1) onNav(list[i + 1].id); };
  const step = (no, title, means) => { const s = el('section', undefined, 'lw-step'); s.dataset.step = no; const h = el('h3'); h.append(el('span', '①②③④⑤'[no - 1], 'lf-stage-no'), title); s.append(h, el('p', means, 'lw-means')); wrap.append(s); return s; };
  // ① 视频
  const s1 = step(1, '视频 · 看到的效果', '作者发布的原帖；本地有 mp4 就直接播放，没有就看缩略帧并点原链接。');
  const media = el('div', undefined, 'lw-media'), vid = el('video'); vid.controls = true; vid.loop = true; vid.muted = true; vid.playsInline = true; vid.poster = U.thumb(v); vid.preload = 'metadata';
  vid.src = U.repo(v.local); vid.onerror = () => { const img = el('img'); img.src = U.thumb(v); img.alt = v.title; vid.replaceWith(img); media.dataset.fallback = 'thumb'; };
  media.append(vid);
  const info = el('div', undefined, 'lw-info');
  const a = el('a', '原帖 ↗ ' + v.url.replace('https://', '')); a.href = v.url; a.target = '_blank'; a.rel = 'noopener';
  info.append(el('h2', v.title), el('p', `${v.date || '日期未知'} · ${v.project || ''} · ${v.statusLabel || ''}${v.frames ? ' · ' + v.frames + ' 帧' : ''}`, 'muted'));
  if (v.caption) info.append(el('blockquote', v.caption));
  info.append(a); media.append(info); s1.append(media);
  // 先静后动：先写看到的不动的，再写动的；没有依据的条目单列，不编造
  const obs = el('div', undefined, 'lw-sm'); obs.dataset.role = 'still-motion'; obs.dataset.phase = v.phase || 'none';
  const colSM = (k, title, items) => {
    const c = el('div', undefined, 'lw-sm-col ph-' + k); c.dataset.phase = k; c.append(el('h4', `${title} · ${items.length} 条`));
    if (!items.length) c.append(el('p', k === 'still' ? '笔记里没写到不动的部分。' : '笔记里没写到动的部分。', 'muted'));
    const ul = el('ul', undefined, 'lw-list'); for (const x of items) { const li = el('li', x.text); if (x.by?.length) li.append(el('small', ' ← ' + x.by.join(' / '), 'muted')); if (x.quote) li.append(el('small', ` 「${x.quote}」`, 'muted lw-quote')); if (x.both) li.classList.add('is-both'); ul.append(li); } c.append(ul); return c;
  };
  obs.append(colSM('still', '① 先看静 · 不动的（地形 / 建筑 / 构图 / 配色 / 光照 / 材质）', v.still || []), el('span', '→', 'lf-arrow'), colSM('motion', '② 再看动 · 动的（浪 / 云 / 单位 / 粒子 / 镜头 / 生长）', v.motion || []));
  const nob = (v.unsorted || []).filter((x) => x.kind === 'nobasis'), logs = (v.unsorted || []).length - nob.length;
  if (nob.length || logs) { const d = el('details', undefined, 'lw-sm-none'); d.dataset.role = 'unsorted'; d.append(el('summary', `未归类 ${nob.length} 条（没有静 / 动依据，不编造）${logs ? ` · 另有 ${logs} 条学习过程日志` : ''}`)); const ul = el('ul', undefined, 'lw-list'); for (const x of nob) ul.append(el('li', x.text)); d.append(ul); obs.append(d); }
  s1.append(obs);
  // ② 学习
  const s2 = step(2, '初学 REACode · 第一次学会', 'STUDY-INDEX 里学这条视频的轮次，学到了什么，以及落在 REACode 的原版实现 / 实验文件。');
  if (v.learned) s2.append(el('p', v.learned, 'lw-learned'));
  if (v.verdict) s2.append(el('p', '判定：' + v.verdict, 'muted'));
  const rl = el('ul', undefined, 'lw-list');
  for (const r of v.rounds.map((x) => idx.rounds.get(x)).filter(Boolean)) rl.append(el('li', roundLabel(r)));
  if (rl.children.length) s2.append(el('h4', `学习轮次 ${rl.children.length}`), rl); else s2.append(el('p', 'STUDY-INDEX 没有专门的学习轮次记录（只在学习库 data.js 里登记）。', 'muted'));
  if (v.files.length) { const fl = el('ul', undefined, 'lw-list'); for (const p of v.files) { const li = el('li'), l = el('a', p); l.href = U.reacode(p); l.target = '_blank'; l.rel = 'noopener'; li.append(l, el('small', ' ' + (idx.files.get(p)?.state || ''))); fl.append(li); } s2.append(el('h4', `REACode 原版文件 ${v.files.length}`), fl); }
  // ③ 重构能力
  const s3 = step(3, '重构能力 · 重新构造出来的能力', '把学到的东西重新构造成一个能力：能做什么、能跑的演示、和视频同效果的截图对照。');
  const rebuilt = v.rebuilt.map((x) => idx.rebuilt.get(x)).filter(Boolean);
  if (!rebuilt.length) s3.append(el('p', '这条视频还没有重新构造出独立的能力（学到了，但没有成形的演示 / 模块）。', 'lw-gap'));
  for (const b of orderStill(rebuilt)) s3.append(rebuiltCard(b, U, { compareThumb: U.thumb(v) }));
  // ④ 能力树位置
  const s4 = step(4, '能力树位置', '重构能力归到哪个分支、哪条能力线；可执行能力能一键送进系统工坊。');
  const caps = orderStill(v.caps.map((x) => idx.caps.get(x)).filter(Boolean));
  const lines = [...new Set([...caps.flatMap((c) => c.lines), ...v.lines])];
  const tl = el('ul', undefined, 'lw-list');
  for (const l of lines) { const L = idx.lines.get(l); if (!L) continue; const li = el('li'); li.append(el('small', (idx.lineBranch.get(l)?.name || '') + ' › '), el('strong', L.name)); const cs = caps.filter((c) => c.lines.includes(l)); if (cs.length) li.append(el('span', ' · ' + cs.map((c) => `${PHASE[c.phase]?.[0] || ''}·${c.name}`).join(' → '), 'muted')); tl.append(li); }
  if (tl.children.length) s4.append(tl); else s4.append(el('p', '没有归到能力线。', 'lw-gap'));
  // ⑤ 系统工坊实践
  const s5 = step(5, '系统工坊实践检验', '每个可执行能力都在系统工坊真跑一次：同一条加入路由 → 改造 Worker 生成候选 → 验证 Worker 验证 → 实景预览 → 放弃候选。');
  if (!caps.length) s5.append(el('p', '没有可执行能力，无法实践检验。', 'lw-gap'));
  for (const c of caps) {
    const row = el('div', undefined, 'lw-cap'); row.dataset.cap = c.id;
    row.dataset.phase = c.phase || 'none';
    const t = el('div', undefined, 'lf-txt'); t.append(phaseBadge(c.phase), el('strong', c.name), el('code', c.id), el('span', ` L${c.level} · ${c.tier}/${c.layer}`, 'muted'), practiceBadge(c));
    if (c.phase === 'motion' && c.requires?.length) t.append(el('small', '前置静态能力：' + c.requires.map((x) => idx.caps.get(x)?.name || x).join('、'), 'lw-detail'));
    if (c.practice?.detail) t.append(el('small', c.practice.detail, 'lw-detail'));
    row.append(t);
    const shot = c.practice?.shot || c.e2eShots?.[0];
    if (shot) { const img = el('img'); img.loading = 'lazy'; img.alt = c.name + ' 实景'; img.src = U.repo(shot); row.append(img); }
    row.append(capRunButton(c, onRun)); s5.append(row);
  }
  if (verdicts) renderVerdictBar(verdictHost, { v, caps, store: verdicts, total: list.length, onDecided: () => { const j = list.findIndex((x) => x.id === v.id); pick.options[j].textContent = optText(j, v); } });
  return { index: i, total: list.length, id: v.id };
}

/* ---------------- P7 用户裁决（⑧ 只由这里的点击产生） ---------------- */
const VERDICT_MARK = { adopt: '✓', reject: '✗', discuss: '💬' };
export function renderVerdictBar(host, { v, caps, store, total, onDecided = () => {} }) {
  const draw = (status = null) => {
    host.replaceChildren();
    const cur = store.get(v.id), sum = summarize(store.doc(), total);
    host.dataset.verdict = cur?.verdict || 'none';
    const h = el('h3'); h.append(el('span', '⑧', 'lf-stage-no'), '你的裁决 · 用户采用'); host.append(h);
    host.append(el('p', '只有你在这里点的才算 ⑧「用户采用」；页面和生成脚本都不会自动标注。采用时勾选这条视频里你认可的能力。', 'lw-means'));
    const prog = el('p', `已裁决 ${sum.decided} / ${sum.total} 个视频 · ✓ 采用 ${sum.adopt} · ✗ 不采用 ${sum.reject} · 💬 待讨论 ${sum.discuss}`, 'lw-verdict-progress'); prog.dataset.role = 'verdict-progress'; host.append(prog);
    const capBox = el('div', undefined, 'lw-verdict-caps'); capBox.dataset.role = 'verdict-caps';
    const chosen = new Set(cur?.verdict === 'adopt' ? cur.caps : caps.map((c) => c.id));
    for (const c of caps) { const lab = el('label'), cb = el('input'); cb.type = 'checkbox'; cb.value = c.id; cb.checked = chosen.has(c.id); lab.append(cb, ` ${PHASE[c.phase]?.[0] || ''}·${c.name} `, el('code', c.id)); capBox.append(lab); }
    if (!caps.length) capBox.append(el('small', '这条视频没有可执行能力：只能「不采用」或「待讨论」。', 'muted'));
    host.append(capBox);
    const note = el('textarea'); note.rows = 2; note.placeholder = '备注（讨论要点、为什么不采用…）'; note.value = cur?.note || ''; note.dataset.role = 'verdict-note'; host.append(note);
    const bar = el('div', undefined, 'lw-verdict-bar');
    const decide = async (verdict) => {
      const picked = [...capBox.querySelectorAll('input:checked')].map((x) => x.value);
      for (const b of bar.querySelectorAll('button')) b.disabled = true;
      const r = await store.decide({ video: v.id, verdict, caps: verdict === 'adopt' ? picked : [], note: note.value });
      if (r.ok) onDecided(r);
      draw(r);
    };
    for (const [k, label] of Object.entries(VERDICTS)) { const b = el('button', label); b.dataset.verdict = k; if (k === 'adopt' && !caps.length) b.disabled = true; if (cur?.verdict === k) b.classList.add('is-on'); b.onclick = () => decide(k); bar.append(b); }
    const undo = el('button', '撤销'); undo.dataset.verdict = 'clear'; undo.disabled = !cur; undo.onclick = () => decide('clear'); bar.append(undo);
    const exp = el('button', `导出本机裁决（${store.localCount()}）`); exp.dataset.role = 'verdict-export'; exp.disabled = !store.localCount();
    exp.onclick = () => { const blob = new Blob([JSON.stringify(store.exportLocal(), null, 1)], { type: 'application/json' }); const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'video-verdicts-local.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
    bar.append(exp); host.append(bar);
    const st = el('p', undefined, 'lw-verdict-status'); st.dataset.role = 'verdict-status';
    if (status && !status.ok) { st.textContent = '没有记录：' + status.reason; st.dataset.state = 'error'; }
    else if (status?.persisted === 'catalog') { st.textContent = '已写回 catalog（video-verdicts.json / adoptions.json）。重跑 build-capability-maturity 后 ⑧ 计入。'; st.dataset.state = 'catalog'; }
    else if (status?.persisted === 'local' || (cur && !store.inCatalog(v.id))) { st.textContent = `只存在本机浏览器（${status?.reason || '还没写回 catalog'}）：点「导出本机裁决」，再用 node tools/refactor/import-video-verdicts.mjs <文件> 导入 catalog。`; st.dataset.state = 'local'; }
    else if (cur) { st.textContent = '这条裁决已在 catalog 里。'; st.dataset.state = 'catalog'; }
    else { st.textContent = '还没裁决。'; st.dataset.state = 'none'; }
    host.append(st);
  };
  draw();
}

function rebuiltCard(b, U, { compareThumb = null } = {}) {
  const card = el('article', undefined, 'lr-card'); card.dataset.rebuilt = b.id;
  const h = el('header'); h.append(phaseBadge(b.phase), el('strong', b.name));
  if (b.demo) { const a = el('a', '▶ 打开演示'); a.href = U.ref(b.demo); a.target = '_blank'; a.rel = 'noopener'; a.className = 'lr-demo'; h.append(a); } else h.append(el('small', '无独立演示页', 'muted'));
  card.append(h);
  if (b.does.length) { const ul = el('ul', undefined, 'lr-does'); for (const d of b.does.slice(0, 4)) ul.append(el('li', d)); card.append(ul); }
  const shots = el('div', undefined, 'lr-shots');
  if (compareThumb && b.shots[0]) { const f = el('figure'); const i1 = el('img'); i1.src = compareThumb; i1.loading = 'lazy'; f.append(i1, el('figcaption', '视频帧')); shots.append(f); }
  for (const s of b.shots.slice(0, compareThumb ? 2 : 3)) { const f = el('figure'), img = el('img'); img.src = U.ref(s); img.loading = 'lazy'; img.alt = b.name; f.append(img, el('figcaption', '重构效果')); shots.append(f); }
  if (shots.children.length) card.append(shots);
  const more = el('details', undefined, 'lr-code'); more.append(el('summary', `代码与对账（${b.modules.length} 个模块 · ${b.files.length} 个原版文件）`));
  for (const m of b.modules) more.append(el('code', m));
  for (const f of b.files) more.append(el('code', 'REACode/' + f));
  card.append(more);
  return card;
}

const orderStill = (list) => { const r = { still: 0, motion: 1 }; return list.map((x, i) => [x, i]).sort((a, b) => (r[a[0].phase] ?? 0) - (r[b[0].phase] ?? 0) || a[1] - b[1]).map((x) => x[0]); };

/* ---------------- 重构能力卡片 ---------------- */
export function renderRebuilt(host, { model, repoRoot, refRoot, query = '', onFocus = () => {} }) {
  const idx = indexModel(model), U = urls({ repoRoot, refRoot }), q = query.toLowerCase();
  host.replaceChildren();
  const wrap = el('section', undefined, 'lr'); wrap.dataset.view = 'rebuilt'; host.append(wrap);
  const list = model.rebuilt.filter((b) => !q || JSON.stringify(b).toLowerCase().includes(q)).sort((a, b) => (!!b.demo - !!a.demo) || b.shots.length - a.shots.length);
  wrap.append(el('p', `${list.length} / ${model.counts.rebuilt} 个重构能力 · ${model.counts.rebuiltWithDemo} 个有演示页 · ${model.counts.rebuiltWithShots} 个有效果截图 · ${model.counts.rebuiltInTree} 个已落到能力树`, 'muted'));
  const grid = el('div', undefined, 'lr-grid'); wrap.append(grid);
  for (const b of list) {
    const card = rebuiltCard(b, U, { compareThumb: b.videos[0] ? U.thumb(idx.videos.get(b.videos[0]) || { thumb: '' }) : null });
    const foot = el('footer');
    const tr = el('button', `追溯：${b.videos.length} 视频 → ${b.caps.length} 能力`); tr.onclick = () => onFocus({ type: 'rebuilt', id: b.id });
    foot.append(tr); card.append(foot); grid.append(card);
  }
  if (!list.length) wrap.append(el('p', '没有匹配的重构能力。'));
}
