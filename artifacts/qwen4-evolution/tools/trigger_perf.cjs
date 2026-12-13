// Supervisor urgent perf fix: tiger.html freezes after queue promotions (untested).
const http = require('http');
function evolve(assetId, issueId, parent, evidence, notes) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ assetId, issueId, parent, evidence, notes });
    const req = http.request({ host: '127.0.0.1', port: 8931, path: '/api/evolution/evolve', method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } },
      res => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => { console.log(assetId, res.statusCode, d); resolve(d); }); });
    req.on('error', reject); req.end(body);
  });
}
const testRule = '硬性要求：改完必须自己跑运行时测试（无头浏览器打开正式画境 http://localhost:8931/frontend/tiger.html 至少 120 秒，采样帧率/帧时间），把平均帧率、最差帧时间写进结果；帧率不达标（平均 <30fps 或频繁 >100ms 长帧）就继续改到达标为止，不许没测就交付。不要搞多出来的测试网页，改完直接晋升正式画境验收。';
(async () => {
  await evolve('bamboo', 'bamboo-5', 'base',
    '2026-12-12 22:52 用户报告正式画境卡死，队列晋升后仍卡。监工查证：frontend/js/bamboo.js update() 每帧对全部竹子刚体 b.body.wakeUp()，物理永不休眠；syncFromPhysics 每帧全量分段弯曲+次级枢轴。',
    '监工要求（只动 frontend/js/bamboo.js）：1. 去掉每帧全量 wakeUp，只在虎靠近/碰撞/风力显著时唤醒，远处竹子允许物理休眠；2. 远处竹子弯曲/枢轴降频更新（如每 3-5 帧轮转一部分）；3. 保留竹节、雪压、风摆效果与回滚开关。' + testRule);
})().catch(e => { console.error(e.message); process.exit(1); });
