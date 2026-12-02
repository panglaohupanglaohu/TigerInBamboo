// 交互式能力星图（R82 重画）：夜空卡片 + 闪烁星尘；每个枝一种色相，能力线是星，requires 依赖是渐变星轨。
// 每列居中、左右错落，不留空底；悬停出信息卡、上下游星轨流光；点击同步下方能力树抽屉。样式自带（themeSkip，不被主题换色）。
import {buildCapabilityLineage} from '../../../townscaper-web/REACodeRefactoring/src/core/capability-lineage.js';
import {buildCapabilityTree} from '../../../townscaper-web/REACodeRefactoring/src/core/capability-tree.js?v=maturity-r1';
const NS = 'http://www.w3.org/2000/svg', sv = (t, a = {}) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); return n; };
export const STATE = {fruit: ['可执行', 1], bud: ['成形', .78], growing: ['生长中', .55], seed: ['种子', .32]};
export const HUES = ['#7dd3fc', '#6ee7b7', '#fcd34d', '#f9a8d4', '#c4b5fd', '#fdba74', '#67e8f9', '#fca5a5', '#bef264', '#a5b4fc'];
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const CSS = `
.tc-box{position:relative;margin:0 0 18px;border-radius:22px;overflow:hidden;color:#e7ecff;isolation:isolate;
 background:radial-gradient(55% 75% at 12% -5%,rgba(99,102,241,.42),transparent 62%),radial-gradient(45% 65% at 92% 105%,rgba(236,72,153,.26),transparent 60%),radial-gradient(35% 50% at 60% 40%,rgba(45,212,191,.10),transparent 70%),linear-gradient(160deg,#0a0f24,#131a3a 55%,#1b1236);
 box-shadow:0 1px 0 rgba(255,255,255,.08) inset,0 24px 60px -28px rgba(17,24,60,.75),0 2px 6px rgba(10,14,35,.25)}
.tc-head{position:relative;z-index:2;display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:16px 22px 4px}
.tc-head b{font-size:16px;letter-spacing:.08em;background:linear-gradient(90deg,#a5f3fc,#c4b5fd 55%,#f9a8d4);-webkit-background-clip:text;background-clip:text;color:transparent}
.tc-head .tc-sub{font-size:12px;color:rgba(214,222,255,.62)}
.tc-stats{display:flex;gap:6px;margin-left:auto;flex-wrap:wrap}
.tc-stats span{font-size:11.5px;padding:2px 10px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.10);color:rgba(231,236,255,.85);white-space:nowrap}
.tc-stats i{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:6px;background:#e7ecff;opacity:var(--a);box-shadow:0 0 6px rgba(231,236,255,var(--a))}
.tc-scroll{position:relative;z-index:1;overflow-x:auto;padding:0 10px 12px}
.tc-svg{display:block;min-width:860px;width:100%;height:auto}
.tc-star{fill:#fff;animation:tcTwinkle var(--t,4s) ease-in-out var(--d,0s) infinite}
@keyframes tcTwinkle{50%{opacity:.15}}
.tc-lane{stroke:rgba(255,255,255,.06);stroke-width:1}
.tc-branch rect{fill:rgba(255,255,255,.06);stroke:rgba(255,255,255,.10)}
.tc-branch text{font-size:12.5px;font-weight:600;letter-spacing:.1em;fill:#e7ecff}
.tc-branch .tc-cnt{font-size:10.5px;font-weight:500;fill:rgba(214,222,255,.55);letter-spacing:0}
.tc-edge{fill:none;stroke-width:1.3;opacity:.42;transition:opacity .25s,stroke-width .25s;animation:tcFade .9s ease-out backwards}
.tc-flow{fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-dasharray:1.5 11;opacity:0;pointer-events:none}
.tc-node{cursor:pointer;outline:none}
.tc-body{animation:tcPop .7s cubic-bezier(.2,1.4,.4,1) backwards;animation-delay:var(--d,0s);transform-box:fill-box;transform-origin:center}
.tc-glow{fill:var(--c);opacity:calc(var(--a) * .28);filter:url(#tcBlur)}
.tc-core{fill:var(--c);fill-opacity:var(--a);stroke:rgba(255,255,255,.9);stroke-width:1.4;transition:transform .25s}
.tc-node.seed .tc-core,.tc-node.growing .tc-core{fill-opacity:.12;stroke:var(--c);stroke-dasharray:3 2.4}
.tc-ring{fill:none;stroke:rgba(255,255,255,.85);stroke-width:2;stroke-linecap:round}
.tc-track{fill:none;stroke:rgba(255,255,255,.12);stroke-width:2}
.tc-lv{font-size:9.5px;font-weight:700;fill:#0b1026;pointer-events:none}
.tc-node.seed .tc-lv,.tc-node.growing .tc-lv{fill:#e7ecff}
.tc-name{font-size:11.5px;fill:rgba(231,236,255,.88);pointer-events:none;paint-order:stroke;stroke:rgba(10,15,36,.85);stroke-width:3px;stroke-linejoin:round}
.tc-node:hover .tc-core,.tc-node:focus .tc-core,.tc-node.me .tc-core{transform:scale(1.18)}
.tc-node.picked .tc-glow{opacity:.75;animation:tcPulse 1.8s ease-in-out infinite}
@keyframes tcPulse{50%{opacity:.25}}
@keyframes tcPop{from{opacity:0;transform:scale(.2)}}
@keyframes tcFade{from{opacity:0}}
.tc-svg.tc-hover .tc-node:not(.me):not(.up):not(.down){opacity:.22;transition:opacity .25s}
.tc-svg.tc-hover .tc-edge{opacity:.05}
.tc-svg.tc-hover .tc-edge.up,.tc-svg.tc-hover .tc-edge.down{opacity:.95;stroke-width:2.2}
.tc-svg.tc-hover .tc-flow.up{opacity:.95;stroke:#a5f3fc;animation:tcFlow 1.1s linear infinite}
.tc-svg.tc-hover .tc-flow.down{opacity:.95;stroke:#f0abfc;animation:tcFlow 1.1s linear infinite}
.tc-node.up .tc-glow{fill:#67e8f9;opacity:.6}.tc-node.down .tc-glow{fill:#e879f9;opacity:.6}
@keyframes tcFlow{to{stroke-dashoffset:-25}}
.tc-tip{position:absolute;z-index:5;pointer-events:none;min-width:200px;max-width:260px;padding:10px 12px;border-radius:12px;font-size:12px;line-height:1.55;color:#e7ecff;
 background:rgba(14,19,44,.88);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.14);box-shadow:0 14px 36px -12px rgba(0,0,0,.6);opacity:0;transform:translateY(4px);transition:opacity .18s,transform .18s}
.tc-tip.on{opacity:1;transform:none}
.tc-tip h4{margin:0 0 4px;font-size:13.5px;display:flex;align-items:center;gap:6px}.tc-tip h4 i{width:9px;height:9px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c)}
.tc-tip .tc-tag{font-size:10.5px;padding:0 7px;border-radius:9px;background:rgba(255,255,255,.12);margin-left:auto;font-weight:500}
.tc-tip .tc-bar{display:grid;grid-template-columns:44px 1fr 22px;gap:6px;align-items:center;color:rgba(214,222,255,.75)}
.tc-tip .tc-bar b{height:5px;border-radius:3px;background:rgba(255,255,255,.1);position:relative;overflow:hidden}.tc-tip .tc-bar b::after{content:'';position:absolute;inset:0;width:var(--w);background:var(--c);border-radius:3px}
.tc-tip small{display:block;margin-top:4px;color:rgba(214,222,255,.6)}
@media (prefers-reduced-motion:reduce){.tc-star,.tc-body,.tc-edge,.tc-flow,.tc-node .tc-glow{animation:none!important}}`;

