// 证据腐化巡检：找出 reviewEvidence 早于其 where 指向模块最后修改时间的条目
//
// r351 重写匹配与排序（口径 203 + r339 记的全局档假阳性）：
//   1) where 里带 `/` 的 token 一律按 src 相对路径匹配（`water/shore` 只认 src/water/shore.js，
//      不再吃到 src/sphere/worldmap-shore.js）；
//   2) 不带 `/` 的 token 先按 basename 全等匹配，只有全等没命中才退化成子串匹配并标 weak；
//   3) 排序按「漂移时长 × 置信度权重」的最大值，而不是命中文件个数 —— 命中多往往只是关键词短；
//   4) scene-* / app.js / main.js 这类全站档位降权，避免一改就打出几十条陈旧；
//   5) 主排序只看**近期**漂移（默认 72h 内改过的模块），历史漂移单独统计 —— 否则永远被
//      几百小时前的老改动占满榜首，「续批」永远排不到真正刚改过的模块。
import fs from 'node:fs';
import path from 'node:path';

const root = '/Users/panglaohu/Downloads/TigerInBamboo/townscaper-web/REACodeRefactoring';
const srcDir = path.join(root, 'src');

const GLOBAL = new Set([
  'scenes.js',
  'scene-enhancement.js',
  'scene-capability-panel.js',
  'app.js',
  'main.js',
  'ui-layers.js',
]);
const W = { path: 1, stem: 1, loose: 0.4 };
const SINCE_H = Number(process.argv.find((a) => /^--since=/.test(a))?.split('=')[1] ?? 72);
const NOW = Date.now();

const srcFiles = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) srcFiles.push(p);
  }
})(srcDir);

const files = srcFiles.map((f) => ({
  rel: path.relative(root, f).split(path.sep).join('/'),
  base: path.basename(f),
  m: fs.statSync(f).mtimeMs,
}));

const raw = fs.readFileSync(path.join(root, 'learn/data.js'), 'utf8');
const data = JSON.parse(raw.replace(/^window\.LEARN\s*=\s*/, '').replace(/;\s*$/, ''));
const items = data.clips ?? data.items ?? data;

/** 把一个 where token 解析成候选文件 + 置信度 */
function matchToken(tok) {
  const t = tok.replace(/^src\//, '').replace(/^\.\//, '').replace(/^\/+/, '');
  const out = [];
  if (t.includes('/')) {
    const want = t.endsWith('.js') ? t : `${t}.js`;
    for (const f of files) if (f.rel === want || f.rel.endsWith(`/${want}`)) out.push({ f, conf: 'path' });
    return out;
  }
  const stem = t.replace(/\.js$/, '');
  if (!/[a-z]/i.test(stem)) return out;
  for (const f of files) if (f.base.replace(/\.js$/, '').toLowerCase() === stem.toLowerCase()) out.push({ f, conf: 'stem' });
  if (out.length) return out;
  for (const f of files) if (f.base.toLowerCase().includes(stem.toLowerCase())) out.push({ f, conf: 'loose' });
  return out;
}

const rows = [];
for (const it of items) {
  const ev = it.reviewEvidence;
  if (!ev) continue;
  const p = path.join(root, ev);
  if (!fs.existsSync(p)) {
    rows.push({ id: it.id, ev, where: it.where || '', missing: true, hits: [], score: 1e9, weak: true });
    continue;
  }
  const evT = fs.statSync(p).mtimeMs;
  const where = it.where || '';
  const toks = [...String(where).matchAll(/[A-Za-z0-9][A-Za-z0-9._/-]{2,}/g)].map((m) => m[0]);
  const byFile = new Map();
  for (const tok of toks) {
    for (const { f, conf } of matchToken(tok)) {
      const prev = byFile.get(f.rel);
      if (!prev || W[conf] > W[prev.conf]) byFile.set(f.rel, { f, conf });
    }
  }
  const hits = [];
  let score = 0;
  let recentScore = 0;
  let minAgeH = Infinity;
  for (const { f, conf } of byFile.values()) {
    if (f.m <= evT) continue;
    const newerH = (f.m - evT) / 3600000;
    const ageH = (NOW - f.m) / 3600000;
    const weight = W[conf] * (GLOBAL.has(f.base) ? 0.25 : 1);
    const recent = ageH <= SINCE_H;
    hits.push({ f: f.rel, newerH: +newerH.toFixed(1), ageH: +ageH.toFixed(1), recent, conf, weight: +weight.toFixed(2) });
    score = Math.max(score, newerH * weight);
    if (recent) {
      recentScore = Math.max(recentScore, newerH * weight);
      minAgeH = Math.min(minAgeH, ageH);
    }
  }
  if (!hits.length) continue;
  hits.sort((a, b) => b.newerH * b.weight - a.newerH * a.weight);
  rows.push({
    id: it.id,
    ev,
    where,
    hits,
    score: +score.toFixed(1),
    recentScore: +recentScore.toFixed(1),
    minAgeH: +minAgeH.toFixed(1),
    weak: hits.every((h) => h.conf === 'loose'),
  });
}

// 主排序 = 模块最近一次改动距今的小时数（升序）——「刚改过的模块、证据还没跟」排最前；
// 漂移时长只作同序内的次级依据（它受证据自身年龄影响，不能当主键）。
const recentRows = rows
  .filter((r) => r.recentScore > 0)
  .sort((a, b) => a.minAgeH - b.minAgeH || b.recentScore - a.recentScore);
const oldRows = rows.filter((r) => !r.recentScore).sort((a, b) => b.score - a.score);
console.log('候选（证据早于 where 模块改动）:', rows.length, '· 其中近期窗口内:', recentRows.length);
console.log(`排序=漂移时长×置信度权重（path/stem 1 · loose 0.4 · scene-*/app/main 0.25），近期窗口 ${SINCE_H}h`);
console.log('\n=== 近期漂移（本轮续批该做的） ===');
for (const r of recentRows.slice(0, 24)) {
  const tag = r.weak ? 'weak(子串)' : 'ok';
  console.log(`${r.id} | 模块 ${String(r.minAgeH).padStart(5)}h 前改 | drift ${String(r.recentScore).padStart(6)} | ${tag} | ${r.ev}`);
  for (const h of r.hits.filter((x) => x.recent).slice(0, 3)) {
    console.log(`     ${h.f} +${h.newerH}h (模块 ${h.ageH}h 前改) [${h.conf}×${h.weight}]`);
  }
}
console.log('\n=== 历史漂移（仅统计，先不做） ===');
for (const r of oldRows.slice(0, 6)) {
  console.log(`${r.id} | score ${String(r.score).padStart(6)} | ${r.missing ? 'MISSING' : 'ok'} | ${r.ev}`);
}
const out = path.join(root, 'artifacts/coverage/_evidence-rot-r351.json');
fs.writeFileSync(out, JSON.stringify(rows, null, 2));
console.log('written', path.relative(root, out));
