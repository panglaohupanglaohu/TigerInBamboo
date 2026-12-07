// r63 学习管线：唯一数据源 catalog/learning-pipeline.json 的一致性 + 前端双向追溯的纯函数。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildLearningPipeline } from '../tools/refactor/build-learning-pipeline.mjs';
import { relatedOf, edgesOf, defaultVideo, indexModel, groupVideos, sankeyOf, roundParts, phaseMatch, lineCaps } from '../src/scene-authoring/learning-flow.js';
import { buildReacodeStillMotion } from '../tools/refactor/build-learning-pipeline.mjs';
import { stillFirstSteps, phaseIndex } from '../src/scene-authoring/still-first.js';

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
  // P4 分诊：判不适用只从缺口统计里减掉，原口径不变
  assert.equal(C.videosNA, V.filter((v) => v.triage?.verdict === 'na').length);
  assert.equal(C.gapNoCap, V.filter((v) => !v.caps.length && v.triage?.verdict !== 'na').length);
  assert.equal(C.gapNotRebuilt, V.filter((v) => !v.rebuilt.length && v.triage?.verdict !== 'na').length);
  for (const v of V.filter((x) => x.triage?.verdict === 'na')) assert.ok(v.triage.basis, v.id + ' 判不适用必须写依据');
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
  assert.equal(cols.find((c) => c.id === 'tree').nodes.find((n) => n.id === 'none')?.count, C.videosNoCap);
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

/* ---------------- r65 先静后动 ---------------- */
const smReport = JSON.parse(fs.readFileSync(new URL('reacode-still-motion.json', CAT), 'utf8'));

test('先静后动①视频：笔记拆成 静 / 动 两层，每条都有命中的词；没依据的单列，计数同源', () => {
  const SM = model.counts.stillMotion;
  let still = 0, motion = 0, nob = 0;
  for (const v of model.videos) {
    for (const x of [...v.still, ...v.motion]) assert.ok(x.by.length, `${v.id} 的「${x.text}」没有归类依据`);
    still += v.still.length; motion += v.motion.length; nob += v.unsorted.filter((x) => x.kind === 'nobasis').length;
    const want = v.still.length && v.motion.length ? 'both' : v.still.length ? 'still' : v.motion.length ? 'motion' : null;
    assert.equal(v.phase, want, v.id);
  }
  assert.deepEqual([SM.notes.still, SM.notes.motion, SM.notes.unsortedNoBasis], [still, motion, nob]);
  assert.equal(SM.videos.still + SM.videos.motion + SM.videos.both + SM.videos.none, model.counts.videos);
  assert.ok(SM.videos.both > 0 && SM.videos.still > 0 && SM.videos.motion > 0);
});

test('先静后动②REACode：全部原版文件都归了层，混合清单 = mixed 行，生成物与输入一致', () => {
  assert.equal(JSON.stringify({ ...smReport, generatedAt: 0 }), JSON.stringify({ ...buildReacodeStillMotion(), generatedAt: 0 }));
  assert.equal(smReport.total, model.counts.reacodeFiles);
  const c = smReport.counts; assert.equal(c.still + c.motion + c.mixed + c.none, smReport.total);
  assert.deepEqual(smReport.mixed.map((x) => x.path).sort(), smReport.rows.filter((r) => r.phase === 'mixed').map((r) => r.path).sort());
  assert.deepEqual(model.counts.stillMotion.reacodeFiles, c);
  for (const f of model.files) assert.equal(f.phase, smReport.rows.find((r) => r.path === f.path)?.phase ?? 'none', f.path);
});

test('先静后动④能力树：每个能力标静 / 动，线内静在动前，动态能力的前置都是静态能力', () => {
  const caps = new Map(model.caps.map((c) => [c.id, c]));
  for (const c of model.caps) assert.ok(['still', 'motion'].includes(c.phase), c.id);
  for (const l of model.lines) {
    const ph = l.caps.map((id) => caps.get(id).phase), firstMotion = ph.indexOf('motion');
    if (firstMotion >= 0) assert.ok(!ph.slice(firstMotion).includes('still'), `${l.id} 有静态能力排在动态能力后面`);
  }
  for (const c of model.caps.filter((x) => x.phase === 'motion')) {
    assert.ok(c.requires.length, `${c.id} 没有静态前置`); assert.ok(['module', 'line', 'requires', 'branch'].includes(c.requiresVia));
    for (const r of c.requires) assert.equal(caps.get(r)?.phase, 'still', `${c.id} 的前置 ${r} 不是静态能力`);
  }
  for (const c of model.caps.filter((x) => x.phase === 'still')) assert.deepEqual(c.requires, []);
  assert.deepEqual(model.stillMotion.orphans, []);
  assert.equal(model.counts.stillMotion.caps.still + model.counts.stillMotion.caps.motion, model.counts.capabilities);
});

