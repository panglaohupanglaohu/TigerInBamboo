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
import { buildCapabilityLineage } from '../../../townscaper-web/REACodeRefactoring/src/core/capability-lineage.js';
import { splitNote, classifyCode, capabilityPhase, orderStillFirst, stillPrereqs } from '../../../townscaper-web/REACodeRefactoring/src/core/still-motion.js';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const R = 'townscaper-web/REACodeRefactoring', RC = 'townscaper-web/REACode', CAT = 'TigerMessenger/src/scene-authoring/catalog';
const OUT = path.join(workspace, CAT, 'learning-pipeline.json');
const OUT_SM = path.join(workspace, CAT, 'reacode-still-motion.json');
const abs = (p) => path.join(workspace, p);
const exists = (p) => fs.existsSync(abs(p));
const readJson = (p, fallback = null) => { try { return JSON.parse(fs.readFileSync(abs(p), 'utf8')); } catch { return fallback; } };
const loadWindow = (p, key) => { const w = {}; new Function('window', fs.readFileSync(abs(p), 'utf8'))(w); return w[key]; };
const uniq = (a) => [...new Set(a.filter((x) => x !== undefined && x !== null && x !== ''))];
const VIDEO_ID = /^\d{15,20}$/;
const readText = (p) => { try { return fs.readFileSync(abs(p), 'utf8'); } catch { return null; } };
const codeCache = new Map();
const codeOf = (p) => { if (!codeCache.has(p)) { const t = readText(p); codeCache.set(p, t == null ? null : classifyCode(t)); } return codeCache.get(p); };

/**
 * 「先静后动」第 2 段：REACode 每个原版文件按代码信号归 静层（几何 / 网格 / 材质 / 调色 / 布局）
 * 或 动层（模拟 / 动画 / 时间驱动 / 交互）；两边都有足量信号的是「静动混合」，列成清单（只读，不改 REACode）。
 */
export function buildReacodeStillMotion() {
  const status = readJson(`${CAT}/reacode-file-status.json`);
  const rows = status.rows.map((r) => {
    const c = codeOf(`${RC}/${r.source}`);
    return c ? { path: r.source, kind: r.kind || null, phase: c.phase, still: c.still, motion: c.motion, stillSignals: c.stillSignals, motionSignals: c.motionSignals }
      : { path: r.source, kind: r.kind || null, phase: 'none', still: 0, motion: 0, stillSignals: {}, motionSignals: {}, missing: true };
  });
  const count = (ph) => rows.filter((r) => r.phase === ph).length;
  const mixed = rows.filter((r) => r.phase === 'mixed').sort((a, b) => Math.min(b.still, b.motion) - Math.min(a.still, a.motion) || a.path.localeCompare(b.path));
  return {
    schemaVersion: 1,
    generator: 'TigerMessenger/tools/refactor/build-learning-pipeline.mjs buildReacodeStillMotion()',
    rule: 'townscaper-web/REACodeRefactoring/src/core/still-motion.js classifyCode：静信号 = 几何/网格/材质/布局/光照，动信号 = uTime/时钟/dt/步进/运动学/动画/群体/交互/定时器；每族封顶 8，去注释后计数。none = 两边都 <3；mixed = 两边都 ≥3、各占 ≥1/5、各 ≥2 族',
    total: rows.length,
    counts: { still: count('still'), motion: count('motion'), mixed: count('mixed'), none: count('none') },
    mixed: mixed.map((r) => ({ path: r.path, still: r.still, motion: r.motion, stillSignals: r.stillSignals, motionSignals: r.motionSignals })),
    rows,
  };
}

