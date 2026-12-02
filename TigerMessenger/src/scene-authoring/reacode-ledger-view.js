// REACode 全集对账（代码对账首页）：以 REACode 原版为最大全集逐文件列出，只做标注——
// ✓重构（有重构落点，优先用重构）/ 游戏在用 / 原版独有（可直引）/ 原版更新（重构待跟进）/ 页面参考。
// 数据：catalog/code-ledger.json（node tools/refactor/code-ledger.mjs 生成）。
export const DECISIONS = {
  'in-game-refactor': ['✓ 已用重构', '#16a34a', '有重构落点，游戏已通过 vendor 副本在用'],
  'adopt-refactor': ['✓ 重构可引入', '#0d9488', '有重构落点，优先引入重构版'],
  'in-game-original': ['原版在用', '#d97706', '游戏直接引用原版，尚无重构落点'],
  'adopt-original': ['原版独有 · 可直引', '#ea580c', '只在 REACode 里的核心模块，没有重构也能直接引入'],
  reference: ['页面 / 工具参考', '#94a3b8', 'lab 页面、开发工具与原型，只作学习参考'],
  unreviewed: ['新发现 · 未对账', '#db2777', 'REACode 新增、对账表还没登记'],
};
export const LAYER_NAMES = {terrain: '△ 地形', building: '▥ 建筑', water: '≈ 水', light: '☼ 光', world: '◎ 世界', life: '❧ 生命', effects: '♨ 烟火', vehicles: '≋ 载具', combat: '⚑ 战斗', foundation: '◇ 基础与工具'};
const CSS = `
.rl{--rl-ink:#1f2937;--rl-mute:#6b7280;color:var(--rl-ink);font-size:13px}
.rl-hero{display:grid;grid-template-columns:auto 1fr;gap:22px;align-items:center;padding:20px 22px;border-radius:20px;margin:4px 0 16px;
 background:linear-gradient(135deg,#fff7ed,#fef3c7 40%,#ecfeff);border:1px solid rgba(217,119,6,.18);box-shadow:0 10px 30px -18px rgba(120,53,15,.35)}
.rl-big{font-size:46px;font-weight:800;line-height:1;letter-spacing:-.02em;background:linear-gradient(135deg,#c2410c,#b45309);-webkit-background-clip:text;background-clip:text;color:transparent}
.rl-big small{display:block;font-size:12.5px;font-weight:600;letter-spacing:.04em;color:#92400e;-webkit-text-fill-color:#92400e;margin-top:6px}
.rl-bar{display:flex;height:22px;border-radius:11px;overflow:hidden;background:#e5e7eb;box-shadow:inset 0 1px 2px rgba(0,0,0,.08)}
.rl-bar span{height:100%;background:var(--c);transition:filter .2s,opacity .2s;cursor:pointer;min-width:3px}
.rl-bar span:hover{filter:brightness(1.12)}.rl[data-filter] .rl-bar span:not(.on){opacity:.3}
.rl-legend{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.rl-chip{border:1px solid rgba(0,0,0,.08);background:#fff;border-radius:999px;padding:3px 11px 3px 8px;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;color:var(--rl-ink)}
.rl-chip i{width:9px;height:9px;border-radius:50%;background:var(--c)}.rl-chip b{font-variant-numeric:tabular-nums}
.rl-chip[aria-pressed=true]{background:var(--c);color:#fff;border-color:transparent}.rl-chip[aria-pressed=true] i{background:#fff}
.rl-note{margin:8px 0 0;color:var(--rl-mute);font-size:12px}
.rl-layers{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:0 0 14px}
.rl-layer{border:1px solid rgba(0,0,0,.07);background:#fffdf8;border-radius:14px;padding:9px 11px;cursor:pointer;text-align:left;color:var(--rl-ink);font:inherit}
.rl-layer[aria-pressed=true]{border-color:#c2410c;box-shadow:0 0 0 2px rgba(194,65,12,.18);background:#fff7ed}
.rl-layer b{display:flex;justify-content:space-between;font-size:13px}.rl-layer b em{font-style:normal;color:var(--rl-mute);font-weight:500}
.rl-mini{display:flex;height:5px;border-radius:3px;overflow:hidden;background:#eee;margin-top:7px}.rl-mini span{background:var(--c)}
.rl-layer small{display:block;margin-top:5px;color:var(--rl-mute);font-size:11px}
.rl-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:8px}
.rl-row{position:relative;border-radius:12px;background:#fff;border:1px solid rgba(0,0,0,.06);padding:9px 12px 9px 16px;overflow:hidden}
.rl-row::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c)}
.rl-row h5{margin:0;font-size:13px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}.rl-row h5 a{color:inherit;text-decoration:none}.rl-row h5 a:hover{text-decoration:underline}
.rl-tag{font-size:10.5px;font-weight:600;padding:1px 7px;border-radius:7px;background:color-mix(in srgb,var(--c) 14%,#fff);color:color-mix(in srgb,var(--c) 80%,#000);white-space:nowrap}
.rl-tag.new{--c:#db2777}.rl-tag.game{--c:#2563eb}
.rl-row p{margin:4px 0 0;color:var(--rl-mute);font-size:11.5px;line-height:1.5;word-break:break-all}
.rl-row p code{font-size:11px;background:#f3f4f6;padding:0 4px;border-radius:4px;color:#0f766e}
.rl-more{grid-column:1/-1;justify-self:center;margin-top:6px}
.rl-sub{margin:18px 0 8px;font-size:13.5px}`;
const el = (t, x, c) => { const n = document.createElement(t); if (x !== undefined) n.textContent = x; if (c) n.className = c; return n; };
function ensureStyle() { if (document.getElementById('rl-style')) return; const s = el('style'); s.id = 'rl-style'; s.dataset.themeSkip = ''; s.textContent = CSS; document.head.append(s); }
const ORDER = Object.keys(DECISIONS);

