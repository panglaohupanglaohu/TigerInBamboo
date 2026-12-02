// 阶段卡补全口径（2026-12-02 用户截图：「这么多的来源，那么少的实现」）。
// 重构库 capability-evolution.js 的阶段卡只写「N 条来源 · M 部分实现」——已实现的条数根本不显示，看起来像几乎没做。
// 这里在渲染后改写阶段卡：已实现 / 部分 / 参考 / 无关 四段条，并在卡下列出全部「未实现」条目、原因、能否快速实现。
// 不改重构库源码（它是共享库）；数据仍来自同一份 learn 快照。

export const STATUS_KIND = { done: 'done', both: 'done', game: 'done', engine: 'done', partial: 'partial', ref: 'ref', na: 'na' };
export const KIND_LABEL = { done: '已实现', partial: '部分', ref: '参考', na: '无关', todo: '未做' };
const kindOf = (s) => STATUS_KIND[s] || 'todo';

// 逐条判断：能否快速实现（人工审过的条目；其余按状态给默认结论）
export const VERDICTS = {
  '926834721392340992': { fast: 'no', why: '旗尾硬边直切已实现并默认打开；剩下的「靠杆亮带」在 420² 源帧里只有 3–4 像素、读不出来，做了也无从验收。', next: '等更高清的原图；不再投入。' },
  '911913981731885056': { fast: 'done', why: '本轮补完：从原帧 f0006 量出暗点密度（≈3 粒/岛）、点径（岛宽 4.5%）、乘数 .18，固化为 DARK_DOTS_F0006 并默认打开。' },
  '1459169210752507904': { fast: 'no', why: '「缝带恒 1 格 + 精确正方 + 无长针」三者已证明互斥；要在生成期切补丁相位，会改动 grid-patch-rigid 全部基线。', next: '作为 grid.js 的可选开关另做，不动默认基线；需单独一轮。' },
  '815236105079398400': { fast: 'done', why: '表面是台地诊断，实际含士兵布阵；已学进游戏：squadFormation.js（一队一格、紧凑方阵、就近换位、圆阵）。' },
  '817323301357948928': { fast: 'done', why: '三团方阵的轻微错位，已作为 blockSlots 错位参数的参照进游戏。' },
  '984703192465330176': { fast: 'done', why: '8 人圆盾圈 = 被包围时的圆阵，已进游戏（ringSlots / surrounded）。' },
  '938395867215728640': { fast: 'maybe', why: '节点图本身已实现（node-graph-runtime.js），缺的是「彩色分组框」这个 UI。', next: '可在系统工坊管线画布上加分组框，半天量级。' },
  '1258005604066627586': { fast: 'no', why: '三角格拓扑已有；缺的是三角格的建筑模板，是美术资产不是代码。' },
  '1277554535297236994': { fast: 'no', why: '语言切换胶囊：游戏只有中文，没有多语言需求。' },
  '1189109278361165825': { fast: 'no', why: '「378 个模块」是作者手工资产量，画面里无法验证；我们的对应物是格点签名统计，口径不同。' },
};
const DEFAULT_VERDICT = {
  ref: { fast: 'no', why: '纯展示/风格参考：转台、成品巡览、资产换装，没有可抽取的机制。' },
  na: { fast: 'no', why: '与游戏无关：营销片、商店页、家具设计、他人作品、生日/节日问候。' },
  partial: { fast: 'maybe', why: '已有实现，残差待评估。' },
  todo: { fast: 'maybe', why: '尚未落地。' },
};
const FAST_LABEL = { yes: '可快速补完', maybe: '可做·需一轮', no: '不建议实现', done: '已补进游戏' };

export function phaseBreakdown(events) {
  const by = {};
  for (const e of events) {
    const p = (by[e.phase] ??= { done: 0, partial: 0, ref: 0, na: 0, todo: 0, open: [] });
    const k = kindOf(e.status); p[k]++;
    if (k !== 'done' || VERDICTS[e.id]) p.open.push(e);
  }
  return by;
}

export function verdictFor(e) { return VERDICTS[e.id] || DEFAULT_VERDICT[kindOf(e.status)] || DEFAULT_VERDICT.todo; }