function ensureStyle() {
  if (document.getElementById('tc-style')) return;
  const s = document.createElement('style'); s.id = 'tc-style'; s.dataset.themeSkip = ''; s.textContent = CSS; document.head.append(s);
}
/** 布局：每列居中、左右错落。纯函数，测试用。 */
export function layoutConstellation(branches, {colW = 196, rowH = 76, top = 74, zig = 24} = {}) {
  const maxRows = Math.max(1, ...branches.map((b) => b.lines.length)), pos = new Map();
  branches.forEach((b, i) => { const cx = 24 + i * colW + colW / 2, off = (maxRows - b.lines.length) * rowH / 2;
    b.lines.forEach((id, j) => pos.set(id, [cx + (b.lines.length > 1 ? (j % 2 ? zig : -zig) : 0), top + off + j * rowH + 22])); });
  return {pos, W: Math.max(860, branches.length * colW + 48), H: top + maxRows * rowH + 26, colW};
}
const rand = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

export function renderTechConstellation(host, args, {onPick} = {}) {
  let tree;
  try { tree = buildCapabilityTree(buildCapabilityLineage(args.evolution, args), args); } catch (e) { return null; }
  ensureStyle();
  const branches = tree.branches, nodes = tree.nodes, {pos, W, H, colW} = layoutConstellation(branches);
  const hueOf = new Map(); branches.forEach((b, i) => b.lines.forEach((id) => hueOf.set(id, HUES[i % HUES.length])));
  const box = document.createElement('section'); box.className = 'tc-box';
  const count = {}; for (const id of pos.keys()) { const s = nodes[id]?.state || 'seed'; count[s] = (count[s] || 0) + 1; }
  const lv = [...pos.keys()].map((id) => nodes[id]?.level || 0), avg = lv.length ? (lv.reduce((a, b) => a + b, 0) / lv.length).toFixed(1) : '—';
  const head = document.createElement('div'); head.className = 'tc-head';
  head.innerHTML = `<b>✦ 能力星图</b><span class="tc-sub">${branches.length} 个枝 · ${pos.size} 条能力线 · 平均 L${avg} · 悬停看上下游 · 点击在下方树中展开</span>`;
  const stats = document.createElement('span'); stats.className = 'tc-stats';
  for (const [k, [n, a]] of Object.entries(STATE)) stats.insertAdjacentHTML('beforeend', `<span style="--a:${a}"><i></i>${n} ${count[k] || 0}</span>`);
  head.append(stats);
  const svg = sv('svg', {viewBox: `0 0 ${W} ${H}`, class: 'tc-svg', role: 'img', 'aria-label': '能力星图'});
  const defs = sv('defs'); const f = sv('filter', {id: 'tcBlur', x: '-100%', y: '-100%', width: '300%', height: '300%'}); f.append(sv('feGaussianBlur', {stdDeviation: 5})); defs.append(f); svg.append(defs);
  const gS = sv('g'), r = rand(7);
  for (let i = 0; i < 110; i++) { const s = sv('circle', {cx: (r() * W).toFixed(1), cy: (r() * H).toFixed(1), r: (r() * 1.1 + .25).toFixed(2), class: 'tc-star', opacity: (r() * .5 + .2).toFixed(2)}); s.style.setProperty('--d', (r() * 5).toFixed(2) + 's'); s.style.setProperty('--t', (3 + r() * 4).toFixed(2) + 's'); gS.append(s); }
  svg.append(gS);
  branches.forEach((b, i) => {
    const x = 24 + i * colW + colW / 2, hue = HUES[i % HUES.length];
    if (i) svg.append(sv('line', {x1: x - colW / 2, x2: x - colW / 2, y1: 60, y2: H - 14, class: 'tc-lane'}));
    const g = sv('g', {class: 'tc-branch'}), w = Math.max(76, b.name.length * 14 + 46);
    g.append(sv('rect', {x: x - w / 2, y: 16, width: w, height: 26, rx: 13}), sv('circle', {cx: x - w / 2 + 13, cy: 29, r: 4, fill: hue}));
    const t = sv('text', {x: x + 6, y: 33.5, 'text-anchor': 'middle'}); t.textContent = b.name + ' '; const c = sv('tspan', {class: 'tc-cnt'}); c.textContent = b.lines.length; t.append(c); g.append(t); svg.append(g);
  });
  const gE = sv('g'), gF = sv('g'), gN = sv('g'), edges = []; let gi = 0;
  for (const [id, n] of Object.entries(nodes)) for (const req of n.requires || []) {
    if (!pos.has(req) || !pos.has(id)) continue;
    const [x1, y1] = pos.get(req), [x2, y2] = pos.get(id), same = Math.abs(x2 - x1) < colW / 2, dx = same ? 46 : Math.max(50, Math.abs(x2 - x1) * .45), s = x2 >= x1 ? 1 : -1;
    const d = same ? `M${x1},${y1} C${x1 + dx},${y1} ${x2 + dx},${y2} ${x2},${y2}` : `M${x1},${y1} C${x1 + s * dx},${y1} ${x2 - s * dx},${y2} ${x2},${y2}`;
    const gid = 'tcG' + gi++, lg = sv('linearGradient', {id: gid, gradientUnits: 'userSpaceOnUse', x1, y1, x2: x2 + (same ? .01 : 0), y2});
    lg.append(sv('stop', {offset: 0, 'stop-color': hueOf.get(req)}), sv('stop', {offset: 1, 'stop-color': hueOf.get(id)})); defs.append(lg);
    const p = sv('path', {d, class: 'tc-edge', stroke: `url(#${gid})`}); p.style.animationDelay = (.3 + gi * .012).toFixed(2) + 's';
    const fl = sv('path', {d, class: 'tc-flow'});
    for (const e of [p, fl]) { e.dataset.from = req; e.dataset.to = id; }
    gE.append(p); gF.append(fl); edges.push(p, fl);
  }
  const tip = document.createElement('div'); tip.className = 'tc-tip';
  const gs = new Map(); let k = 0;
  for (const [id, [x, y]] of pos) {
    const n = nodes[id], st = STATE[n.state] ? n.state : 'seed', [label, a] = STATE[st], c = hueOf.get(id), rad = 8 + Math.min(9, Math.sqrt((n.breadth || 0) + (n.depth || 0)) * 1.5);
    const g = sv('g', {class: 'tc-node ' + st, transform: `translate(${x},${y})`, tabindex: 0}); g.style.setProperty('--c', c); g.style.setProperty('--a', a); g.dataset.line = id;
    const body = sv('g', {class: 'tc-body'}); body.style.setProperty('--d', (.05 + k++ * .035).toFixed(2) + 's');
    const ex = n.executables?.length || 0, frac = Math.min(1, ((n.grafted || 0) + ex) / Math.max(1, (n.breadth || 0) + (n.depth || 0))), R = rad + 5;
    body.append(sv('circle', {r: rad + 7, class: 'tc-glow'}), sv('circle', {r: R, class: 'tc-track'}),
      sv('circle', {r: R, class: 'tc-ring', 'stroke-dasharray': `${(2 * Math.PI * R * frac).toFixed(1)} 999`, transform: 'rotate(-90)'}), sv('circle', {r: rad, class: 'tc-core'}));
    const lvT = sv('text', {y: 3.4, 'text-anchor': 'middle', class: 'tc-lv'}); lvT.textContent = 'L' + (n.level ?? 0); body.append(lvT);
    const t = sv('text', {y: R + 15, 'text-anchor': 'middle', class: 'tc-name'}); t.textContent = n.name.length > 8 ? n.name.slice(0, 8) + '…' : n.name; body.append(t);
    g.append(body);
    g.onmouseenter = g.onfocus = () => { light(id); showTip(id, g); }; g.onmouseleave = g.onblur = () => { light(null); tip.classList.remove('on'); };
    g.onclick = () => { for (const x of gs.values()) x.classList.toggle('picked', x === g); onPick?.(id); };
    gN.append(g); gs.set(id, g);
  }
  function showTip(id, g) {
    const n = nodes[id], ex = n.executables?.length || 0, mx = Math.max(1, n.breadth || 0, n.depth || 0, ex), c = hueOf.get(id), bar = (lab, v) => `<div class="tc-bar"><span>${lab}</span><b style="--w:${(100 * v / mx).toFixed(0)}%"></b><span>${v}</span></div>`;
    tip.style.setProperty('--c', c);
    tip.innerHTML = `<h4><i></i>${esc(n.name)}<span class="tc-tag">${(STATE[n.state] || STATE.seed)[0]} · L${n.level ?? 0}</span></h4>${bar('原版', n.breadth || 0)}${bar('重构', n.depth || 0)}${bar('可执行', ex)}<small>依赖 ${n.requires?.length || 0} 条线 · 被 ${n.requiredBy?.length || 0} 条线依赖</small>`;
    const bb = box.getBoundingClientRect(), nb = g.getBoundingClientRect(); let left = nb.right - bb.left + 10, top = nb.top - bb.top - 8;
    if (left + 270 > bb.width) left = nb.left - bb.left - 270; tip.style.left = Math.max(8, left) + 'px'; tip.style.top = Math.max(8, top) + 'px'; tip.classList.add('on');
  }
  function light(id) {
    svg.classList.toggle('tc-hover', !!id); if (!id) { for (const x of [...edges, ...gs.values()]) x.classList.remove('up', 'down', 'me'); return; }
    const up = new Set(), down = new Set(), walk = (s, key, set) => { for (const x of nodes[s]?.[key] || []) if (!set.has(x)) { set.add(x); walk(x, key, set); } };
    walk(id, 'requires', up); walk(id, 'requiredBy', down);
    for (const [key, g] of gs) { g.classList.toggle('me', key === id); g.classList.toggle('up', up.has(key)); g.classList.toggle('down', down.has(key)); }
    for (const e of edges) { e.classList.toggle('up', (up.has(e.dataset.from) || e.dataset.from === id) && (up.has(e.dataset.to) || e.dataset.to === id)); e.classList.toggle('down', down.has(e.dataset.to) && (down.has(e.dataset.from) || e.dataset.from === id)); }
  }
  svg.append(gE, gF, gN); const scroll = document.createElement('div'); scroll.className = 'tc-scroll'; scroll.append(svg);
  box.append(head, scroll, tip); host.prepend(box); return box;
}
