// R40 管线页「夜间晨报」面板：读 artifacts/nightly/latest.json（tools/nightly/run-nightly.mjs 写的）。
// R41：页内只留一个提示气泡（日期 · 新增数 · 状态点），点开在新标签页打开独立晨报页 nightly.html；「明细」弹出原摘要与明细。
// 没有晨报 / 读不了时降级成一行提示，不影响页面其他部分。只读，不写任何本机数据。
const URL_LATEST = 'artifacts/nightly/latest.json';
export const REPORT_PAGE = 'nightly.html';
const css = `.nightly-report{position:relative;display:flex;gap:6px;align-items:center;font-size:12px;line-height:1.5}
.nightly-report .nr-bubble{display:inline-flex;gap:6px;align-items:center;padding:4px 12px;border-radius:999px;border:1px solid var(--line,#2c3440);background:var(--panel,#141a22);color:inherit;text-decoration:none;white-space:nowrap}
.nightly-report .nr-dot{width:7px;height:7px;border-radius:50%;background:rgba(127,155,179,.7);flex:none}.nightly-report .nr-dot.good{background:#8fae7f}.nightly-report .nr-dot.bad{background:#e8625a}
.nightly-report .nr-pop{position:absolute;left:0;top:calc(100% + 6px);z-index:60;width:min(620px,80vw);max-height:60vh;overflow:auto;padding:10px 12px;border:1px solid var(--line,#2c3440);border-radius:10px;background:var(--panel,#141a22);box-shadow:0 18px 40px -18px rgba(0,0,0,.45)}
.nightly-report .nr-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.nightly-report .nr-head b{font-size:12.5px}
.nightly-report .nr-chip{padding:0 6px;border-radius:9px;background:rgba(127,155,179,.16);white-space:nowrap}.nightly-report .nr-chip.bad{background:rgba(232,98,90,.22)}.nightly-report .nr-chip.good{background:rgba(143,174,127,.24)}
.nightly-report .nr-more{font-size:11px;padding:2px 8px}.nightly-report ul{margin:6px 0 0 16px;padding:0}.nightly-report .nr-dim{opacity:.7}.nightly-report a{color:inherit}`;
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
let open = false;

export function summarizeLatest(L) {
  const h = L?.headline || {}, u = L?.tests?.unit, d = L?.tests?.drift, t = L?.tree;
  const chips = [
    [`新增能力 ${h.first ? '（首次）' : h.newCapabilities ?? 0}`, h.newCapabilities ? 'good' : ''],
    [`线升级 ${h.lineUp ?? 0}${h.lineDown ? ` · 降级 ${h.lineDown}` : ''}`, h.lineDown ? 'bad' : h.lineUp ? 'good' : ''],
    [`指标 变好 ${h.better ?? 0} / 变差 ${h.worse ?? 0}`, h.worse ? 'bad' : h.better ? 'good' : ''],
    [u ? `单元 ${u.pass ?? '?'}/${u.tests ?? '?'}${u.fail ? ` · ${u.fail} 红` : ''}` : '单元 NOT_RUN', u?.fail ? 'bad' : u ? 'good' : ''],
    [d ? `漂移 ${d.fail ? d.fail + ' 红' : '绿'}` : '漂移 NOT_RUN', d?.fail ? 'bad' : ''],
    [t ? `⚙ ${t.fruit}/${t.lines} 线 · 前沿 ${t.frontier?.length ?? '?'}` : '能力树 未算', t && t.frontier?.length === 0 && t.fruit === t.lines ? 'good' : ''],
  ];
  const failed = (L?.steps || []).filter((s) => ['fail', 'error', 'BLOCKED'].includes(s.status));
  if (failed.length) chips.push([`失败步骤 ${failed.map((s) => s.id).join('、')}`, 'bad']);
  return chips;
}

