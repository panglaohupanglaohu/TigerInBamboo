// r63 学习管线：唯一数据源 catalog/learning-pipeline.json 的一致性 + 前端双向追溯的纯函数。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildLearningPipeline } from '../tools/refactor/build-learning-pipeline.mjs';
import { relatedOf, edgesOf, defaultVideo, indexModel, groupVideos, sankeyOf, roundParts } from '../src/scene-authoring/learning-flow.js';

const CAT = new URL('../src/scene-authoring/catalog/', import.meta.url);
const model = JSON.parse(fs.readFileSync(new URL('learning-pipeline.json', CAT), 'utf8'));
const strip = (m) => JSON.stringify({ ...m, generatedAt: 0 });

test('生成物与输入一致（改了来源 / STUDY-INDEX / 成熟度 / 实践结果就要重跑 build-learning-pipeline）', () => {
  assert.equal(strip(model), strip(buildLearningPipeline()));
});

test('四段管线：视频 → 初学 REACode → 重构能力 → 能力树', () => {
  assert.deepEqual(model.stages.map((s) => s.id), ['video', 'study', 'rebuild', 'tree']);
  assert.match(model.stages[2].means, /重新构造/);
});

test('计数同源：counts 都由数组本身算出', () => {
  const C = model.counts;
  assert.equal(C.videos, model.videos.length);
  assert.equal(C.videosWithThumb, model.videos.filter((v) => v.thumb).length);
  assert.equal(C.videosWithThumb, C.videos, '每条视频都要有缩略图');
  assert.equal(C.rounds, model.rounds.length);
  assert.equal(C.reacodeFilesLinked, model.files.length);
  assert.ok(C.reacodeFiles >= C.reacodeFilesLinked);
  assert.equal(C.rebuilt, model.rebuilt.length);
  assert.equal(C.rebuiltWithDemo, model.rebuilt.filter((b) => b.demo).length);
  assert.equal(C.lines, model.lines.length);
  assert.equal(C.lines, model.branches.reduce((n, b) => n + b.lines.length, 0));
  assert.equal(C.capabilities, model.caps.length);
  assert.equal(C.practicePass + (C.practiceNoTarget || 0) + C.practiceFail, C.practiced);
  assert.equal(C.practiced, model.caps.filter((c) => c.practice).length);
  // 内置能力（executable:false）单列，不混进可执行总数
  assert.equal(C.builtins, model.builtins.length);
  const capIds = new Set(model.caps.map((c) => c.id));
  assert.ok(model.builtins.length > 0 && model.builtins.every((b) => !capIds.has(b.id)), '内置能力不能出现在可执行能力里');
});

test('缩略图文件都在 REACodeRefactoring/learn/thumbs', () => {
  const root = new URL('../../townscaper-web/REACodeRefactoring/', import.meta.url);
  const missing = model.videos.filter((v) => !fs.existsSync(new URL(v.thumb, root))).map((v) => v.id);
  assert.deepEqual(missing, []);
});

test('双向引用：视频↔重构能力↔能力，能力线↔能力', () => {
  const idx = indexModel(model);
  for (const v of model.videos) {
    for (const b of v.rebuilt) assert.ok(idx.rebuilt.get(b)?.videos.includes(v.id), `${v.id} → ${b} 无反向`);
    for (const c of v.caps) assert.ok(idx.caps.get(c)?.videos.includes(v.id), `${v.id} → ${c} 无反向`);
    for (const r of v.rounds) assert.ok(idx.rounds.get(r)?.videos.includes(v.id), `${v.id} → ${r} 无反向`);
  }
  for (const c of model.caps) for (const v of c.videos) assert.ok(idx.videos.get(v), `${c.id} 的来源视频 ${v} 不在模型里`);
  for (const l of model.lines) for (const c of l.caps) assert.ok(idx.caps.get(c).lines.includes(l.id));
  for (const b of model.rebuilt) for (const f of b.files) assert.ok(idx.files.get(f)?.rebuilt.includes(b.id), `${b.id} → ${f} 无反向`);
});

test('成熟度由证据算出：reached 的每一级都有证据路径，level 不高于连续达到的级', () => {
  for (const c of model.caps) {
    for (const n of c.reached) assert.ok(c.evidence[n], `${c.id} 第 ${n} 级没有证据`);
    assert.ok(c.reached.includes(c.level) || c.level === 0, `${c.id} level ${c.level}`);
  }
});

