#!/usr/bin/env node
// 学习管线唯一数据源：视频（看到的效果）→ 初学 REACode（第一次学会）→ 重构能力（重新构造出来的能力本身）→ 能力树（分支 / 能力线 / 可执行能力）。
// 学习工坊顶栏计数、管线主视图、逐视频模式都只读这份 catalog/learning-pipeline.json；不要在页面里另算数字。
// 运行：在 TigerMessenger 目录 node tools/refactor/build-learning-pipeline.mjs [--check]
//   --check：不写文件，只校验现有 json 与重新构建的结果一致（漂移检查）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRANCHES } from '../../../townscaper-web/REACodeRefactoring/src/core/capability-tree.js';
import { buildCapabilityEvolution } from '../../../townscaper-web/REACodeRefactoring/src/core/capability-evolution.js';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const R = 'townscaper-web/REACodeRefactoring', RC = 'townscaper-web/REACode', CAT = 'TigerMessenger/src/scene-authoring/catalog';
const OUT = path.join(workspace, CAT, 'learning-pipeline.json');
const abs = (p) => path.join(workspace, p);
const exists = (p) => fs.existsSync(abs(p));
const readJson = (p, fallback = null) => { try { return JSON.parse(fs.readFileSync(abs(p), 'utf8')); } catch { return fallback; } };
const loadWindow = (p, key) => { const w = {}; new Function('window', fs.readFileSync(abs(p), 'utf8'))(w); return w[key]; };
const uniq = (a) => [...new Set(a.filter((x) => x !== undefined && x !== null && x !== ''))];
const VIDEO_ID = /^\d{15,20}$/;

