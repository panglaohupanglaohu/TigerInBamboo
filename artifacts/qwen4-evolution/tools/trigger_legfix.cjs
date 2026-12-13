// Supervisor urgent: leg-root / torso junction gaps (user screenshots 2026-12-12 22:55, 23:01).
const http = require('http');
const evidence = [
  '2026-12-12 22:55 与 23:01 用户正式画境截图：老虎腿与躯体连接部分有问题——腿根/髋部/肩部出现白缝，腿像插上去的与躯干脱节；夜间截图躯干显长、肩背黑块、腿部发白。',
  '对应诊断 tiger-skin-5：scap 与 hip 骨骼绑定了却从不驱动，肩胛/髋部皮肤被上臂硬拉。',
].join('\n');
const notes = [
  '监工要求（父本 g42，只动 frontend/assets/swampTiger/tigerSkinV3.js）：',
  '1. 驱动 scap/hip 骨骼随步态与躯干姿态运动，腿根皮肤随肩胛/髋骨一起动，衔接处不得露白缝、不得脱节；',
  '2. 腿根顶点权重过渡平滑，上臂摆动时髋肩皮肤不被硬拉出裂口；',
  '3. 不得回退 g37/g40/g42 的坐标系、guard、bodyD 缩放、IK 钳制、步态缓动修复；躯干不得拉长；',
  '4. 新增回滚开关；不要搞测试网页，改完直接晋升正式画境 http://localhost:8931/frontend/tiger.html 验收。',
  '验收：行走/扑食时四腿根部与躯干无白缝无脱节，50s/2min/8min 不拉长不断开。',
].join('\n');
const body = JSON.stringify({ assetId: 'tiger-skin', issueId: 'tiger-skin-5', parent: 'tiger-skin-g42-mxk51stb', evidence, notes });
const req = http.request({ host: '127.0.0.1', port: 8931, path: '/api/evolution/evolve', method: 'POST',
  headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } },
  res => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => console.log(res.statusCode, d)); });
req.on('error', e => { console.error('trigger failed:', e.message); process.exit(1); });
req.end(body);
