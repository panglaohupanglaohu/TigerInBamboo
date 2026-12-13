// Supervisor trigger: feed coordinate-frame analysis to Qwen4, parent = g37 (keep its guard fix).
const http = require('http');
const evidence = [
  '2026-12-12 14:42 用户截图（线上组合 skin-g35+motion-g9+family-g10，运行一段时间后）：',
  '母虎躯干显著拉长变细、腿相对变短、背部出现黑块；幼虎同样拉长。',
  '既有时间线：刷新后约50秒幼虎前腿从胸口断开，约2分钟母虎幼虎躯干拉长，约8分钟仍细长。',
  '用户原话：老虎的模型应该与自己的坐标系相关联，它的移动坐标系与世界坐标系关联。',
].join('\n');
const notes = [
  '监工读 tigerSkinV3.js 后的分析（g37 为父本，其 guard 漂移改虎局部系、rest 检查计入 bodyA 两处保留，禁止回退）：',
  '',
  '总原则：只允许两个坐标系。世界系只作用于虎组根节点（移动/转向/扑食位移）；',
  '全部骨骼、IK 目标、rest、guard 检查只在虎局部系内运算。任何一处混用都会随运行时间累积拉伸。',
  '',
  '隐患A（inv 时刻不一致）：drive() 开头捕获 inv=tiger.matrixWorld 的逆，guardCheck 与 setBoneTigerLocal 全程用它，',
  '但 bone.parent.matrixWorld 是实时更新的。若 motion/family 在同一帧内 skin drive 前后改了虎组位置/朝向，',
  'inv 与 parent.matrixWorld 不在同一时刻，骨骼局部变换被写入一帧的虎位移误差，虎走得越久累积越明显。',
  '要求：核对 tiger.html 中 motion/family/skin 的更新顺序；inv 必须在虎组变换定稿后于 drive 内现算',
  '（先 tiger.updateWorldMatrix(true,false) 再求逆），guardCheck 的 tigerLocal 必须用同一时刻的 inv。',
  '',
  '隐患B（bodyD 缩放与 IK 目标不同步）：bodyD 把旧 body 组缩放取三轴均值 k（clamp 0.6-1.6）写进 root 骨骼，',
  '但腿 IK 目标 pawRest+oldPawDelta 与 rest 矩阵未同步缩放。旧 body 缩放随扑食累积漂移时，',
  '躯干根骨骼放大、脚掌目标不动，结果正是截图形态：躯干拉长、腿显短。',
  '要求：bodyD 只保留旋转+平移，缩放强制为 1（蒙皮 rest 已是正确尺寸）；',
  '若认为必须保留缩放，k 钳到 [0.95,1.05] 且 IK 目标同步乘 k。二选一并在注释里写明理由。',
  '',
  '隐患C（IK 目标无钳制）：target=pawRest+(oldPawTigerLocal-oldRest) 无距离上限，旧骨骼一旦拉伸目标无限外移，',
  'aimMatrix 把腿骨拉长。要求：target 相对肩点 S 的距离钳到 0.97*(L1+L2)，把已有的 over 计算落到 target 本身。',
  '',
  '验证要求：把 guard 计数暴露为 tiger.userData.tigerV3.guard（heals/hardHeals/resets/geoHeals），',
  '监工长跑验收时读数应为 0 或个位数。补丁只动 frontend/assets/swampTiger/tigerSkinV3.js，',
  '保留全部 ?tiger=no* 回滚开关，本轮新增改动配新开关。',
  '',
  '验收标准：刷新后 50 秒幼虎前腿仍接在身上；2 分钟母虎幼虎躯干不拉长；',
  '8 分钟并经过多次真实扑食后不拉长、不断开、无碎片；幼虎紧跟母虎（多数距母 <=3m）且不重叠。',
].join('\n');
const body = JSON.stringify({
  assetId: 'tiger-skin',
  issueId: 'tiger-skin-8',
  parent: 'tiger-skin-g37-mxjxgqo9',
  evidence,
  notes,
});
const req = http.request({
  host: '127.0.0.1', port: 8931, path: '/api/evolution/evolve', method: 'POST',
  headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) },
}, (res) => {
  let d = '';
  res.on('data', (c) => { d += c; });
  res.on('end', () => console.log(res.statusCode, d));
});
req.on('error', (e) => { console.error('trigger failed:', e.message); process.exit(1); });
req.end(body);