export function buildLearningPipeline() {
  const learn = loadWindow(`${R}/learn/data.js`, 'LEARN');
  const pipeline = loadWindow(`${R}/learn/pipeline.js`, 'PIPELINE');
  const evolution = buildCapabilityEvolution(learn, pipeline);
  const status = readJson(`${CAT}/reacode-file-status.json`);
  const insights = readJson(`${CAT}/video-insights.json`, { rows: [] });
  const maturity = readJson(`${CAT}/capability-maturity.json`);
  const labMap = readJson(`${R}/learn/lab-map.json`, { labs: {} });
  const practice = readJson(`${CAT}/learning-practice.json`, null);
  const insightOf = new Map(insights.rows.map((r) => [String(r.id), r]));
  const statusLabel = learn.labels || {};
  const treeLines = new Set(BRANCHES.flatMap((b) => b.lines));
  const familyName = new Map(evolution.families.map((f) => [f.id, f.name]));
  const eventLines = new Map(evolution.events.map((e) => [String(e.id), (e.families || []).filter((f) => treeLines.has(f))]));

  // ── ① 视频：README 原帖说明 ──
  const caption = new Map();
  const readme = fs.existsSync(abs('REA-agent/gifs/README.md')) ? fs.readFileSync(abs('REA-agent/gifs/README.md'), 'utf8') : '';
  for (const m of readme.matchAll(/^(\d{15,20})\s+\[(\d{4}-\d{2}-\d{2})\]\s*(.*)$/gm)) caption.set(m[1], m[3].trim());

  // ── ② 初学：STUDY-INDEX 每个学习轮次学了哪些视频 ──
  const study = fs.readFileSync(abs(`${RC}/STUDY-INDEX.md`), 'utf8');
  const rounds = [];
  const sections = study.split(/^## /m).slice(1);
  for (const sec of sections) {
    const head = sec.split('\n')[0].trim();
    if (!/轮|\d{4}-\d{2}-\d{2}/.test(head)) continue;
    const ids = uniq([...sec.matchAll(/\b(\d{17,19})\b/g)].map((m) => m[1]));
    if (!ids.length) continue;
    const no = head.match(/第\s*(\d+)\s*轮/);
    rounds.push({ id: 'r' + (rounds.length + 1), round: no ? Number(no[1]) : null, title: head.replace(/^[一二三四五六七八九十百·第节\d]+[、，,·\s]*/, '').slice(0, 80), date: (head.match(/\d{4}-\d{2}-\d{2}/) || [null])[0], videos: ids });
  }
  const roundsOf = new Map();
  for (const r of rounds) for (const id of r.videos) { if (!roundsOf.has(id)) roundsOf.set(id, []); roundsOf.get(id).push(r.id); }
  const filesOf = new Map();
  for (const row of status.rows) for (const c of row.clips || []) { const k = String(c); if (!filesOf.has(k)) filesOf.set(k, []); filesOf.get(k).push(row.source); }

  // ── ③ 重构能力：每个可运行演示页（没有演示页时按落点模块）是一项重新构造出来的能力 ──
  const pageTitle = new Map();
  const titleOf = (page) => {
    if (!pageTitle.has(page)) { let t = page; try { const m = fs.readFileSync(abs(`${R}/${page}`), 'utf8').match(/<title>([^<]*)/); if (m) t = m[1].replace(/\s*[·|—-]\s*(逐帧覆盖实验页|REACode\s*重构版|REACodeRefactoring|重构版)\s*$/, '').trim() || page; } catch {} pageTitle.set(page, t); }
    return pageTitle.get(page);
  };
  const coveragePngs = fs.existsSync(abs(`${R}/artifacts/coverage`)) ? fs.readdirSync(abs(`${R}/artifacts/coverage`)).filter((f) => f.endsWith('.png')) : [];
  const reviewShots = (id) => {
    const dir = abs(`${R}/artifacts/coverage`); let out = [];
    let files = []; try { files = fs.readdirSync(dir).filter((f) => f.startsWith(id + '-review') && f.endsWith('.md')).sort(); } catch {}
    for (const f of files.reverse()) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/[A-Za-z0-9_./-]+\.png/g)) {
      const p = m[0].replace(/^\.?\/?/, ''), rel = p.startsWith('artifacts/') ? p : `artifacts/coverage/${path.basename(p)}`;
      if (exists(`${R}/${rel}`)) out.push(rel);
    }
    return uniq(out);
  };
  const short = (s, n = 60) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const cleanNote = (s) => String(s || '').replace(/^\s*\d+帧[^；;：:。]*[；;：:。]\s*/, '').replace(/^[（(][^）)]*[）)]\s*[；;：:]?\s*/, '').trim();
  const rebuilt = new Map();
  const videos = [];
  for (const item of learn.items) {
    const id = String(item.id), ins = insightOf.get(id) || {};
    const tokens = String(item.where || '').split(/\s*[·,，]\s*/).map((t) => t.trim()).filter(Boolean);
    const pages = tokens.filter((t) => /^[\w./-]+\.html$/.test(t) && exists(`${R}/${t}`));
    const modules = uniq([...tokens.filter((t) => /^src\/[\w./-]+\.(?:js|mjs)$/.test(t) && exists(`${R}/${t}`)), ...(ins.files || []).filter((p) => exists(`${R}/${p}`))]);
    const shots = reviewShots(id);
    const does = item.reviewStages?.acceptanceScope || '';
    const keys = pages.length ? pages.map((p) => 'page:' + p) : modules.length ? ['module:' + modules[0]] : [];
    for (const key of keys) {
      if (!rebuilt.has(key)) {
        const page = key.startsWith('page:') ? key.slice(5) : null;
        rebuilt.set(key, { id: key, name: page ? titleOf(page) : path.basename(modules[0], '.js') + '（无独立演示页）', demo: page, does: [], modules: [], shots: [], videos: [], files: [], caps: [], lines: [] });
      }
      const u = rebuilt.get(key);
      u.videos.push(id); u.modules.push(...modules); u.shots.push(...shots); if (does) u.does.push(does);
    }
    const note = cleanNote(item.note || item.learned);
    videos.push({
      id, date: item.date, project: item.project, topic: item.topic, status: item.status, statusLabel: statusLabel[item.status] || item.status,
      title: short(note.split(/[。；;\n]/)[0] || ins.verdict || caption.get(id) || '视频 ' + id, 48),
      caption: caption.get(id) || item.text || '',
      learned: short(note, 360),
      verdict: ins.verdict || '',
      grade: ins.grade || null,
      thumb: exists(`${R}/learn/thumbs/${id}.jpg`) ? `learn/thumbs/${id}.jpg` : null,
      local: `REA-agent/gifs/${id}.mp4`,
      url: `https://x.com/OskSta/status/${id}`,
      frames: item.decodedFrames || ins.frames || null,
      rounds: roundsOf.get(id) || [],
      files: uniq(filesOf.get(id) || []),
      rebuilt: keys, caps: [], lines: [],
    });
  }
  // 原版实验页 → 重构演示页（lab-map），原版模块 → 重构落点（file-status targets）
  const pageFromLab = new Map();
  for (const [lab, v] of Object.entries(labMap.labs || {})) for (const p of v.pages || []) { if (!pageFromLab.has(p)) pageFromLab.set(p, []); pageFromLab.get(p).push(lab); }
  const statusOf = new Map(status.rows.map((r) => [r.source, r]));
  const fileLinks = [];
  for (const u of rebuilt.values()) {
    u.modules = uniq(u.modules); u.videos = uniq(u.videos); u.does = uniq(u.does);
    const pageStem = u.demo ? path.basename(u.demo, '.html') : null;
    u.shots = uniq([...u.shots, ...(pageStem ? coveragePngs.filter((f) => f.startsWith(pageStem)).sort().map((f) => `artifacts/coverage/${f}`) : [])]).slice(0, 6);
    const fromLab = u.demo ? (pageFromLab.get(u.demo) || []).map((lab) => [...statusOf.keys()].find((s) => s === lab || s.endsWith('/' + lab))).filter(Boolean) : [];
    const fromTarget = status.rows.filter((r) => (r.targets || []).some((t) => u.modules.includes(t.path))).map((r) => r.source);
    const shared = u.videos.flatMap((v) => filesOf.get(v) || []);
    // 与本能力相关的原版文件：同一视频学过的原版文件里，落点模块/实验页对得上的；对不上时退回该视频学过的全部原版文件
    const linked = uniq([...fromLab, ...fromTarget].filter((f) => shared.includes(f) || fromLab.includes(f)));
    u.files = linked.length ? linked : uniq(shared);
    for (const f of u.files) fileLinks.push([f, u.id]);
  }

  // ── ④ 能力树：成熟度目录里的去重可执行能力 ──
  const branchOf = new Map(BRANCHES.flatMap((b) => b.lines.map((l) => [l, b.id])));
  const unitsByModule = new Map();
  for (const u of rebuilt.values()) for (const m of u.modules) { if (!unitsByModule.has(m)) unitsByModule.set(m, []); unitsByModule.get(m).push(u.id); }
  const videoById = new Map(videos.map((v) => [v.id, v]));
  const results = practice?.results || {};
  // 实践结论：direct 单独跑通；with-fix 按验证诊断补齐后通过；with-chain 按擂台登记整链通过；exempt 整链执行成功、唯一不过项是该分支登记豁免的规则；
  // no-target 执行成功但当前场景（可编辑范围）里没有这个能力可作用的目标——没产生效果，不计入通过，单独计数
  const practiceOf = (p, at) => { const mode = !p.pass ? 'fail' : p.step === 'no-target' ? 'no-target' : p.context || 'direct';
    return { pass: !!p.pass && mode !== 'no-target', mode, detail: p.detail || '', ...(p.chain ? { chain: p.chain } : {}), ...(p.exempt ? { exempt: p.exempt } : {}), at: p.at || at }; };
  const caps = maturity.rows.map((row) => {
    const ev = row.evidence || {}, v1 = String(ev[1] || '').split('#')[1] || null;
    const mod = String(ev[3] || '').replace(`${R}/`, '').split('#')[0];
    const orig = String(ev[2] || '').replace(`${RC}/`, '').split('#')[0];
    let units = unitsByModule.get(mod) || [];
    if (!units.length && v1 && videoById.has(v1)) units = videoById.get(v1).rebuilt;
    const vids = uniq([...(v1 && VIDEO_ID.test(v1) && videoById.has(v1) ? [v1] : []), ...units.flatMap((u) => rebuilt.get(u)?.videos || []).filter((v) => !v1 || v === v1 || (rebuilt.get(units[0])?.videos.length || 0) <= 6)]);
    const lines = uniq(row.lines?.length ? row.lines : [row.line]).filter((l) => treeLines.has(l));
    const shotDir = String(ev[6] || '').split('#')[0].replace(/^TigerMessenger\//, '').replace(/\/report\.json$/, '');
    let e2eShots = [];
    try { e2eShots = fs.readdirSync(abs('TigerMessenger/' + shotDir)).filter((f) => /\.(png|jpg)$/.test(f)).sort().slice(0, 3).map((f) => `TigerMessenger/${shotDir}/${f}`); } catch {}
    const p = results[row.id];
    return {
      id: row.id, name: row.name, tier: row.tier, layer: row.layer || null, line: lines[0] || null, lines,
      level: row.level, strictLevel: row.strictLevel, reached: row.reached || [], missing: row.missing || [], evidence: ev,
      original: orig || null, module: mod || null, videos: vids, rebuilt: units, files: orig && statusOf.has(orig) ? [orig] : [],
      e2eShots, practice: p ? practiceOf(p, practice.generatedAt) : null,
    };
  });
  const capById = new Map(caps.map((c) => [c.id, c]));
  for (const c of caps) for (const u of c.rebuilt) { const unit = rebuilt.get(u); if (unit) unit.caps.push(c.id); }
  for (const u of rebuilt.values()) { u.caps = uniq(u.caps); u.lines = uniq([...u.caps.flatMap((c) => capById.get(c).lines), ...u.videos.flatMap((v) => eventLines.get(v) || [])]); }
  for (const v of videos) {
    v.caps = uniq([...caps.filter((c) => c.videos.includes(v.id)).map((c) => c.id)]);
    v.lines = uniq([...v.caps.flatMap((c) => capById.get(c).lines), ...(eventLines.get(v.id) || [])]);
    // 四段全通：学习轮次 + REACode 原版文件 + 重构能力 + 可执行能力都有；全景视图的计数与缺口清单都按这一口径
    v.full = !!(v.rounds.length && v.files.length && v.rebuilt.length && v.caps.length);
    // 主分支：第一个可执行能力所在能力线的分支；没有可执行能力 = 没进能力树（补学候选），为 null
    const capLine = v.caps.map((c) => capById.get(c).lines[0]).find(Boolean);
    v.branch = capLine ? branchOf.get(capLine) || null : null;
  }
  const lines = BRANCHES.flatMap((b) => b.lines.map((l) => ({ id: l, name: familyName.get(l) || l, branch: b.id, caps: caps.filter((c) => c.lines.includes(l)).map((c) => c.id), videos: videos.filter((v) => v.lines.includes(l)).map((v) => v.id) })));

  // 原版文件：只收被某个视频或重构能力关联到的（全集数字仍写在 counts.reacodeFiles）
  const linkedFiles = uniq([...videos.flatMap((v) => v.files), ...[...rebuilt.values()].flatMap((u) => u.files), ...caps.flatMap((c) => c.files)]);
  const files = linkedFiles.map((f) => { const r = statusOf.get(f) || {}; return { path: f, kind: r.kind || null, state: r.state || null, videos: videos.filter((v) => v.files.includes(f)).map((v) => v.id), rebuilt: [...rebuilt.values()].filter((u) => u.files.includes(f)).map((u) => u.id) }; });

  const rebuiltList = [...rebuilt.values()].sort((a, b) => b.videos.length - a.videos.length || a.name.localeCompare(b.name, 'zh'));
  const practiced = caps.filter((c) => c.practice);
  const counts = {
    videos: videos.length,
    videosWithThumb: videos.filter((v) => v.thumb).length,
    videosStudied: videos.filter((v) => v.rounds.length || v.files.length).length,
    videosRebuilt: videos.filter((v) => v.rebuilt.length).length,
    videosInTree: videos.filter((v) => v.caps.length || v.lines.length).length,
    videosFullChain: videos.filter((v) => v.full).length,
    videosRebuiltPartial: videos.filter((v) => v.rebuilt.length && !v.full).length,
    videosNotRebuilt: videos.filter((v) => !v.rebuilt.length).length,
    videosNoCap: videos.filter((v) => !v.caps.length).length,
    rounds: rounds.length,
    reacodeFiles: status.total,
    reacodeFilesLinked: files.length,
    rebuilt: rebuiltList.length,
    rebuiltWithDemo: rebuiltList.filter((u) => u.demo).length,
    rebuiltWithShots: rebuiltList.filter((u) => u.shots.length).length,
    rebuiltInTree: rebuiltList.filter((u) => u.caps.length).length,
    branches: BRANCHES.length,
    lines: lines.length,
    capabilities: caps.length,
    capabilitiesWithVideo: caps.filter((c) => c.videos.length).length,
    practiced: practiced.length,
    practicePass: practiced.filter((c) => c.practice.pass).length,
    practiceNoTarget: practiced.filter((c) => c.practice.mode === 'no-target').length,
    practiceFail: practiced.filter((c) => c.practice.mode === 'fail').length,
    builtins: (maturity.builtins || []).length,
  };
  // 成熟度：每一级有证据的能力数（不是“最高停在哪一级”的分布）
  const evidenceByLevel = Object.fromEntries((maturity.levels || []).map((l) => [l.n, caps.filter((c) => c.reached.includes(l.n)).length]));
  return {
    schemaVersion: 1,
    generator: 'TigerMessenger/tools/refactor/build-learning-pipeline.mjs',
    inputs: [`${R}/learn/data.js`, `${R}/learn/pipeline.js`, 'REA-agent/gifs/README.md', `${RC}/STUDY-INDEX.md`, `${CAT}/reacode-file-status.json`, `${CAT}/video-insights.json`, `${CAT}/capability-maturity.json`, `${R}/learn/lab-map.json`, `${CAT}/learning-practice.json`],
    stages: [
      { id: 'video', name: '视频', means: '看到的效果：作者发布的原帖动图' },
      { id: 'study', name: '初学 REACode', means: '第一次学会：STUDY-INDEX 的学习轮次 + 原版实现/实验文件' },
      { id: 'rebuild', name: '重构能力', means: '重新构造出来的能力本身：能做什么、可运行的演示、效果截图' },
      { id: 'tree', name: '能力树', means: '重构能力归入分支 / 能力线，可执行能力接入系统工坊' },
    ],
    counts, levels: (maturity.levels || []).map((l) => ({ n: l.n, key: l.key, short: l.short, name: l.name })), evidenceByLevel,
    practice: practice ? { generatedAt: practice.generatedAt, runner: practice.runner, note: practice.note || '' } : null,
    branches: BRANCHES.map((b) => ({ id: b.id, name: b.name, does: b.does, lines: b.lines })),
    lines, videos, rounds, files, rebuilt: rebuiltList, caps, builtins: maturity.builtins || [],
  };
}

const stable = (m) => JSON.stringify(m, null, 1);
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const model = buildLearningPipeline();
  if (process.argv.includes('--check')) {
    const cur = readJson(`${CAT}/learning-pipeline.json`);
    if (!cur) { console.error('learning-pipeline.json 不存在'); process.exit(1); }
    const a = stable({ ...cur, generatedAt: 0 }), b = stable({ ...model, generatedAt: 0 });
    if (a !== b) { console.error('learning-pipeline.json 与输入不一致：在 TigerMessenger 目录重跑 node tools/refactor/build-learning-pipeline.mjs'); process.exit(1); }
    console.log('learning-pipeline.json 与输入一致'); process.exit(0);
  }
  fs.writeFileSync(OUT, stable({ ...model, generatedAt: new Date().toISOString() }) + '\n');
  console.log(path.relative(workspace, OUT), JSON.stringify(model.counts));
}
