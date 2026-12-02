#!/usr/bin/env node
// 视频洞察：把 285 条学习视频的逐帧复核笔记（REACodeRefactoring/artifacts/coverage/*-review*.md）
// 抽成「判定 / 缺口 / 代码落点」，再结合游戏是否在用，给每条视频一个评级、评论与下一步建议。
// 评级：seed 种子（核心机制已进游戏）· graft 可嫁接（库里有实现、游戏没用）· bud 芽（学了一半，有缺口）
//       leaf 叶（展示/参考）· fallen 落叶（与游戏无关，移出学习预算）
// 用法（TigerMessenger 目录）：node tools/learn/video-insights.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {layerOf} from '../refactor/code-ledger.mjs';

const CAT = 'src/scene-authoring/catalog', TW = '../townscaper-web', COV = `${TW}/REACodeRefactoring/artifacts/coverage`;
const THUMBS = [['REACodeRefactoring/learn/thumbs', 'refactor'], ['REACode/learn/thumbs', 'reacode'], ['REACode/learn/thumbs-unreg', 'reacode-unreg']];
const SYSTEMS = {terrain: 'scene', water: 'scene', light: 'scene', world: 'planet', effects: 'scene', building: 'object', life: 'object', vehicles: 'object', combat: 'object', foundation: 'tooling'};
export const SYSTEM_NAMES = {planet: '球系统', scene: '场景系统', object: '物件系统', tooling: '工具链'};
export const GRADES = {seed: '种子·已进游戏', graft: '可嫁接', bud: '芽·有缺口', leaf: '叶·参考', fallen: '落叶·无关'};

