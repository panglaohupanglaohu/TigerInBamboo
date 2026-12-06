// r63 学习管线主视图：视频（看到的效果）→ 初学 REACode（第一次学会）→ 重构能力（重新构造出来的能力）→ 能力树（可执行能力接系统工坊）。
// 唯一数据源 catalog/learning-pipeline.json（tools/refactor/build-learning-pipeline.mjs 生成）；这里只渲染、不另算数字。
// 三个视图：renderLearningFlow（四列管线 + 点任一节点聚焦 + SVG 连线双向追溯）、renderVideoWalk（逐个视频）、renderRebuilt（重构能力卡片）。
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
const SVG = 'http://www.w3.org/2000/svg';
const LIMIT = 40;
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
  const M = { direct: ['✓ 实践通过', 'ok'], 'with-fix': ['✓ 补齐后通过', 'ok'], 'with-chain': ['✓ 整链通过', 'ok'], exempt: ['✓ 整链通过 · 分支豁免', 'ok'], 'no-target': ['◐ 已执行 · 本场景无目标', 'idle'], fail: ['✗ 实践未过', 'bad'] };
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

/* ---------------- 四列管线 ---------------- */
export function renderLearningFlow(host, { model, repoRoot, refRoot, focus = null, query = '', onFocus = () => {}, onRun = null, onWalk = () => {}, onRebuilt = () => {} }) {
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
  const walk = el('button', '▶ 逐个视频看', 'primary lf-walk'); walk.onclick = () => onWalk(focus?.type === 'video' ? focus.id : null);
  const clear = el('button', '显示全部'); clear.onclick = () => onFocus(null); clear.hidden = !focus;
  const s = el('input'); s.type = 'search'; s.placeholder = '搜索视频 / 文件 / 能力 / 能力线'; s.value = query; s.className = 'lf-search';
  s.onkeydown = (e) => { if (e.key === 'Enter') onFocus(focus, s.value.trim()); };
  bar.append(crumb, s, clear, walk); wrap.append(bar);
  const R = relatedOf(model, focus);
  if (focus) {
    const label = { video: '视频', round: '学习轮次', file: 'REACode 文件', rebuilt: '重构能力', cap: '可执行能力', line: '能力线' }[focus.type];
    crumb.textContent = `聚焦${label}：${nameOf(model, focus)} · 关联 ${R.videos.size} 视频 → ${R.rounds.size} 轮 / ${R.files.size} 文件 → ${R.rebuilt.size} 重构能力 → ${R.caps.size} 能力（${R.lines.size} 条线）`;
  } else crumb.textContent = '点任一视频、学习轮次、文件、重构能力或能力，顺着连线看它的来龙去脉。';
  const q = query.toLowerCase(), hit = (o) => !q || JSON.stringify(o).toLowerCase().includes(q);
  const grid = el('div', undefined, 'lf-grid' + (focus ? ' focused' : '')); wrap.append(grid);
  const svg = document.createElementNS(SVG, 'svg'); svg.classList.add('lf-wires'); grid.append(svg);
  const col = (id, title) => { const c = el('div', undefined, 'lf-col'); c.dataset.col = id; c.append(el('h3', title)); grid.append(c); return c; };
  const more = (c, n) => { if (n > 0) c.append(el('p', `还有 ${n} 条：用搜索或点一个节点聚焦`, 'lf-more muted')); };
  const node = (kind, id, cls) => { const n = el('div', undefined, 'lf-node ' + cls); n.dataset.node = kind + ':' + id; n.tabIndex = 0; if (focus && focus.type === kind && focus.id === id) n.classList.add('is-focus');
    n.onclick = () => onFocus({ type: kind, id }); n.onkeydown = (e) => { if (e.key === 'Enter') onFocus({ type: kind, id }); }; return n; };
  // ① 视频
  const c1 = col('video', '① 视频 · 看到的效果');
  const vids = (R ? model.videos.filter((v) => R.videos.has(v.id)) : model.videos.filter(hit)).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  for (const v of vids.slice(0, LIMIT)) {
    const n = node('video', v.id, 'lf-video'), img = el('img'); img.loading = 'lazy'; img.alt = ''; img.src = U.thumb(v);
    const t = el('div', undefined, 'lf-txt'); t.append(el('strong', v.title), el('small', `${v.date || ''} · ${v.statusLabel || ''}`));
    n.append(img, t); c1.append(n);
  }
  more(c1, vids.length - LIMIT);
  // ② 初学 REACode：轮次 + 文件
  const c2 = col('study', '② 初学 REACode · 第一次学会');
  const rounds = R ? model.rounds.filter((r) => R.rounds.has(r.id)) : model.rounds.filter(hit);
  for (const r of rounds.slice(0, LIMIT)) { const n = node('round', r.id, 'lf-round'); n.append(el('strong', r.round ? `第 ${r.round} 轮` : '学习轮次'), el('span', String(r.title).replace(/^第\s*\d+\s*轮[（(]?[^）)：:]*[）)]?[：:]?\s*/, '') || r.title), el('small', `${r.videos.length} 条视频`)); c2.append(n); }
  more(c2, rounds.length - LIMIT);
  if (R || q) {
    const files = R ? model.files.filter((f) => R.files.has(f.path)) : model.files.filter((f) => f.videos.length && hit(f));
    if (files.length) c2.append(el('h4', `REACode 原版文件 ${files.length}`));
    for (const f of files.slice(0, LIMIT)) { const n = node('file', f.path, 'lf-file'); n.append(el('code', f.path), el('small', `${f.kind || ''} · ${f.state || ''}`)); c2.append(n); }
    more(c2, files.length - LIMIT);
  }
  // ③ 重构能力
  const c3 = col('rebuild', '③ 重构能力 · 重新构造出来的能力');
  const reb = (R ? model.rebuilt.filter((b) => R.rebuilt.has(b.id)) : model.rebuilt.filter(hit)).slice().sort((a, b) => (!!b.demo - !!a.demo) || b.videos.length - a.videos.length);
  for (const b of reb.slice(0, LIMIT)) {
    const n = node('rebuilt', b.id, 'lf-rebuilt');
    if (b.shots[0]) { const img = el('img'); img.loading = 'lazy'; img.alt = ''; img.src = U.ref(b.shots[0]); n.append(img); }
    const t = el('div', undefined, 'lf-txt'); t.append(el('strong', b.name));
    if (b.does[0]) t.append(el('span', b.does[0]));
    const foot = el('small'); if (b.demo) { const a = el('a', '▶ 演示'); a.href = U.ref(b.demo); a.target = '_blank'; a.rel = 'noopener'; a.onclick = (e) => e.stopPropagation(); foot.append(a, ' '); }
    foot.append(`${b.shots.length} 张效果截图`); t.append(foot); n.append(t); c3.append(n);
  }
  more(c3, reb.length - LIMIT);
  // ④ 能力树：分支 › 能力线 › 能力
  const c4 = col('tree', '④ 能力树 · 分支 › 能力线 › 可执行能力');
  const caps = R ? model.caps.filter((c) => R.caps.has(c.id)) : model.caps.filter(hit);
  const byLine = new Map(); for (const c of caps) { const l = c.line || 'none'; if (!byLine.has(l)) byLine.set(l, []); byLine.get(l).push(c); }
  for (const b of model.branches) for (const lid of b.lines) {
    const list = byLine.get(lid); if (!list?.length && !(R?.lines.has(lid) && focus?.type === 'line')) continue;
    const L = idx.lines.get(lid), h = node('line', lid, 'lf-line'); h.append(el('small', b.name + ' ›'), el('strong', L?.name || lid)); c4.append(h);
    for (const c of list || []) { const n = node('cap', c.id, 'lf-cap'); n.append(el('strong', c.name), el('code', c.id), el('span', 'L' + c.level, 'lf-level'), practiceBadge(c), capRunButton(c, onRun)); c4.append(n); }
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
export function renderVideoWalk(host, { model, repoRoot, refRoot, videoId, onNav = () => {}, onRun = null, onFocus = () => {} }) {
  const idx = indexModel(model), U = urls({ repoRoot, refRoot });
  const list = model.videos.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.id.localeCompare(b.id));
  let i = Math.max(0, list.findIndex((v) => v.id === videoId)); if (!videoId) i = Math.max(0, list.findIndex((v) => v.id === defaultVideo(model)));
  const v = list[i];
  host.replaceChildren();
  const wrap = el('section', undefined, 'lw'); wrap.dataset.view = 'video'; wrap.dataset.video = v.id; host.append(wrap);
  // 导航
  const nav = el('div', undefined, 'lw-nav');
  const prev = el('button', '← 上一个视频'), next = el('button', '下一个视频 →'), pos = el('span', `${i + 1} / ${list.length}`, 'lw-pos');
  prev.disabled = i === 0; next.disabled = i === list.length - 1; prev.dataset.walk = 'prev'; next.dataset.walk = 'next';
  prev.onclick = () => onNav(list[i - 1].id); next.onclick = () => onNav(list[i + 1].id);
  const pick = el('select'); pick.setAttribute('aria-label', '跳到视频');
  for (const [j, x] of list.entries()) { const o = el('option', `${j + 1}. ${x.date || ''} ${x.title}`); o.value = x.id; if (x.id === v.id) o.selected = true; pick.append(o); }
  pick.onchange = () => onNav(pick.value);
  const back = el('button', '看它在管线里的连线'); back.onclick = () => onFocus({ type: 'video', id: v.id });
  nav.append(prev, pos, next, pick, back); wrap.append(nav);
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
  for (const b of rebuilt) s3.append(rebuiltCard(b, U, { compareThumb: U.thumb(v) }));
  // ④ 能力树位置
  const s4 = step(4, '能力树位置', '重构能力归到哪个分支、哪条能力线；可执行能力能一键送进系统工坊。');
  const caps = v.caps.map((x) => idx.caps.get(x)).filter(Boolean);
  const lines = [...new Set([...caps.flatMap((c) => c.lines), ...v.lines])];
  const tl = el('ul', undefined, 'lw-list');
  for (const l of lines) { const L = idx.lines.get(l); if (!L) continue; const li = el('li'); li.append(el('small', (idx.lineBranch.get(l)?.name || '') + ' › '), el('strong', L.name)); const cs = caps.filter((c) => c.lines.includes(l)); if (cs.length) li.append(el('span', ' · ' + cs.map((c) => c.name).join('、'), 'muted')); tl.append(li); }
  if (tl.children.length) s4.append(tl); else s4.append(el('p', '没有归到能力线。', 'lw-gap'));
  // ⑤ 系统工坊实践
  const s5 = step(5, '系统工坊实践检验', '每个可执行能力都在系统工坊真跑一次：同一条加入路由 → 改造 Worker 生成候选 → 验证 Worker 验证 → 实景预览 → 放弃候选。');
  if (!caps.length) s5.append(el('p', '没有可执行能力，无法实践检验。', 'lw-gap'));
  for (const c of caps) {
    const row = el('div', undefined, 'lw-cap'); row.dataset.cap = c.id;
    const t = el('div', undefined, 'lf-txt'); t.append(el('strong', c.name), el('code', c.id), el('span', ` L${c.level} · ${c.tier}/${c.layer}`, 'muted'), practiceBadge(c));
    if (c.practice?.detail) t.append(el('small', c.practice.detail, 'lw-detail'));
    row.append(t);
    const shot = c.practice?.shot || c.e2eShots?.[0];
    if (shot) { const img = el('img'); img.loading = 'lazy'; img.alt = c.name + ' 实景'; img.src = U.repo(shot); row.append(img); }
    row.append(capRunButton(c, onRun)); s5.append(row);
  }
  return { index: i, total: list.length, id: v.id };
}

function rebuiltCard(b, U, { compareThumb = null } = {}) {
  const card = el('article', undefined, 'lr-card'); card.dataset.rebuilt = b.id;
  const h = el('header'); h.append(el('strong', b.name));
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
