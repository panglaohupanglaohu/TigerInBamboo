// Supervisor: g18 acceptance failed (null dur in _beginPounce reproduced), evolve fix parented on g18.
const http = require('http');
const evidence = [
  '监工验收 g18 不过关（2026-12-13 05:2x，候选画境真实扑食时复现）：',
  "Uncaught TypeError: Cannot read properties of null (reading 'dur')",
  'at Tiger._beginPounce (tiger.js:785:32) at Tiger._huntStep (tiger.js:1050:31) at Tiger.update (tiger.js:1290:26)。',
  'g18 只加了呼吸-耗氧与控制器 null guard/颈限位，没有修 _beginPounce：prey._takeOff 后 prey._flight 仍为 null 时 f.dur 直接抛错，画境时间停在卯时06:22 不再走动。',
  '已知无关404：api/config、api/species、favicon。',
].join('\n');
const notes = [
  '监工反馈修复（父本 g18，只动 frontend/js/tiger.js 与 frontend/js/bio/FelineLocomotionController.js，保留 g18 呼吸-耗氧/颈限位/null guard，不得回退 g37/g40/g42/g44 蒙皮修复）：',
  '1) _beginPounce 必须 guard：_takeOff 后 _flight 仍为 null/缺 dur/from/to 时不得抛错——合成合理飞行弧（from=猎物当前位置、to=逃逸目标、dur 为有限正数）或优雅放弃本次扑击转入思量/巡游，且不得每帧重试刷错冻结画境；同类 prey/pos/boneMap 读取一并 guard。',
  '2) 扭脖子：颈/头 yaw 总量（含 tiger.js 瞄准/追视增量叠加后）钳在解剖限位内。',
  '3) 平地升起/走路四肢不动/碎片化：脚掌贴地、行走四肢摆动、所有偏移帧首撤销不累积。',
  '硬性要求：改完自己跑运行时测试（正式画境同款页面至少180秒且含真实扑食），报平均帧率与最差帧时间、零控制台报错（config/species/favicon 404 除外）才交付；平均<30fps或频繁>100ms长帧继续改。不要多开测试网页，候选直接正式画境验收。',
].join('\n');
const body = JSON.stringify({ assetId: 'tiger-motion', issueId: 'tiger-motion-4', parent: 'tiger-motion-g18-mxkwuogc', evidence, notes });
const req = http.request({ host: '127.0.0.1', port: 8931, path: '/api/evolution/evolve', method: 'POST',
  headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } },
  res => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => console.log(res.statusCode, d)); });
req.on('error', e => { console.error('trigger failed:', e.message); process.exit(1); });
req.end(body);