export function buildLearningPipeline() {
  const learn = loadWindow(`${R}/learn/data.js`, 'LEARN');
  const pipeline = loadWindow(`${R}/learn/pipeline.js`, 'PIPELINE');
  const evolution = buildCapabilityEvolution(learn, pipeline);
  const status = readJson(`${CAT}/reacode-file-status.json`);
  const insights = readJson(`${CAT}/video-insights.json`, { rows: [] });
  const maturity = readJson(`${CAT}/capability-maturity.json`);
  // P6：规则判不出静/动的视频，按人工补注（每条引用 caption 或笔记原句）补两层；规则判得出的不覆盖
  const smSupp = readJson(`${CAT}/video-still-motion-supplement.json`).videos || {};
  const labMap = readJson(`${R}/learn/lab-map.json`, { labs: {} });
  const practice = readJson(`${CAT}/learning-practice.json`, null);
  // P4 视频分诊：na（判不适用）移出缺口统计；原始计数（videosNotRebuilt / videosNoCap）不变
  const triage = readJson(`${CAT}/video-triage.json`, { videos: {} }).videos || {};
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
  // 回链兜底：覆盖表没给 clips 的视频，看原版文件头（前 80 行）是否自报"帖子 ID / 原文"引用了它——原件自己写明学自哪条视频，才算回链。
  const citedBy = new Map();
  for (const row of status.rows) {
    const head = (readText(`${RC}/${row.source}`) || '').split('\n').slice(0, 80).join('\n');
    for (const m of head.matchAll(/(?<!\d)(\d{17,19})(?!\d)/g)) { if (!citedBy.has(m[1])) citedBy.set(m[1], []); citedBy.get(m[1]).push(row.source); }
  }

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
    // where 里常写成 `src/x.js#fn` 或 `page.html 某某开关`：去掉 #锚点与空格后的说明，只留路径（路径必须真实存在才算）
    const tokens = String(item.where || '').split(/\s*[·,，]\s*/).map((t) => t.trim().replace(/^([\w./-]+\.(?:js|mjs|html))(?:#\S*)?(?:\s.*)?$/, '$1')).filter(Boolean);
    // index.html 是整个重构版的应用外壳，不是某一项重构的演示页：不作为重构单元（否则会把无关视频与能力两两互连）
    const pages = tokens.filter((t) => /^[\w./-]+\.html$/.test(t) && t !== 'index.html' && exists(`${R}/${t}`));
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
    // 先静后动：整条学习笔记（不是截断后的 360 字）拆成 静 / 动 两层，每条带命中的词；没依据的进未归类，不编造
    const sm = splitNote(note), clip = (xs) => xs.map((x) => ({ text: short(x.text, 140), by: x.by, ...(x.both ? { both: true } : {}), ...(x.quote ? { source: x.source, quote: x.quote } : {}) }));
    const supp = !sm.phase && smSupp[id];
    if (supp) {
      const tag = (xs) => xs.map((x) => ({ text: x.text, by: ['补注:' + x.source], source: x.source, quote: x.quote }));
      sm.still = tag(supp.still || []); sm.motion = tag(supp.motion || []);
      sm.phase = sm.still.length && sm.motion.length ? 'both' : sm.still.length ? 'still' : sm.motion.length ? 'motion' : null;
      sm.supplemented = true;
    }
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
      files: uniq(filesOf.get(id) || []).length ? uniq(filesOf.get(id)) : uniq(citedBy.get(id) || []),
      filesVia: (filesOf.get(id) || []).length ? 'coverage-clips' : (citedBy.get(id) || []).length ? 'header-cite' : null,
      rebuilt: keys, caps: [], lines: [],
      phase: sm.phase, still: clip(sm.still), motion: clip(sm.motion), unsorted: sm.unsorted.map((x) => ({ text: short(x.text, 140), kind: x.kind })),
      ...(sm.supplemented ? { phaseVia: 'supplement' } : {}),
    });
  }
  // 原版实验页 → 重构演示页（lab-map），原版模块 → 重构落点（file-status targets）
  const pageFromLab = new Map();
  for (const [lab, v] of Object.entries(labMap.labs || {})) for (const p of v.pages || []) { if (!pageFromLab.has(p)) pageFromLab.set(p, []); pageFromLab.get(p).push(lab); }
  const statusOf = new Map(status.rows.map((r) => [r.source, r]));
  const fileLinks = [];
  const videoFiles = new Map(videos.map((v) => [v.id, v.files]));
  for (const u of rebuilt.values()) {
    u.modules = uniq(u.modules); u.videos = uniq(u.videos); u.does = uniq(u.does);
    const pageStem = u.demo ? path.basename(u.demo, '.html') : null;
    u.shots = uniq([...u.shots, ...(pageStem ? coveragePngs.filter((f) => f.startsWith(pageStem)).sort().map((f) => `artifacts/coverage/${f}`) : [])]).slice(0, 6);
    const fromLab = u.demo ? (pageFromLab.get(u.demo) || []).map((lab) => [...statusOf.keys()].find((s) => s === lab || s.endsWith('/' + lab))).filter(Boolean) : [];
    const fromTarget = status.rows.filter((r) => (r.targets || []).some((t) => u.modules.includes(t.path))).map((r) => r.source);
    const shared = u.videos.flatMap((v) => videoFiles.get(v) || []);
    // 与本能力相关的原版文件：同一视频学过的原版文件里，落点模块/实验页对得上的；对不上时退回该视频学过的全部原版文件
    const linked = uniq([...fromLab, ...fromTarget].filter((f) => shared.includes(f) || fromLab.includes(f)));
    u.files = linked.length ? linked : uniq(shared);
    for (const f of u.files) fileLinks.push([f, u.id]);
    const code = u.modules.map((m) => codeOf(`${R}/${m}`)).find((c) => c && c.phase !== 'none') || null;
    const ph = capabilityPhase({ name: u.name, does: u.does.join(' ') }, code);
    u.phase = ph.phase; u.phaseBy = ph.by;
  }

  // ── ④ 能力树：成熟度目录里的去重可执行能力 ──
  const branchOf = new Map(BRANCHES.flatMap((b) => b.lines.map((l) => [l, b.id])));
  const unitsByModule = new Map();
  for (const u of rebuilt.values()) for (const m of u.modules) { if (!unitsByModule.has(m)) unitsByModule.set(m, []); unitsByModule.get(m).push(u.id); }
  const videoById = new Map(videos.map((v) => [v.id, v]));
  const results = practice?.results || {};
  // 实践结论：direct 单独跑通；with-fix 按验证诊断补齐后通过；with-chain 按擂台登记整链通过；exempt 整链执行成功、唯一不过项是该分支登记豁免的规则；
  // with-target 莫西斯湖里没有作用对象，在登记的专用目标场景（agent/practice-targets.js）上本步 applied 且体素真变、验证不是 fail；
  // no-target 执行成功但当前场景（可编辑范围）里没有这个能力可作用的目标——没产生效果，不计入通过，单独计数
  const practiceOf = (p, at) => { const mode = !p.pass ? 'fail' : p.step === 'no-target' ? 'no-target' : p.context || 'direct';
    return { pass: !!p.pass && mode !== 'no-target', mode, detail: p.detail || '', ...(p.chain ? { chain: p.chain } : {}), ...(p.exempt ? { exempt: p.exempt } : {}), ...(p.target ? { target: p.target } : {}), at: p.at || at }; };
  const caps = maturity.rows.map((row) => {
    const ev = row.evidence || {}, v1 = String(ev[1] || '').split('#')[1] || null;
    const mod = String(ev[3] || '').replace(`${R}/`, '').split('#')[0];
    const orig = String(ev[2] || '').replace(`${RC}/`, '').split('#')[0];
    let units = unitsByModule.get(mod) || [];
    if (!units.length && v1 && videoById.has(v1)) units = videoById.get(v1).rebuilt;
        // 能力 meta 写明的全部来源视频（sources / sourceVideos / learn / provenance.records）都算这个能力的视频，不只取 ① 那一个
    const declared = (row.sourceClips || []).filter((v) => videoById.has(v));
    const vids = uniq([...(v1 && VIDEO_ID.test(v1) && videoById.has(v1) ? [v1] : []), ...declared, ...units.flatMap((u) => rebuilt.get(u)?.videos || []).filter((v) => !v1 || v === v1 || (rebuilt.get(units[0])?.videos.length || 0) <= 6)]);
    const lines = uniq(row.lines?.length ? row.lines : [row.line]).filter((l) => treeLines.has(l));
    const shotDir = String(ev[6] || '').split('#')[0].replace(/^TigerMessenger\//, '').replace(/\/report\.json$/, '');
    let e2eShots = [];
    try { e2eShots = fs.readdirSync(abs('TigerMessenger/' + shotDir)).filter((f) => /\.(png|jpg)$/.test(f)).sort().slice(0, 3).map((f) => `TigerMessenger/${shotDir}/${f}`); } catch {}
    const p = results[row.id];
    const ph = capabilityPhase(row, mod ? codeOf(`${R}/${mod}`) : null);
    return {
      id: row.id, name: row.name, tier: row.tier, layer: row.layer || null, line: lines[0] || null, lines,
      level: row.level, strictLevel: row.strictLevel, reached: row.reached || [], missing: row.missing || [], evidence: ev,
      original: orig || null, module: mod || null, videos: vids, rebuilt: units, files: orig && statusOf.has(orig) ? [orig] : [],
      e2eShots, practice: p ? practiceOf(p, practice.generatedAt) : null,
      phase: ph.phase, phaseBy: ph.by, phaseTerms: ph.terms, requires: [], requiresVia: null,
    };
  });
  // 先静后动第 4 段：动态能力的前置 = 对应的静态能力（同一份代码 → 同线 → 前置线 → 同分支，逐级就近，按对应度取前 3；找不到的列为孤儿）
  const lineage = buildCapabilityLineage(evolution, {});
  const lineRequires = Object.fromEntries(lineage.lines.filter((l) => l.kind === 'line').map((l) => [l.id, l.requires.map((r) => r.id)]));
  const pre = stillPrereqs(caps, lineRequires, (l) => branchOf.get(l));
  for (const c of caps) if (c.phase === 'motion') { c.requires = pre.prereqs.get(c.id) || []; c.requiresVia = pre.via.get(c.id) || null; }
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
    if (triage[v.id]) v.triage = { verdict: triage[v.id].verdict, basis: triage[v.id].basis, ...(triage[v.id].target ? { target: triage[v.id].target } : {}) };
  }
  // 能力树：每个能力只挂在主线（caps，合计 = 全部能力）；其余归属列为 related（相关，不计入线内能力数）
  const lines = BRANCHES.flatMap((b) => b.lines.map((l) => ({ id: l, name: familyName.get(l) || l, branch: b.id, caps: orderStillFirst(caps.filter((c) => c.line === l), (c) => c.phase).map((c) => c.id), related: caps.filter((c) => c.line !== l && c.lines.includes(l)).map((c) => c.id), videos: videos.filter((v) => v.lines.includes(l)).map((v) => v.id) })));

  // 原版文件：只收被某个视频或重构能力关联到的（全集数字仍写在 counts.reacodeFiles）
  const linkedFiles = uniq([...videos.flatMap((v) => v.files), ...[...rebuilt.values()].flatMap((u) => u.files), ...caps.flatMap((c) => c.files)]);
  const smReport = buildReacodeStillMotion(), smOf = new Map(smReport.rows.map((r) => [r.path, r.phase]));
  const files = linkedFiles.map((f) => { const r = statusOf.get(f) || {}; return { path: f, kind: r.kind || null, state: r.state || null, phase: smOf.get(f) || 'none', videos: videos.filter((v) => v.files.includes(f)).map((v) => v.id), rebuilt: [...rebuilt.values()].filter((u) => u.files.includes(f)).map((u) => u.id) }; });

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
    videosNA: videos.filter((v) => v.triage?.verdict === 'na').length,
    gapNotRebuilt: videos.filter((v) => !v.rebuilt.length && v.triage?.verdict !== 'na').length,
    gapNoCap: videos.filter((v) => !v.caps.length && v.triage?.verdict !== 'na').length,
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
  // 先静后动各段计数（同一份数据，页面只读）
  const vph = (ph) => videos.filter((v) => v.phase === ph).length;
  counts.stillMotion = {
    notes: { still: videos.reduce((n, v) => n + v.still.length, 0), motion: videos.reduce((n, v) => n + v.motion.length, 0),
      unsortedLog: videos.reduce((n, v) => n + v.unsorted.filter((x) => x.kind === 'log').length, 0), unsortedNoBasis: videos.reduce((n, v) => n + v.unsorted.filter((x) => x.kind === 'nobasis').length, 0) },
    videos: { still: vph('still'), motion: vph('motion'), both: vph('both'), none: videos.filter((v) => !v.phase).length, supplemented: videos.filter((v) => v.phaseVia === 'supplement').length },
    reacodeFiles: smReport.counts,
    filesLinked: { still: files.filter((f) => f.phase === 'still').length, motion: files.filter((f) => f.phase === 'motion').length, mixed: files.filter((f) => f.phase === 'mixed').length, none: files.filter((f) => f.phase === 'none').length },
    rebuilt: { still: rebuiltList.filter((u) => u.phase === 'still').length, motion: rebuiltList.filter((u) => u.phase === 'motion').length },
    caps: { still: caps.filter((c) => c.phase === 'still').length, motion: caps.filter((c) => c.phase === 'motion').length },
    prereqs: { module: [...pre.via.values()].filter((x) => x === 'module').length, line: [...pre.via.values()].filter((x) => x === 'line').length, requires: [...pre.via.values()].filter((x) => x === 'requires').length, branch: [...pre.via.values()].filter((x) => x === 'branch').length, orphans: pre.orphans.length },
  };
  // 成熟度：每一级有证据的能力数（不是“最高停在哪一级”的分布）
  const evidenceByLevel = Object.fromEntries((maturity.levels || []).map((l) => [l.n, caps.filter((c) => c.reached.includes(l.n)).length]));
  return {
    schemaVersion: 1,
    generator: 'TigerMessenger/tools/refactor/build-learning-pipeline.mjs',
    inputs: [`${R}/learn/data.js`, `${R}/learn/pipeline.js`, 'REA-agent/gifs/README.md', `${RC}/STUDY-INDEX.md`, `${CAT}/reacode-file-status.json`, `${CAT}/video-insights.json`, `${CAT}/capability-maturity.json`, `${CAT}/video-still-motion-supplement.json`, `${R}/learn/lab-map.json`, `${CAT}/learning-practice.json`],
    stages: [
      { id: 'video', name: '视频', means: '看到的效果：作者发布的原帖动图' },
      { id: 'study', name: '初学 REACode', means: '第一次学会：STUDY-INDEX 的学习轮次 + 原版实现/实验文件' },
      { id: 'rebuild', name: '重构能力', means: '重新构造出来的能力本身：能做什么、可运行的演示、效果截图' },
      { id: 'tree', name: '能力树', means: '重构能力归入分支 / 能力线，可执行能力接入系统工坊' },
    ],
    stillMotion: { rule: '先静后动：看片子先看不动的（地形 / 建筑 / 构图 / 配色 / 光照 / 材质），再看动的（浪 / 云 / 单位 / 粒子 / 镜头 / 生长）；代码与能力同口径', source: 'townscaper-web/REACodeRefactoring/src/core/still-motion.js', report: `${CAT}/reacode-still-motion.json`, orphans: pre.orphans },
    counts, levels: (maturity.levels || []).map((l) => ({ n: l.n, key: l.key, short: l.short, name: l.name })), evidenceByLevel,
    practice: practice ? { generatedAt: practice.generatedAt, runner: practice.runner, note: practice.note || '' } : null,
    branches: BRANCHES.map((b) => ({ id: b.id, name: b.name, does: b.does, lines: b.lines })),
    lines, videos, rounds, files, rebuilt: rebuiltList, caps, builtins: maturity.builtins || [],
  };
}

const stable = (m) => JSON.stringify(m, null, 1);
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const model = buildLearningPipeline(), sm = buildReacodeStillMotion();
  if (process.argv.includes('--check')) {
    for (const [file, built] of [['learning-pipeline.json', model], ['reacode-still-motion.json', sm]]) {
      const cur = readJson(`${CAT}/${file}`);
      if (!cur) { console.error(file + ' 不存在'); process.exit(1); }
      if (stable({ ...cur, generatedAt: 0 }) !== stable({ ...built, generatedAt: 0 })) { console.error(file + ' 与输入不一致：在 TigerMessenger 目录重跑 node tools/refactor/build-learning-pipeline.mjs'); process.exit(1); }
    }
    console.log('learning-pipeline.json / reacode-still-motion.json 与输入一致'); process.exit(0);
  }
  const at = new Date().toISOString();
  fs.writeFileSync(OUT, stable({ ...model, generatedAt: at }) + '\n');
  fs.writeFileSync(OUT_SM, stable({ ...sm, generatedAt: at }) + '\n');
  console.log(path.relative(workspace, OUT), JSON.stringify(model.counts));
}
