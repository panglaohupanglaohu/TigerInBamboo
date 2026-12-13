// Supervisor queue: run every not-yet-evolved issue in plan.json through Qwen4, sequentially.
// Per asset: chain parent = previous generation, promote the last successful one at asset end.
// Resumable: progress in artifacts/qwen4-evolution/run-all-progress.json; done issues skipped via audit.
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '../../..');
const PROG = path.join(__dirname, '../run-all-progress.json');
const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'evolution-lab/plan.json'), 'utf8'));
let prog = { done: {}, promoted: {}, failed: {} };
try { prog = JSON.parse(fs.readFileSync(PROG, 'utf8')); } catch (e) {}
const save = () => fs.writeFileSync(PROG, JSON.stringify(prog, null, 1));
const sleep = ms => new Promise(r => setTimeout(r, ms));
function post(p, obj) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(obj);
    const req = http.request({ host: '127.0.0.1', port: 8931, path: p, method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } },
      res => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => {
        try { resolve({ status: res.statusCode, json: JSON.parse(d) }); }
        catch (e) { resolve({ status: res.statusCode, json: null, raw: d }); } }); });
    req.on('error', reject); req.end(body);
  });
}
function newestGen(assetId, afterMs) {
  const dir = path.join(ROOT, 'evolution-lab/generations');
  let best = null;
  for (const name of fs.readdirSync(dir)) {
    if (!name.startsWith(assetId + '-g')) continue;
    const st = fs.statSync(path.join(dir, name));
    if (st.mtimeMs >= afterMs - 5000 && (!best || st.mtimeMs > best.mtimeMs)) best = { name, mtimeMs: st.mtimeMs };
  }
  return best && best.name;
}
async function waitGen(genId) {
  const metaPath = path.join(ROOT, 'evolution-lab/generations', genId, 'meta.json');
  const deadline = Date.now() + 45 * 60 * 1000;
  while (Date.now() < deadline) {
    await sleep(15000);
    try {
      const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      if (m.status === 'done') return 'done';
      if (m.status === 'failed' || m.status === 'error') return 'failed';
    } catch (e) {}
  }
  return 'timeout';
}
(async () => {
  const order = ['tiger-motion','tiger-habit','environment','bamboo','rabbit','pheasant','plants-dialog','tiger-model','tiger-skin','tiger-family'];
  for (const assetId of order) {
    const asset = plan.assets[assetId]; if (!asset) continue;
    let parent = prog.lastGen && prog.lastGen[assetId] ? prog.lastGen[assetId] : 'base';
    let lastOk = parent !== 'base' ? parent : null;
    for (const issue of asset.issues) {
      if (prog.done[issue.id]) { parent = prog.done[issue.id]; lastOk = parent; continue; }
      console.log(new Date().toISOString(), 'EVOLVE', assetId, issue.id, 'parent=' + parent, issue.title);
      const t0 = Date.now();
      let r;
      try {
        r = await post('/api/evolution/evolve', {
          assetId, issueId: issue.id, parent,
          evidence: '监工队列：按 plan.json 诊断逐条演化。资产：' + asset.name + '。问题：' + issue.title,
          notes: '只修改本资产白名单文件；保留此前世代已修复的行为，不要回退；新增回滚开关；改完自检语法。不要搞多出来的测试网页/预览页，改完直接晋升到正式画境 http://localhost:8931/frontend/tiger.html 上线验收。',
        });
      } catch (e) { console.log('  trigger error', e.message); prog.failed[issue.id] = e.message; save(); continue; }
      console.log('  trigger', r.status, JSON.stringify(r.json).slice(0, 200));
      await sleep(3000);
      const genId = (r.json && (r.json.genId || r.json.generationId || r.json.id)) || newestGen(assetId, t0);
      if (!genId) { console.log('  no genId found, skip'); prog.failed[issue.id] = 'no genId'; save(); continue; }
      const st = await waitGen(genId);
      console.log(' ', genId, st);
      if (st === 'done') {
        prog.done[issue.id] = genId; parent = genId; lastOk = genId;
        prog.lastGen = prog.lastGen || {}; prog.lastGen[assetId] = genId;
      } else { prog.failed[issue.id] = st + ' ' + genId; }
      save();
    }
    if (lastOk && !prog.promoted[assetId]) {
      const r = await post('/api/evolution/promote', { genId: lastOk });
      console.log('PROMOTE', assetId, lastOk, r.status, JSON.stringify(r.json).slice(0, 160));
      if (r.status === 200) { prog.promoted[assetId] = lastOk; save(); }
    }
  }
  console.log('ALL DONE', JSON.stringify({ done: Object.keys(prog.done).length, promoted: prog.promoted, failed: prog.failed }, null, 1));
})().catch(e => { console.error('runner crashed', e); process.exit(1); });