export function filterLedger(rows, {decision = null, layer = null, query = ''} = {}) {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => (!decision || r.decision === decision) && (!layer || r.layer === layer) && (!q || JSON.stringify(r).toLowerCase().includes(q)));
}

export async function renderReacodeLedger(host, {query = '', signal, url = new URL('./catalog/code-ledger.json', import.meta.url)} = {}) {
  ensureStyle();
  const loading = el('p', '读取 REACode 全集对账…'); host.append(loading);
  let doc; try { const r = await fetch(url, {cache: 'no-store'}); if (!r.ok) throw Error('HTTP ' + r.status); doc = await r.json(); } catch (e) { if (!signal?.aborted) loading.textContent = 'REACode 全集对账读取失败：' + e.message + '（先运行 node tools/refactor/code-ledger.mjs）'; return; }
  if (signal?.aborted) return; loading.remove();
  const root = el('section', undefined, 'rl'); root.dataset.view = 'reacode-ledger'; host.append(root);
  const st = {decision: null, layer: null, limit: 60};
  const S = doc.sets, total = S.reacode;
  const hero = el('div', undefined, 'rl-hero'), big = el('div', String(total), 'rl-big'); big.append(el('small', 'REACode 原版全集 · 个文件'));
  const right = el('div'), bar = el('div', undefined, 'rl-bar'), legend = el('div', undefined, 'rl-legend');
  right.append(el('div', `能力全集以 REACode 为准，逐文件对账：${S.overlap} 个已有重构落点（优先用重构），${S.game} 个游戏在用，${doc.decisions['adopt-original'] || 0} 个原版独有核心模块可直接引入。`), bar, legend,
    el('p', `另：REACodeRefactoring ${S.refactor} 个模块，其中 ${S.refactorOnly} 个是重构拆分 / 新增（不对应单个原版文件，游戏在用 ${S.gameRefactorOnly}）· 原版比重构更新 ${S.originalNewer} 个 · 生成 ${doc.generatedAt.slice(0, 16).replace('T', ' ')}`, 'rl-note'));
  hero.append(big, right); root.append(hero);
  const segs = new Map(), chips = new Map();
  for (const k of ORDER) { const n = doc.decisions[k] || 0; if (!n) continue; const [label, c, why] = DECISIONS[k];
    const s = el('span'); s.style.flex = n; s.style.setProperty('--c', c); s.title = `${label} ${n} · ${why}`; s.onclick = () => pick(k); bar.append(s); segs.set(k, s);
    const b = el('button', undefined, 'rl-chip'); b.type = 'button'; b.style.setProperty('--c', c); b.title = why; b.dataset.decision = k; b.append(el('i'), label + ' ', el('b', String(n))); b.onclick = () => pick(k); legend.append(b); chips.set(k, b); }
  const layers = el('div', undefined, 'rl-layers'); root.append(layers);
  const lbtn = new Map();
  for (const [id, name] of Object.entries(LAYER_NAMES)) { const L = doc.layers?.[id]; if (!L) continue;
    const b = el('button', undefined, 'rl-layer'); b.type = 'button'; b.dataset.layer = id; const h = el('b', name); h.append(el('em', String(L.total))); b.append(h);
    const mini = el('div', undefined, 'rl-mini'); for (const [v, c] of [[L.inGame, '#16a34a'], [L.refactored - Math.min(L.inGame, L.refactored), '#0d9488'], [L.originalOnly, '#ea580c']]) if (v > 0) { const s = el('span'); s.style.flex = v; s.style.setProperty('--c', c); mini.append(s); }
    const rest = L.total - Math.max(L.inGame, L.refactored) - L.originalOnly; if (rest > 0) { const s = el('span'); s.style.flex = rest; s.style.setProperty('--c', '#d1d5db'); mini.append(s); }
    b.append(mini, el('small', `重构 ${L.refactored} · 在用 ${L.inGame} · 原版独有 ${L.originalOnly}`)); b.onclick = () => { st.layer = st.layer === id ? null : id; st.limit = 60; draw(); }; layers.append(b); lbtn.set(id, b); }
  const head = el('h4', '', 'rl-sub'), list = el('div', undefined, 'rl-list'); root.append(head, list);
  function pick(k) { st.decision = st.decision === k ? null : k; st.limit = 60; draw(); }
  function card(r) {
    const [label, c] = DECISIONS[r.decision] || DECISIONS.reference, row = el('div', undefined, 'rl-row'); row.style.setProperty('--c', c); row.dataset.source = r.source; row.dataset.decision = r.decision;
    const h = el('h5'), a = el('a', r.source); a.href = new URL('../../../townscaper-web/REACode/' + r.source, import.meta.url); a.target = '_blank'; a.rel = 'noopener'; h.append(a, el('span', label, 'rl-tag'));
    if (r.gameVia === 'direct' && r.decision !== 'in-game-original') h.append(el('span', '游戏直引原版', 'rl-tag game'));
    if (r.originalNewer) h.append(el('span', '原版更新 · 重构待跟进', 'rl-tag new')); row.append(h);
    if (r.targets.length) { const p = el('p', '重构落点（优先）：'); r.targets.slice(0, 3).forEach((t, i) => { if (i) p.append(' '); p.append(el('code', t)); }); if (r.targets.length > 3) p.append(` 等 ${r.targets.length} 处`); row.append(p); }
    row.append(el('p', [r.kind, r.lines ? r.lines + ' 行' : '', r.state, r.reaDate ? '原版 ' + r.reaDate.slice(0, 10) : ''].filter(Boolean).join(' · ')));
    return row;
  }
  function draw() {
    root.toggleAttribute('data-filter', !!st.decision);
    for (const [k, s] of segs) s.classList.toggle('on', k === st.decision);
    for (const [k, b] of chips) b.setAttribute('aria-pressed', String(k === st.decision));
    for (const [k, b] of lbtn) b.setAttribute('aria-pressed', String(k === st.layer));
    const rows = filterLedger(doc.rows, {...st, query}).sort((a, b) => ORDER.indexOf(a.decision) - ORDER.indexOf(b.decision) || a.source.localeCompare(b.source));
    head.textContent = `${st.layer ? LAYER_NAMES[st.layer] + ' · ' : ''}${st.decision ? DECISIONS[st.decision][0] + ' · ' : ''}${rows.length} 个原版文件${query ? '（搜索「' + query + '」）' : ''}`;
    list.replaceChildren(...rows.slice(0, st.limit).map(card));
    if (rows.length > st.limit) { const m = el('button', `再显示 ${Math.min(120, rows.length - st.limit)} 个（共 ${rows.length}）`, 'rl-more'); m.onclick = () => { st.limit += 120; draw(); }; list.append(m); }
  }
  draw(); return root;
}
