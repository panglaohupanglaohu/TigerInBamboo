// 系统工坊左栏 · REACode 全集：REACode 原版是最大能力集合。在能力库顶部放常驻横幅，并给「能力线 / 工坊分区」加第三个看法
// 「REACode 全集」——按场景层列出全部原版文件，只做标注：✓重构（优先用重构）/ 原版独有可直引 / 页面参考 / 原版更新待跟进。
// 独立模块、外挂到 capability-sidebar 上（不改它的模块 URL：拖放状态要和各工坊共用同一个实例）。数据：catalog/code-ledger.json。
export const REA_TAG = {'in-game-refactor': ['✓重构·在用', 'rea-ref-in'], 'adopt-refactor': ['✓重构·优先引入', 'rea-ref'], 'in-game-original': ['原版在用', 'rea-org-in'], 'adopt-original': ['原版独有·可直引', 'rea-org'], reference: ['页面参考', 'rea-page'], unreviewed: ['新发现', 'rea-new']};
const RANK = Object.keys(REA_TAG), KEY = 'tm.capability.reacode.v1';
const el = (t, x, c) => { const n = document.createElement(t); if (x !== undefined) n.textContent = x; if (c) n.className = c; return n; };

export function mountReacodeShelf(host, {layers, url = new URL('../scene-authoring/catalog/code-ledger.json', import.meta.url)} = {}) {
  let ledger = null, active = false, query = '';
  try { active = localStorage.getItem(KEY) === '1'; } catch {}
  const banner = el('button', undefined, 'rea-banner'); banner.type = 'button'; banner.hidden = true;
  const vBtn = el('button', 'REACode 全集', 'rea-v'); vBtn.type = 'button'; vBtn.title = '以 REACode 原版为最大全集按场景层列出，标注哪些已重构（优先用重构）、哪些原版独有可直引';
  const box = el('div', undefined, 'rea-list'); box.hidden = true;
  function attach() {
    const title = host.querySelector('.section-title'), views = host.querySelector('.cap-view'), list = host.querySelector('.cap-list');
    if (!title || !views || !list) return false;
    if (!banner.isConnected) title.after(banner);
    if (!vBtn.isConnected) { views.append(vBtn); for (const b of views.querySelectorAll('button:not(.rea-v)')) b.addEventListener('click', () => set(false)); }
    if (!box.isConnected) list.after(box);
    const search = host.querySelector('input'); if (search && !search.dataset.rea) { search.dataset.rea = '1'; search.addEventListener('input', () => { query = search.value.trim().toLowerCase(); if (active) draw(); }); }
    return true;
  }
  function set(on) { active = on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {} sync(); }
  vBtn.onclick = () => set(true); banner.onclick = () => set(true);
  function sync() {
    if (!attach()) return;
    host.classList.toggle('rea-active', active); vBtn.classList.toggle('on', active); banner.classList.toggle('on', active);
    box.hidden = !active; if (active) draw();
  }
  function drawBanner() {
    const S = ledger.sets, D = ledger.decisions; banner.hidden = false;
    banner.replaceChildren(el('b', 'REACode 能力全集 ' + S.reacode), el('span', `✓重构 ${S.overlap}（优先用）· 原版独有 ${D['adopt-original'] || 0} · 游戏在用 ${S.game}`));
    const bar = el('i', undefined, 'rea-bar'); for (const k of RANK) if (D[k]) { const x = el('u', undefined, REA_TAG[k][1]); x.style.flex = D[k]; x.title = REA_TAG[k][0] + ' ' + D[k]; bar.append(x); } banner.append(bar);
    banner.title = ledger.rule + '\n生成 ' + ledger.generatedAt;
  }
  function draw() {
    box.replaceChildren(el('p', 'REACode 是最大能力集合：按场景层列出全部原版文件。✓ 有重构落点的优先用重构版；原版独有的核心模块也可直接引入。能拖进管线的仍是「能力线 / 工坊分区」里的 ⚙ 可执行能力。', 'muted rea-note'));
    let shown = 0;
    for (const L of layers) {
      const rows = ledger.rows.filter((r) => r.layer === L.id && (!query || JSON.stringify(r).toLowerCase().includes(query))).sort((a, b) => RANK.indexOf(a.decision) - RANK.indexOf(b.decision) || a.source.localeCompare(b.source));
      if (!rows.length) continue; shown += rows.length;
      const d = el('details', undefined, 'rea-layer'); d.dataset.layer = L.id; d.open = !!query;
      const ref = rows.filter((r) => r.targets.length).length, org = rows.filter((r) => /original/.test(r.decision)).length;
      const s = el('summary'); s.append(el('span', (L.icon ? L.icon + ' ' : '') + L.name), el('small', `${rows.length} · ✓重构 ${ref} · 原版独有 ${org}`)); d.append(s);
      for (const r of rows) {
        const [label, cls] = REA_TAG[r.decision] || REA_TAG.reference, a = el('a', undefined, 'reacode-item ' + cls); a.dataset.source = r.source; a.dataset.decision = r.decision;
        a.href = new URL('../../../townscaper-web/REACode/' + r.source, import.meta.url); a.target = '_blank'; a.rel = 'noopener';
        a.title = (r.targets.length ? '重构落点（优先用）：' + r.targets.join('、') : r.kind + ' · 无重构落点，可直接引用原版') + (r.originalNewer ? '\n原版比重构更新，重构待跟进' : '');
        a.append(el('span', r.source.replace(/^(src|engine)\//, '')), el('small', label + (r.originalNewer ? ' · 原版更新' : ''))); d.append(a);
      }
      box.append(d);
    }
    if (!shown) box.append(el('p', '没有匹配的原版文件。', 'muted'));
  }
  fetch(url, {cache: 'no-store'}).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!d?.rows) return; ledger = d; drawBanner(); sync(); }).catch(() => {});
  // 左栏每次 render 会重建列表但保留 .cap-view / .cap-list 本身；万一整块重挂，再接一次
  new MutationObserver(() => { if (ledger && !vBtn.isConnected) sync(); }).observe(host, {childList: true});
  return {sync, get active() { return active; }};
}