/** 明细列表（管线页弹层与独立晨报页共用）。 */
export function detailItems(L) {
  const items = [];
  for (const c of L.newCapabilities || []) items.push([`新增 ${c.id}${c.name ? ' ' + c.name : ''} · 线 ${c.line || '未归线'} · ${c.label || ''}`]);
  for (const x of L.lineChanges || []) items.push([`${x.up ? '↑' : '↓'} ${x.name || x.line}：L${x.from} → L${x.to}`]);
  for (const m of L.metricDeltas || []) items.push([`${m.better === true ? '变好' : m.better === false ? '变差' : '变化'}：${m.goal} · ${m.name} ${m.from} → ${m.to}`]);
  for (const g of L.goals || []) items.push([`目标路径 ${g.name || g.id}：${g.status}${g.verify ? ' · 验证 ' + g.verify : ''}`, g.status === 'NOT_RUN' ? 'nr-dim' : '']);
  for (const f of L.tests?.unit?.failures || []) items.push(['红：' + f]);
  if (!items.length) items.push(['和上一次相比没有变化。', 'nr-dim']);
  return items;
}
export function renderDetails(L) {
  const ul = el('ul');
  for (const [t, c] of detailItems(L)) ul.append(el('li', t, c || undefined));
  return [ul, el('small', `生成于 ${L.generatedAt || '?'} · 数据 ${URL_LATEST}`, 'nr-dim')];
}
export function chipsRow(L, title = `夜间晨报 · ${L.date || '日期未知'}`) {
  const head = el('div', undefined, 'nr-head'); head.append(el('b', title));
  for (const [t, c] of summarizeLatest(L)) head.append(el('span', t, 'nr-chip' + (c ? ' ' + c : '')));
  return head;
}
export const bubbleTone = (L) => summarizeLatest(L).some(([, c]) => c === 'bad') ? 'bad' : L?.headline?.newCapabilities ? 'good' : '';

