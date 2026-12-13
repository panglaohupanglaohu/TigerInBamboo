// Supervisor trigger: cub gait naturalness + vertical bobbing, parent = g40 (live).
// Embeds observe_cub_bob stats if present.
const http = require('http'); const fs = require('fs'); const path = require('path');
let obs = '';
try {
  const o = JSON.parse(fs.readFileSync(path.join(__dirname, '../shots/longrun/cub-bob-obs.json'), 'utf8'));
  obs = '观察采样（正式页 ' + o.secs + 's，n=' + o.n + '）：cubGroupY=' + JSON.stringify(o.cubGroupY)
    + ' cubRootY=' + JSON.stringify(o.cubRootY) + ' cubChestY=' + JSON.stringify(o.cubChestY)
    + ' momRootY=' + JSON.stringify(o.momRootY) + ' guard=' + JSON.stringify(o.guard);
} catch (e) { obs = '观察采样文件缺失：' + e.message; }
const evidence = [
  '2026-12-12 用户在 g40 预览页与正式页观察：幼虎腿部行走不自然，且总是有点上下跳跃。',
  '拉伸已由 g40 修复并晋升（150s+4 扑食包围盒稳定 8.8 上下），本轮只修步态，不要动坐标系/guard/bodyD 缩放/IK 钳制。',
  obs,
].join('\n');
const notes = [
  '监工分析（tigerSkinV3.js，g40 为父本）：',
  '1. state.drop 由 avgDrop+over*0.8 驱动、缓动 dt*10；over 随每步脚掌目标可达性变化，躯干随步态一沉一浮。',
  '2. pitch/roll 由前后脚掌 dy 驱动、缓动 dt*8，foreY/hindY 随步态交替，躯干俯仰振荡。',
  '3. 幼虎体型 48%，但 drop 上限 0.6*TIGER_V3_K 等阈值是绝对值，对小虎相对振幅过大。',
  '要求：drop/pitch/roll 缓动放慢（时间常数至少翻倍）并按虎体型缩放阈值与增益；',
  'over 对 drop 的贡献加低通或死区，步态周期内的高频分量不得传到躯干；',
  '保留地形跟随（台阶/斜坡）能力。只动 frontend/assets/swampTiger/tigerSkinV3.js，新增回滚开关。',
  '验收：幼虎行走躯干上下振幅明显减小、步态自然；50s/2min/8min 不拉长不断开（回归）；距母多数 <=3m。',
].join('\n');
const body = JSON.stringify({ assetId: 'tiger-skin', issueId: 'tiger-skin-8', parent: 'tiger-skin-g40-mxk2gpx1', evidence, notes });
const req = http.request({
  host: '127.0.0.1', port: 8931, path: '/api/evolution/evolve', method: 'POST',
  headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) },
}, (res) => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => console.log(res.statusCode, d)); });
req.on('error', e => { console.error('trigger failed:', e.message); process.exit(1); });
req.end(body);