const plain = (s) => String(s || '').replace(/\*\*|`|^[-*]\s+/gm, '').replace(/\s+/g, ' ').trim();
export function section(md, names) {
  const parts = md.split(/^## /m).slice(1);
  const hit = parts.find((p) => names.some((n) => p.startsWith(n)));
  return hit ? hit.slice(hit.indexOf('\n') + 1).trim() : '';
}
export function pickReview(files, id) {
  const own = files.filter((f) => f.startsWith(id + '-') && f.endsWith('.md'));
  const rank = (f) => (f === `${id}-review.md` ? 1e6 : +(f.match(/-r(\d+)\.md$/)?.[1] || 0));
  return own.sort((a, b) => rank(b) - rank(a))[0] || null;
}
const balanced = (s) => [['（', '）'], ['(', ')'], ['「', '」']].every(([a, b]) => s.split(a).length === s.split(b).length) && (s.match(/"/g) || []).length % 2 === 0;
export function parseReview(md) {
  const frames = +(md.match(/(\d+)\s*帧/)?.[1] || 0);
  const verdictRaw = section(md, ['判定', '全帧复核', '全帧核验']);
  const verdict = plain(verdictRaw.split(/\n\s*\n/)[0]).slice(0, 220);
  const land = section(md, ['代码落点', '实际改进', '学习承接']);
  const gaps = [];
  for (const m of (land + '\n' + section(md, ['剩余', '限制', '边界'])).matchAll(/缺[：:]\s*([^\n]+)/g))
    gaps.push(...m[1].split(/[、；;]/).map((s) => plain(s).replace(/[。.]$/, '')).filter(balanced).filter((s) => s.length > 1 && s.length < 40));
  const files = [...new Set([...land.matchAll(/(?:src|engine)\/[\w./-]+\.m?js/g)].map((m) => m[0]))];
  const kind = /无机制|与项目无关|与游戏无关/.test(verdictRaw) ? 'none' : /有机制/.test(verdictRaw) ? 'mechanism' : /纯美术|展示/.test(verdictRaw) ? 'art' : 'unknown';
  return {frames, verdict, gaps: [...new Set(gaps)].slice(0, 6), files, kind};
}
// 状态口径：实时 learn/data.js 用 done/partial/ref/na，旧 catalog 副本用 both/game/engine/ref/na/partial
export const IMPLEMENTED = new Set(['done', 'both', 'game', 'engine']);
export function grade(item, r, inGame) {
  if (item.status === 'na' || r.kind === 'none') return 'fallen';
  if (item.status === 'ref') return 'leaf';
  if (item.status === 'partial') return 'bud';
  if (IMPLEMENTED.has(item.status)) {
    if (r.files.length && inGame.length) return 'seed';
    if (r.files.length) return 'graft';
    return r.kind === 'art' ? 'leaf' : 'seed';
  }
  return 'bud';
}
// 人工批注：逐帧复核漏看的隐藏能力（2026-12-02 用户：「表面是台地诊断，其实也包含士兵布阵」）
export const MANUAL = {
  '815236105079398400': {gaps: [], files: ['src/world/vikings/squadFormation.js'], inGame: ['src/world/vikings/squadFormation.js'], grade: 'seed', system: 'object', layer: 'combat',
    comment: '表面是台地诊断，其实是布阵课：不规则格子悬停高亮、虚线路径、小队成纵队行军，到格后收成紧凑方块，一队一格、四队互不重叠。复核笔记写「单位不动」是漏看。',
    advice: '已学进游戏：squadFormation.js（方阵/就近分配/一队一格/圆阵/收进格子）接入龙纛与维京小队，取代旧的 6×2 细线阵。下一步可补行军纵队与地面选中描边。'},
  '817323301357948928': {grade: 'seed', system: 'object', layer: 'combat', files: ['src/world/vikings/squadFormation.js'], inGame: ['src/world/vikings/squadFormation.js'],
    comment: '三团方阵推近到一队 9 人：行列整齐但带轻微错位——这是「方阵不像网格」的参照。', advice: '已用作 blockSlots 的错位参数参照（jitter 约 6% 间距）。'},
  '984703192465330176': {grade: 'seed', system: 'object', layer: 'combat', files: ['src/world/vikings/squadFormation.js'], inGame: ['src/world/vikings/squadFormation.js'],
    comment: '8 人举圆盾围成一圈：被包围时的圆阵。', advice: '已学进游戏：两面以上受敌时近战队转圆阵（ringSlots/surrounded），弓队不转。'},
};
function liveItems() {
  const f = `${TW}/REACodeRefactoring/learn/data.js`;
  if (!fs.existsSync(f)) return null;
  const ctx = {window: {}}; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(f, 'utf8').replace(/^(const|let)\s+LEARN\b/m, 'globalThis.LEARN'), ctx);
  return (ctx.LEARN || ctx.window.LEARN)?.items || null;
}
const LAYER_CN = {terrain: '地形', building: '建筑', water: '水', light: '光照', world: '世界', life: '生命', effects: '烟火', vehicles: '载具', combat: '战斗', foundation: '基础工具'};
export function comment(item, r, g, {layer, system, inGame}) {
  const sys = SYSTEM_NAMES[system], files = r.files.slice(0, 2).map((f) => f.split('/').pop()).join('、');
  const head = r.verdict ? r.verdict.replace(/^(有机制|无机制)[^。]*?[。：:]\s*/, '').slice(0, 90) : (item.note || item.text || '').slice(0, 90);
  const take = {
    fallen: '与游戏无关，建议移出学习预算，作为落叶归档，不再占补学队列。',
    seed: `已经落到 ${files}${r.files.length > 2 ? ' 等' : ''}，游戏里在用（${inGame.length} 个）。建议给它补一张回归截图对照，防止后续重构把效果改坏。`,
    graft: `重构库里已有 ${files} 但游戏还没接——这是最便宜的收益，建议直接嫁接进${sys}的${LAYER_CN[layer]}层。`,
    bud: r.gaps.length ? `只学到一半：${r.gaps.slice(0, 3).join('、')} 还没做。建议排进下一轮补学，先补对${sys}影响最大的那一项。` : '登记了但还没有可运行实现，建议排进补学队列并先做一个最小演示页。',
    leaf: `偏展示/参考，没有新机制；可作为${sys}${LAYER_CN[layer]}的风格参照，不必单独实现。`,
  }[g];
  return {head, take};
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const items = liveItems() || JSON.parse(fs.readFileSync(`${CAT}/reacode-learn.json`, 'utf8')).LEARN.items;
  const vendor = new Set(JSON.parse(fs.readFileSync(`${CAT}/vendor-sync.json`, 'utf8')).files.filter((f) => f.status !== 'missing').map((f) => 'src/' + f.file));
  const covFiles = fs.readdirSync(COV);
  const rows = items.map((item) => {
    const thumb = THUMBS.find(([dir]) => fs.existsSync(path.join(TW, dir, item.id + '.jpg')));
    const file = pickReview(covFiles, item.id), r = file ? parseReview(fs.readFileSync(path.join(COV, file), 'utf8')) : parseReview('');
    const inGame = r.files.filter((f) => vendor.has(f));
    const layer = layerOf([item.where, item.note, ...r.files].join(' ')), system = SYSTEMS[layer];
    const g = grade(item, r, inGame), c = comment(item, r, g, {layer, system, inGame});
    const row = {id: item.id, date: item.date, project: item.project, topic: item.topic, status: item.status, thumb: thumb ? thumb[1] : null, review: file, frames: r.frames, kind: r.kind,
      verdict: r.verdict, gaps: r.gaps, files: r.files, inGame, layer, system, grade: g, comment: c.head, advice: c.take};
    return MANUAL[item.id] ? {...row, ...MANUAL[item.id], manual: true} : row;
  });
  const count = (k) => rows.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {});
  const gapFreq = {};
  for (const r of rows) if (r.grade === 'bud') for (const g of r.gaps) gapFreq[g] = (gapFreq[g] || 0) + 1;
  const doc = {schemaVersion: 1, generatedAt: new Date().toISOString(), source: 'REACodeRefactoring/artifacts/coverage 逐帧复核笔记 × vendor-sync 游戏在用',
    grades: count('grade'), systems: count('system'), thumbs: count('thumb'),
    graftFirst: rows.filter((r) => r.grade === 'graft').sort((a, b) => b.files.length - a.files.length).slice(0, 8).map((r) => r.id),
    topGaps: Object.entries(gapFreq).sort((a, b) => b[1] - a[1]).slice(0, 10), rows};
  fs.writeFileSync(`${CAT}/video-insights.json`, JSON.stringify(doc, null, 1) + '\n');
  console.log(JSON.stringify({grades: doc.grades, systems: doc.systems, thumbs: doc.thumbs, topGaps: doc.topGaps.slice(0, 5)}));
}