function render(host, L) {
  host.replaceChildren(); host.dataset.state = 'ready'; host.dataset.date = L.date || '';
  const tone = bubbleTone(L);
  const a = el('a', undefined, 'nr-bubble'); a.href = REPORT_PAGE; a.target = '_blank'; a.rel = 'noopener'; a.title = '在新标签页打开完整晨报';
  a.append(el('i', '', 'nr-dot' + (tone ? ' ' + tone : '')), el('b', `晨报 ${(L.date || '').slice(5) || '?'}`), el('span', `新增 ${L.headline?.newCapabilities ?? 0}`));
  const more = el('button', open ? '收起' : '明细', 'nr-more'); more.type = 'button'; more.setAttribute('aria-expanded', String(open)); more.onclick = () => { open = !open; render(host, L); };
  const pop = el('div', undefined, 'nr-pop'); pop.hidden = !open;
  const head = chipsRow(L); const md = el('a', '原始 Markdown'); md.href = L.report || '#'; md.target = '_blank'; md.rel = 'noopener'; head.append(md);
  pop.append(head); if (open) pop.append(...renderDetails(L));
  host.append(a, more, pop);
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inline = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, x, u) => /^(https?:|\.{0,2}\/|[\w-])/.test(u) && !/^javascript:/i.test(u) ? `<a href="${u}" target="_blank" rel="noopener">${x}</a>` : x);
/** 晨报 Markdown → HTML（只覆盖 run-nightly.mjs 用到的语法：标题、引用、列表、表格、段落、行内代码 / 粗体 / 链接；全部先转义）。 */
export function mdToHtml(md) {
  const out = []; const lines = String(md || '').split(/\r?\n/); let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++; continue; }
    if (/^\s*\|/.test(l)) {
      const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const body = rows.filter((r, k) => !(k === 1 && /^[\s|:-]+$/.test(r)));
      out.push('<table>' + body.map((r, k) => '<tr>' + cells(r).map((c) => k === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</table>'); continue;
    }
    if (/^>\s?/.test(l)) { const q = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${inline(q.join(' '))}</blockquote>`); continue; }
    if (/^\s*[-*]\s+/.test(l)) { const li = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) li.push(lines[i++].replace(/^\s*[-*]\s+/, '')); out.push('<ul>' + li.map((x) => `<li>${inline(x)}</li>`).join('') + '</ul>'); continue; }
    const p = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|\s*\||\s*[-*]\s)/.test(lines[i])) p.push(lines[i++]); out.push(`<p>${inline(p.join(' '))}</p>`);
  }
  return out.join('\n');
}

/** 独立晨报页（nightly.html）：摘要芯片 + 完整 Markdown 晨报 + 结构化明细。 */
export async function mountNightlyPage(host = document.getElementById('nightly-page'), { fetchImpl = globalThis.fetch } = {}) {
  if (!host) return null;
  let L;
  try { const r = await fetchImpl(URL_LATEST + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw Error(String(r.status)); L = await r.json(); }
  catch (e) { host.dataset.state = 'missing'; host.replaceChildren(el('p', '还没有晨报（读不到 ' + URL_LATEST + '：' + e.message + '）。在 TigerMessenger 目录运行 $NODE tools/nightly/run-nightly.mjs --no-jev 生成。', 'nr-dim')); return null; }
  document.title = `夜间晨报 · ${L.date || ''}`;
  const head = chipsRow(L, `夜间晨报 · ${L.date || '日期未知'}`);
  const body = el('article', undefined, 'nr-md');
  if (L.report) {
    try { const r = await fetchImpl(L.report + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw Error(String(r.status)); body.innerHTML = mdToHtml(await r.text()); }
    catch (e) { body.append(el('p', `完整晨报 ${L.report} 读不了（${e.message}），下面只列结构化明细。`, 'nr-dim')); }
  }
  const det = el('section', undefined, 'nr-details'); det.append(el('h2', '结构化明细'), ...renderDetails(L));
  const src = el('p', undefined, 'nr-dim'); if (L.report) { const a = el('a', '原始 Markdown：' + L.report); a.href = L.report; a.target = '_blank'; a.rel = 'noopener'; src.append(a); }
  host.dataset.state = 'ready'; host.dataset.date = L.date || '';
  host.replaceChildren(head, body, det, src);
  return L;
}

function degrade(host, state, text) {
  host.replaceChildren(); host.dataset.state = state;
  const head = el('div', undefined, 'nr-head'); head.append(el('i', '', 'nr-dot'), el('b', '夜间晨报'), el('span', text, 'nr-dim')); host.append(head);
}

export async function mountNightlyPanel(host = document.getElementById('nightly-report'), { fetchImpl = globalThis.fetch } = {}) {
  if (!host) return null;
  if (!document.getElementById('nightly-report-css')) { const s = el('style', css); s.id = 'nightly-report-css'; document.head.append(s); }
  let r;
  try { r = await fetchImpl(URL_LATEST + '?t=' + Date.now(), { cache: 'no-store' }); } catch (e) { degrade(host, 'missing', '还没有晨报（读不到 ' + URL_LATEST + '）。在 TigerMessenger 目录运行 $NODE tools/nightly/run-nightly.mjs --no-jev 生成。'); return null; }
  if (!r.ok) { degrade(host, 'missing', `还没有晨报（${r.status}）。在 TigerMessenger 目录运行 $NODE tools/nightly/run-nightly.mjs --no-jev 生成。`); return null; }
  let L; try { L = await r.json(); } catch { degrade(host, 'error', '晨报数据读不了（latest.json 不是合法 JSON）。重跑夜间重建。'); return null; }
  if (!L || typeof L !== 'object' || !L.date) { degrade(host, 'error', '晨报数据缺字段（没有 date）。重跑夜间重建。'); return null; }
  render(host, L); return L;
}

if (typeof document !== 'undefined') { const go = () => mountNightlyPanel().catch((e) => { const h = document.getElementById('nightly-report'); if (h) degrade(h, 'error', '晨报面板出错：' + e.message); }); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go(); }