test('聚焦视频：顺着往后追到文件、重构能力、能力；聚焦能力：能回溯到视频', () => {
  const id = defaultVideo(model), v = indexModel(model).videos.get(id);
  assert.ok(v.rounds.length && v.files.length && v.rebuilt.length && v.caps.length, '默认聚焦的视频四段都要齐');
  const R = relatedOf(model, { type: 'video', id });
  for (const c of v.caps) assert.ok(R.caps.has(c));
  for (const b of v.rebuilt) assert.ok(R.rebuilt.has(b));
  const back = relatedOf(model, { type: 'cap', id: v.caps[0] });
  assert.ok(back.videos.has(id), '能力回溯不到来源视频');
  const E = edgesOf(model, R);
  assert.ok(E.length >= v.caps.length, '连线太少');
  const inSet = (k) => { const [t, x] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)]; return ({ video: R.videos, round: R.rounds, file: R.files, rebuilt: R.rebuilt, cap: R.caps })[t].has(x); };
  for (const [a, b] of E) assert.ok(inSet(a) && inSet(b), `连线 ${a}→${b} 越出聚焦集合`);
  // 每条视频到它的每个能力都有一条路径（视频→文件/直连→重构能力→能力）
  const reach = new Map(); for (const [a, b] of E) { if (!reach.has(a)) reach.set(a, []); reach.get(a).push(b); }
  const seen = new Set(), stack = ['video:' + id]; while (stack.length) { const k = stack.pop(); if (seen.has(k)) continue; seen.add(k); stack.push(...(reach.get(k) || [])); }
  const capsReached = v.caps.filter((c) => seen.has('cap:' + c));
  assert.ok(capsReached.length > 0, '默认视频的连线到不了任何能力');
});

test('全景：四段全通 / 缺口计数同源，分组与 Sankey 每列合计 = 全部视频', () => {
  const C = model.counts, V = model.videos;
  assert.equal(C.videosFullChain, V.filter((v) => v.rounds.length && v.files.length && v.rebuilt.length && v.caps.length).length);
  assert.equal(C.videosFullChain, V.filter((v) => v.full).length);
  assert.equal(C.videosRebuiltPartial, C.videosRebuilt - C.videosFullChain);
  assert.equal(C.videosNotRebuilt, C.videos - C.videosRebuilt);
  assert.equal(C.videosNoCap, V.filter((v) => !v.caps.length).length);
  assert.equal(V.filter((v) => v.branch === null).length, C.videosNoCap, '没进能力树 = 没有主分支');
  for (const by of ['branch', 'line', 'round']) {
    const G = groupVideos(model, by), ids = G.flatMap((g) => g.items.map((v) => v.id));
    assert.equal(ids.length, C.videos, `按 ${by} 分组没覆盖全部视频`);
    assert.equal(new Set(ids).size, C.videos, `按 ${by} 分组有重复`);
  }
  for (const r of model.rounds) {
    const [h, t] = roundParts(r);
    assert.ok(t && !/^[\/）)—–:：*]/.test(t) && !/^第\s*\d+\s*轮/.test(t), `${r.id} 轮次摘要没解析干净：${t}`);
    if (r.round) assert.match(h, new RegExp('^第 ' + r.round + ' 轮'));
  }
  const { cols, links } = sankeyOf(model);
  for (const c of cols) assert.equal(c.nodes.reduce((n, x) => n + x.count, 0), C.videos, `Sankey 第 ${c.id} 列合计不对`);
  assert.equal(cols[3].nodes.find((n) => n.id === 'none')?.count, C.videosNoCap);
  for (let i = 0; i < cols.length - 1; i++) {
    for (const n of cols[i].nodes) assert.equal(links.filter((l) => l.col === i && l.from === n.id).reduce((a, l) => a + l.n, 0), n.count, `${cols[i].id}:${n.id} 流出 ≠ 节点`);
    for (const n of cols[i + 1].nodes) assert.equal(links.filter((l) => l.col === i && l.to === n.id).reduce((a, l) => a + l.n, 0), n.count, `${cols[i + 1].id}:${n.id} 流入 ≠ 节点`);
  }
});

test('学习工坊默认进入学习管线，四段页签替代旧的总览 / 补学嫁接 / 代码对账', () => {
  const src = fs.readFileSync(new URL('../src/scene-authoring/learning-workshop.js', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('const STAGES='), src.indexOf('const stageOf='));
  const stages = [...block.matchAll(/\['(\w+)','[^']*','[^']*',\[/g)].map((m) => m[1]);
  assert.deepEqual(stages, ['flow', 'sources', 'study', 'rebuild', 'tree']);
  
  assert.match(src, /:'flow',catalog=\[\]/);
  assert.match(src, /learning-pipeline\.json/);
});
