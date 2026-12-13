// Round2: wait legfix g43 -> promote -> perf bamboo -> promote -> perf environment -> promote.
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
const AUDIT = path.join(ROOT, 'evolution-lab', 'audit.jsonl');
function post(p, obj) { return new Promise((resolve, reject) => { const body = JSON.stringify(obj);
  const req = http.request({ host: '127.0.0.1', port: 8931, path: p, method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } },
    res => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => resolve({ status: res.statusCode, body: d })); });
  req.on('error', reject); req.end(body); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
function auditEvents() { try { return fs.readFileSync(AUDIT, 'utf8').trim().split('\n').map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } }
async function waitDone(genPrefix, sinceIso, timeoutMs = 40 * 60 * 1000) { const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) { const ev = auditEvents().filter(e => (e.genId || '').startsWith(genPrefix) && (!sinceIso || (e.ts || e.time || '') >= sinceIso));
    const done = ev.find(e => e.action === 'evolve_done'); const failed = ev.find(e => e.action === 'evolve_failed');
    if (done) return done.genId; if (failed) throw new Error(genPrefix + ' failed');
    await sleep(15000); }
  throw new Error(genPrefix + ' timeout'); }
const testRule = '硬性要求：改完必须自己跑运行时测试（无头浏览器打开正式画境 http://localhost:8931/frontend/tiger.html 至少 120 秒采样帧率/帧时间），把平均帧率与最差帧时间写进结果；平均 <30fps 或频繁 >100ms 长帧就继续改到达标，不许没测就交付。不要搞多出来的测试网页，改完直接晋升正式画境验收。';
async function run(assetId, issueId, parent, evidence, notes, genPrefix) {
  const since = new Date().toISOString();
  console.log('trigger', assetId, issueId); const r = await post('/api/evolution/evolve', { assetId, issueId, parent, evidence, notes });
  console.log('evolve resp', r.status, r.body.slice(0, 200)); const genId = await waitDone(genPrefix, since); console.log('done', genId);
  const p = await post('/api/evolution/promote', { genId }); console.log('promote', p.status, p.body.slice(0, 200)); return genId; }
(async () => {
  console.log('waiting legfix g43...'); const g43 = await waitDone('tiger-skin-g43', '2026-12-12T20:00:00Z');
  console.log('legfix done', g43); const p = await post('/api/evolution/promote', { genId: g43 }); console.log('promote legfix', p.status, p.body.slice(0, 200));
  await run('bamboo', 'bamboo-5', 'base',
    '2026-12-12 22:52 用户报告正式画境卡死。监工查证：bamboo.js update() 每帧对全部竹子刚体 wakeUp()，物理永不休眠；syncFromPhysics 每帧全量分段弯曲+次级枢轴。队列晋升未经运行时测试。',
    '只动 frontend/js/bamboo.js：1. 去掉每帧全量 wakeUp，只在虎靠近/碰撞/强风时唤醒，远处允许休眠；2. 远处竹子弯曲/枢轴降频轮转更新；3. 保留竹节/雪压/风摆与回滚开关。' + testRule, 'bamboo-g');
  await run('environment', 'environment-5', 'base',
    '正式画境卡死嫌疑二：environment.js 雪/雨粒子每帧全量循环且每粒子查地形高度 _groundY，活跃数小于总数时仍全量更新。',
    '只动 frontend/js/environment.js：1. 粒子只更新活跃数；2. 地形高度查询降频/缓存；3. 保留溪水波纹/足迹涟漪/昼夜效果与回滚开关。' + testRule, 'environment-g');
  console.log('round2 perf done');
})().catch(e => { console.error('round2 failed:', e.message); process.exit(1); });