const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };

/** 渲染后改写阶段卡并插入未实现清单。host = renderCapabilityEvolution 的容器；model = buildCapabilityEvolution 结果。 */
export function decoratePhaseCards(host, model, { onFocus } = {}) {
  const nav = host.querySelector('.evolution-phases'); if (!nav) return null;
  const br = phaseBreakdown(model.events);
  for (const btn of nav.querySelectorAll('button[data-evolution-phase]')) {
    const p = model.phases.find((x) => x.id === btn.dataset.evolutionPhase), c = br[p?.id]; if (!p || !c) continue;
    const total = p.posts || 1;
    btn.textContent = '';
    btn.classList.add('phase-card-v2');
    const bar = el('span', undefined, 'phase-bar');
    for (const k of ['done', 'partial', 'ref', 'na', 'todo']) if (c[k]) { const s = el('i', undefined, 'phase-seg phase-' + k); s.style.flexGrow = c[k]; s.title = `${KIND_LABEL[k]} ${c[k]}`; bar.append(s); }
    const pct = Math.round((c.done / total) * 100);
    btn.append(el('b', p.name), el('span', `${p.posts} 条来源 · 已实现 ${c.done}（${pct}%）`, 'phase-main'), bar,
      el('span', ['partial', 'ref', 'na', 'todo'].filter((k) => c[k]).map((k) => `${KIND_LABEL[k]} ${c[k]}`).join(' · ') || '全部已实现', 'phase-rest'));
    btn.title = `${p.name}：已实现 ${c.done} / 部分 ${c.partial} / 参考 ${c.ref} / 无关 ${c.na}`;
  }
  host.querySelector('.phase-open-list')?.remove();
  const all = model.events.filter((e) => kindOf(e.status) !== 'done');
  const sum = (f) => all.filter((e) => verdictFor(e).fast === f).length;
  const box = el('details', undefined, 'phase-open-list');
  box.open = true;
  box.append(el('summary', `未实现 ${all.length} 条：可快速补完 ${sum('yes')} · 可做需一轮 ${sum('maybe')} · 不建议实现 ${sum('no')}　（另有 ${model.events.filter((e) => VERDICTS[e.id]?.fast === 'done').length} 条本轮补进游戏：被误判为展示的布阵 3 条 + 暗点光圈）`));
  const phaseName = Object.fromEntries(model.phases.map((p) => [p.id, p.name]));
  const order = { yes: 0, maybe: 1, done: 2, no: 3 }, kOrder = { partial: 0, todo: 1, ref: 2, na: 3, done: 4 };
  const rows = model.events.filter((e) => kindOf(e.status) !== 'done' || VERDICTS[e.id]?.fast === 'done')
    .sort((a, b) => order[verdictFor(a).fast] - order[verdictFor(b).fast] || kOrder[kindOf(a.status)] - kOrder[kindOf(b.status)] || String(a.date).localeCompare(String(b.date)));
  const list = el('div', undefined, 'phase-open-rows');
  for (const e of rows) {
    const v = verdictFor(e), k = kindOf(e.status);
    const row = el('div', undefined, 'phase-open-row fast-' + v.fast); row.dataset.clip = e.id;
    const head = el('div', undefined, 'phase-open-head');
    head.append(el('span', FAST_LABEL[v.fast], 'phase-fast'), el('span', KIND_LABEL[k], 'phase-kind phase-' + k), el('time', e.date || ''), el('small', phaseName[e.phase] || e.phase));
    const title = (e.methods?.[0]?.name || e.text || e.note || e.id).replace(/\s+/g, ' ');
    const t = el('button', title.length > 70 ? title.slice(0, 70) + '…' : title, 'phase-open-title'); t.type = 'button'; t.onclick = () => onFocus?.(e.id);
    row.append(head, t, el('p', v.why, 'phase-why'));
    if (v.next) row.append(el('p', '下一步：' + v.next, 'phase-next'));
    list.append(row);
  }
  box.append(list);
  nav.after(box);
  return { breakdown: br, open: all.length, fast: { yes: sum('yes'), maybe: sum('maybe'), no: sum('no') } };
}