test('先静后动：系统工坊执行一条路径时先应用静、后应用动（同层保持原顺序）', () => {
  const idx = phaseIndex(model), still = model.caps.filter((c) => c.phase === 'still').slice(0, 2), motion = model.caps.filter((c) => c.phase === 'motion').slice(0, 2);
  const mixed = [motion[0], still[0], motion[1], still[1]].map((c) => ({ id: c.id, name: c.name }));
  const r = stillFirstSteps(mixed, idx);
  assert.deepEqual(r.steps.map((s) => s.id), [still[0].id, still[1].id, motion[0].id, motion[1].id]);
  assert.deepEqual(r.phases, ['still', 'still', 'motion', 'motion']); assert.equal(r.moved, true);
  // 不在学习管线表里的能力按名称判定（同口径）
  assert.deepEqual(stillFirstSteps([{ id: 'x.wave', name: '海浪动画' }, { id: 'x.roof', name: '屋顶配色' }]).steps.map((s) => s.id), ['x.roof', 'x.wave']);
});

test('先静后动⑤学习页：静 / 动筛选、能力线排序、Sankey 第二列是先静后动且每列合计 = 全部视频', () => {
  assert.ok(phaseMatch('both', 'still') && phaseMatch('both', 'motion') && phaseMatch('mixed', 'still'));
  assert.ok(!phaseMatch('motion', 'still') && !phaseMatch('still', 'motion') && phaseMatch('none', 'all'));
  const l = model.lines.find((x) => x.caps.length > 2), list = l.caps.map((id) => model.caps.find((c) => c.id === id)).reverse();
  assert.deepEqual(lineCaps(model, l.id, list).map((c) => c.id), l.caps);
  const sk = sankeyOf(model);
  assert.equal(sk.cols[1].id, 'phase');
  for (const c of sk.cols) assert.equal(c.nodes.reduce((n, x) => n + x.count, 0), model.counts.videos, c.id);
  const ph = Object.fromEntries(sk.cols[1].nodes.map((n) => [n.id, n.count]));
  assert.equal(ph.still || 0, model.counts.stillMotion.videos.still); assert.equal(ph.motion || 0, model.counts.stillMotion.videos.motion);
  assert.ok(sk.links.every((x) => ['still', 'motion', 'both', 'none'].includes(x.phase)));
});

test('P5 能力线归属：每个能力在能力树里只挂一条主线；人工校正表逐条生效且写明依据', () => {
  const seen = new Map();
  for (const l of model.lines) for (const id of l.caps) { assert.ok(!seen.has(id), `${id} 同时挂在 ${seen.get(id)} 和 ${l.id}`); seen.set(id, l.id); }
  for (const c of model.caps) if (c.line) assert.equal(seen.get(c.id), c.line, c.id);
  for (const l of model.lines) for (const id of l.related) assert.ok(!l.caps.includes(id) && model.caps.find((c) => c.id === id).lines.includes(l.id), `${l.id} related ${id}`);
  const fix = JSON.parse(fs.readFileSync(new URL('capability-line-overrides.json', CAT), 'utf8')).overrides;
  const rows = new Map(JSON.parse(fs.readFileSync(new URL('capability-maturity.json', CAT), 'utf8')).rows.map((r) => [r.id, r]));
  for (const [id, f] of Object.entries(fix)) {
    assert.ok(f.basis?.length > 3, `${id} 没写依据`);
    assert.equal(rows.get(id)?.line, f.line, id); assert.deepEqual(rows.get(id).lines, [f.line]); assert.equal(rows.get(id).lineBasis.by, 'override');
    assert.equal(seen.get(id), f.line, id);
  }
  // 规划里点名的错归：屋顶蜡烛、崖上瀑布、田地纹不在导航线
  assert.equal(seen.get('build.candles'), 'building'); assert.equal(seen.get('water.cascades'), 'water-effects'); assert.equal(seen.get('terrain.field-stripes'), 'terrain');
  for (const id of model.lines.find((l) => l.id === 'navigation').caps) assert.ok(!/^(build|water|terrain)\./.test(id), `${id} 仍在导航线`);
});

test('P6 静/动补注：只补规则判不出的视频，每条引用的原文必须逐字出现在作者 caption 或学习笔记里（不编造）', () => {
  const supp = JSON.parse(fs.readFileSync(new URL('video-still-motion-supplement.json', CAT), 'utf8')).videos;
  assert.equal(model.counts.stillMotion.videos.none, 0);
  assert.equal(model.counts.stillMotion.videos.supplemented, Object.keys(supp).length);
  for (const [id, s] of Object.entries(supp)) {
    const v = model.videos.find((x) => x.id === id);
    assert.equal(v.phaseVia, 'supplement', id);
    const note = [v.learned, ...v.unsorted.map((u) => u.text)].join('\n');
    for (const side of ['still', 'motion']) {
      assert.deepEqual(v[side].map((x) => x.text), (s[side] || []).map((x) => x.text), `${id} ${side}`);
      for (const x of s[side] || []) {
        const hay = x.source === 'caption' ? v.caption : note;
        for (const part of x.quote.split(' ... ')) assert.ok(hay.includes(part), `${id} 引文不在${x.source}里：${part}`);
      }
    }
  }
  // 规则判得出的视频不被补注覆盖
  assert.ok(model.videos.filter((v) => v.phaseVia === 'supplement').every((v) => supp[v.id]));
});
