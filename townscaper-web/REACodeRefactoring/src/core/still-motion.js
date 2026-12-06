/**
 * still-motion.js — 「先静后动」：看片子先看不动的，再看动的；代码也按这个分层。
 *
 *   静（still）  地形、建筑、构图、配色、光照、材质：几何 / 网格 / 材质 / 调色 / 布局。
 *                结果确定、不依赖时间，先构建。
 *   动（motion） 浪、云、单位、粒子、镜头、生长动画：模拟 / 动画 / 时间驱动 / 交互。
 *                叠在静层之上，只读静层的数据。
 *
 * 这里只放规则与排序（纯函数、无依赖），学习管线构建脚本、测试、系统工坊共用同一套规则：
 *   splitNote(note)        把一条视频学习笔记拆成 静 / 动 / 未归类 三组，每条带命中的词作为归类依据
 *   classifyCode(source)   按代码信号把一个文件归为 still / motion / mixed / none，带各信号命中数
 *   capabilityPhase(cap)   能力只能是 静 或 动：先看名字/作用的文字依据，没有再看落点代码的主导层
 *   orderStillFirst(list)  稳定分区：静的排在动的前面，组内保持原顺序（能力线排序、工坊执行顺序）
 *   stillPrereqs(caps)     动态能力的前置 = 同一能力线里的静态能力（线里没有静态能力时退到前置线）
 * 没有命中任何词的条目不编造归类，原样放进「未归类」。
 */

// ── 文字：视频笔记 / 能力名 ──
// 「不动 / 静止 / 静态」明确是静，先于「动」判；「动」只在成词时算（动画、移动、动态……），不单独匹配。
export const STILL_TERMS = [
  ['terrain', /地形|地貌|山体|山形|山脊|岛体|岛形|海岛|悬崖|崖面|台地|台阶|梯田|岩层|地层|坡面|高差|等高线|沉积|沙面|沙滩|洞口|洞穴|平地|岸线/],
  ['building', /建筑|房子|房屋|屋顶|屋檐|坡顶|瓦|墙|窗|门廊|拱|塔楼|灯塔|城堡|教堂|桥|街巷|院|柱|楼梯|栏杆|围墙|篱笆|码头|烟囱|门框|门芯|门|平顶/],
  ['grid', /网格|格子|三角|四边形|半边|拓扑|体素|tile|WFC|波函数|拼块|模块|铺砖|细分|顶点|法线|网面/i],
  ['composition', /构图|机位|视角|俯视|等距|轴测|剪影|轮廓|布局|比例|对称|留白|画面/],
  ['palette', /配色|调色|色板|颜色|色相|饱和|明度|色带|渐变|暗边|暗带|色调|LUT/i],
  ['light', /光照|打光|阴影|投影|AO|环境光遮蔽|高光|反射|雾|天空|日夜|晨昏|曝光|影子|软影|影/],
  ['material', /材质|纹理|贴图|描边|墨线|线稿|笔触|着色|勾边|质感|噪声图/],
  ['vegetation', /植被|树木|树冠|草地|草皮|花坛|苔/],
  ['still', /不动|静止|静态|静帧|定格|烘焙|预烘|一次性生成|生成时/],
];
export const MOTION_TERMS = [
  ['water', /浪|波浪|海浪|岸浪|潮|水流|瀑布|水花|涟漪|浪花|泡沫/],
  ['sky', /云|飘|风|旗摆|旗布|摆动|飘动|雨|雪花|飘雪|落叶/],
  ['units', /单位|士兵|敌人|小兵|维京|弓手|弓兵|长矛|近战|射击|箭|弹道|战斗|混战|击杀|受击|阵亡|尸体|血/],
  ['particles', /粒子|烟|火|火焰|火星|爆炸|尘|溅/],
  ['camera', /镜头|相机|运镜|推拉|摇镜|缩放镜头|跟拍|转台|环绕/],
  ['growth', /生长|长出|长成|建造动画|搭建过程|出现|消失|弹出|淡入|淡出|过渡|渐变动画|逐块/],
  ['animation', /动画|动态|动作|关键帧|帧动画|循环|往复|呼吸|闪烁|闪红|摆|晃|跳|飞|游动|走路|行走|奔跑|步态|移动|移位|漂移|扫过/],
  ['agents', /鸟|鱼|蝴蝶|羊|鸡|动物|人群|群体|寻路|导航|流场|路径|避让|排队|集群/],
  ['time', /实时|每帧|帧率|时钟|时间轴|计时|秒|周期|相位|速度|加速/],
  ['interaction', /拖拽|拖动|点击|点选|交互|编辑器|笔刷|操作|手柄|输入/],
];
const NOT_MOVING = /不动|静止|静态|静帧|定格/g;

function hits(text, terms, mask = null) {
  const s = mask ? String(text).replace(mask, '　') : String(text);
  const out = [];
  for (const [family, re] of terms) { const m = s.match(re); if (m) out.push({ family, term: m[0] }); }
  return out;
}

/** 一段文字的静/动依据。phase：still / motion / both / null（没有依据）。 */
export function classifyText(text) {
  const still = hits(text, STILL_TERMS), motion = hits(text, MOTION_TERMS, NOT_MOVING);
  const phase = still.length && motion.length ? 'both' : still.length ? 'still' : motion.length ? 'motion' : null;
  return { phase, still, motion };
}

// 工程过程/数值记录（测试名、文件名、轮次、读数）：不是对画面的观察，归入「未归类·过程记录」
const LOG = /\d|\.m?js\b|\.html\b|第\s*\d+\s*轮|判为|新建|新测|残差|\bdone\b|已接|接入|测试|验证|收敛|等价|对齐|迁移|重构|补齐|待做|TODO|PASS|对账|过期账/i;
const CLAUSE = /[。；;\n]+|，(?=[^，]{6,})|、(?=[^、]{10,})/;
// 主语在前：两边命中数相等时，先出现的词所在的一边定相（「海浪沿岸线推上来」是浪的事）
function firstAt(text, terms, mask) {
  const s = mask ? text.replace(mask, '　') : text;
  let best = Infinity;
  for (const [, re] of terms) { const m = s.match(re); if (m && m.index < best) best = m.index; }
  return best;
}
/**
 * 一条学习笔记 → 先静后动两层。每个分句按命中词归类：只命中静 → 静；只命中动 → 动；
 * 两边都命中 → 命中多的一边；相等时主语（先出现的词）定；仍分不出才两边都放（标 both）；都不命中 → 未归类（不编造）。
 */
export function splitNote(note) {
  const out = { still: [], motion: [], unsorted: [] };
  const seen = new Set();
  for (const raw of String(note || '').split(CLAUSE)) {
    const text = raw.replace(/^[\s,，、：:（(）)【】]+|[\s,，、：:（(【]+$/g, '').trim();
    if (text.length < 2 || seen.has(text)) continue;
    seen.add(text);
    const c = classifyText(text), by = (xs) => [...new Set(xs.map((x) => x.term))];
    if (!c.phase) { out.unsorted.push({ text, kind: LOG.test(text) ? 'log' : 'nobasis' }); continue; }
    let side = c.phase === 'both' ? (c.still.length > c.motion.length ? 'still' : c.motion.length > c.still.length ? 'motion' : null) : c.phase;
    if (!side) { const fs = firstAt(text, STILL_TERMS), fm = firstAt(text, MOTION_TERMS, NOT_MOVING); side = fs < fm ? 'still' : fm < fs ? 'motion' : null; }
    if (side === 'still') out.still.push({ text, by: by(c.still) });
    else if (side === 'motion') out.motion.push({ text, by: by(c.motion) });
    else { out.still.push({ text, by: by(c.still), both: true }); out.motion.push({ text, by: by(c.motion), both: true }); }
  }
  out.phase = out.still.length && out.motion.length ? 'both' : out.still.length ? 'still' : out.motion.length ? 'motion' : null;
  return out;
}

// ── 代码：原版文件 / 重构模块 ──
// 每个信号族数到上限 8（防止一个巨型循环把分数刷满），族数也记下来作为归类依据。
export const CODE_STILL = [
  ['geometry', /BufferGeometry|BufferAttribute|\.setAttribute\(|\.setIndex\(|\bvertices\b|\bindices\b|\btriangulat\w*/g],
  ['mesh-grid', /\bMesh\(|\bInstancedMesh\b|\bgrid\b|\bcells?\b|\bquads?\b|\bhalfedge\w*|\bvoxel\w*|\bheightmap\b|\bheightAt\b/gi],
  ['material', /Material\(|\bpalette\b|\bnew THREE\.Color\(|\btint\b|\btexture\b|\buvs?\b|\bcolorAt\b|\bvertexColors\b/g],
  ['layout', /\blayout\b|\bfootprint\w*|\bplace(?:ment|s|d)?\b|\bprefab\w*|\bwfc\b|\bsocket\w*|\btiles?\b/gi],
  ['light', /\bnormals?\b|\bcomputeVertexNormals\b|\bambientOcclusion\b|\bao\b|\bshadow\w*/gi],
];
export const CODE_MOTION = [
  ['time-uniform', /\buTime\b|\biTime\b|\btime\.value\b/g],
  ['clock', /performance\.now\(|Date\.now\(|requestAnimationFrame|new THREE\.Clock|\.getElapsedTime\(|\.getDelta\(/g],
  ['dt', /\b(?:dt|deltaTime|elapsed)\b/g],
  ['step', /\b(?:step|tick|simulate|integrate|advance)\w*\s*\(|\bupdate\s*\(\s*(?:dt|delta|t|time|now|elapsed)\b/g],
  ['kinematics', /\b(?:velocity|vel|speed|acceleration|accel|gravity|momentum)\b/g],
  ['animation', /\banimat\w*|\bAnimationMixer\b|\btween\w*|\bkeyframes?\b|\bmixer\b/g],
  ['agents', /\bparticles?\b|\bspawn\w*|\bagents?\b|\bboids?\b|\bflock\w*|\bprojectiles?\b/g],
  ['interaction', /addEventListener\(\s*['"](?:pointer\w*|mouse\w*|key\w*|touch\w*|wheel|click|dblclick)['"]|\bonpointer\w+|\bonclick\b/g],
  ['timers', /\bsetInterval\(|\bsetTimeout\(/g],
];
const CAP = 8;
function score(src, families) {
  const signals = {};
  let total = 0;
  for (const [family, re] of families) { const n = Math.min(CAP, (src.match(re) || []).length); if (n) { signals[family] = n; total += n; } }
  return { total, families: Object.keys(signals).length, signals };
}
const stripComments = (s) => String(s).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');

/**
 * 代码按信号归层：
 *   none   两边都不到 3 分（工具 / 数据 / 文档类）
 *   still  动的不到 3 分，或不到静的 1/5
 *   motion 静的不到 3 分，或不到动的 1/5
 *   mixed  两边都 ≥ 3 分且各占 ≥ 1/5，并且两边都至少有两族信号 —— 静动混在一起，待拆分
 */
export function classifyCode(source) {
  const src = stripComments(source);
  const s = score(src, CODE_STILL), m = score(src, CODE_MOTION);
  let phase;
  if (s.total < 3 && m.total < 3) phase = 'none';
  else if (m.total < 3 || m.total < s.total / 5 || m.families < 2) phase = s.total >= 3 ? 'still' : 'motion';
  else if (s.total < 3 || s.total < m.total / 5 || s.families < 2) phase = 'motion';
  else phase = 'mixed';
  return { phase, still: s.total, motion: m.total, stillSignals: s.signals, motionSignals: m.signals };
}

/** 能力 → 静 或 动（二选一）。依据顺序：名字/作用文字 → 落点代码的主导层 → 默认静（布局类能力）。 */
export function capabilityPhase(cap, code = null) {
  const words = [cap?.name, cap?.does, cap?.id].filter(Boolean).join(' ');
  const t = classifyText(words);
  if (t.phase === 'still') return { phase: 'still', by: 'text', terms: t.still.map((x) => x.term) };
  if (t.phase === 'motion') return { phase: 'motion', by: 'text', terms: t.motion.map((x) => x.term) };
  if (t.phase === 'both') {
    // 文字两边都有：名字里的主语决定（「浪」「单位」在前就是动，「屋顶」「地形」在前就是静）
    const name = String(cap?.name || words);
    const fs = firstAt(name, STILL_TERMS), fm = firstAt(name, MOTION_TERMS, NOT_MOVING);
    if (fs !== fm) return { phase: fs < fm ? 'still' : 'motion', by: 'text-first', terms: (fs < fm ? t.still : t.motion).map((x) => x.term) };
    return { phase: t.motion.length > t.still.length ? 'motion' : 'still', by: 'text-count', terms: [] };
  }
  if (code && code.phase !== 'none') return { phase: code.phase === 'motion' || (code.phase === 'mixed' && code.motion > code.still) ? 'motion' : 'still', by: 'code', terms: [] };
  return { phase: 'still', by: 'default', terms: [] };
}

/** 稳定分区：静在前、动在后，各组内保持原顺序。phaseOf(x) 返回 'still' | 'motion'。 */
export function orderStillFirst(list, phaseOf) {
  const still = [], motion = [];
  for (const x of list) (phaseOf(x) === 'motion' ? motion : still).push(x);
  return [...still, ...motion];
}

/**
 * 动态能力的前置静态能力：取「对应」的静态能力，不是整条线全挂上。
 * 候选范围逐级放宽（每条记 via）：
 *   module   任意线里与它同一重构模块或同一原版文件的静态能力（同一份代码的静层）
 *   line     它所在能力线（c.lines，主线 c.line 在前）里的静态能力
 *   requires 主线里没有静态能力时，主线的前置线（lineRequires）里的静态能力
 *   branch   仍没有时，同一分支（branchOf）其他线里的静态能力
 * 范围内按「对应度」排序取前 limit 个：同一重构模块 +8，同一原版文件 +6，同一重构目录 +3，
 * id 同前缀 +2，名称共享 ≥2 字的词 +1；同分时保持原顺序。
 * 返回 { prereqs: Map<capId, stillCapId[]>, via: Map<capId, 'module'|'line'|'requires'|'branch'>, orphans: capId[] }，
 * orphans = 三级范围里都没有静态能力的动态能力（列出来，不编造）。
 */
export function stillPrereqs(caps, lineRequires = {}, branchOf = null, { limit = 3 } = {}) {
  const lineOf = (c) => c.line || (c.lines || [])[0] || null;
  const byLine = new Map(), byBranch = new Map();
  for (const c of caps) {
    const l = lineOf(c); if (!l) continue;
    if (!byLine.has(l)) byLine.set(l, []); byLine.get(l).push(c);
    const b = branchOf?.(l); if (b) { if (!byBranch.has(b)) byBranch.set(b, []); byBranch.get(b).push(c); }
  }
  const dir = (p) => (p ? String(p).split('/').slice(0, -1).join('/') : null);
  const prefix = (id) => String(id).split('.')[0];
  const grams = (t) => { const s = String(t || '').replace(/[^\u4e00-\u9fa5a-z0-9]/gi, ''), g = new Set(); for (let i = 0; i + 1 < s.length; i++) g.add(s.slice(i, i + 2)); return g; };
  const score = (m, s) => {
    let n = 0;
    if (m.module && m.module === s.module) n += 8;
    if (m.original && m.original === s.original) n += 6;
    if (m.module && s.module && dir(m.module) === dir(s.module)) n += 3;
    if (prefix(m.id) === prefix(s.id)) n += 2;
    const gm = grams(m.name); for (const g of grams(s.name)) if (gm.has(g)) { n += 1; break; }
    return n;
  };
  const prereqs = new Map(), via = new Map(), orphans = [];
  for (const c of caps) {
    if (c.phase !== 'motion') continue;
    const l = lineOf(c), stills = (list) => (list || []).filter((x) => x.phase === 'still' && x.id !== c.id);
    const tiers = [
      ['module', () => caps.filter((x) => x.phase === 'still' && x.id !== c.id && ((c.module && x.module === c.module) || (c.original && x.original === c.original)))],
      ['line', () => [...new Set([l, ...(c.lines || [])])].flatMap((x) => stills(byLine.get(x)))],
      ['requires', () => (lineRequires[l] || []).flatMap((r) => stills(byLine.get(r)))],
      ['branch', () => stills(byBranch.get(branchOf?.(l)))],
    ];
    let pick = [], how = null;
    for (const [name, f] of tiers) { const pool = [...new Map(f().map((x) => [x.id, x])).values()]; if (pool.length) { pick = pool; how = name; break; } }
    const ranked = pick.map((x, i) => ({ id: x.id, s: score(c, x), i })).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, limit).map((x) => x.id);
    prereqs.set(c.id, ranked);
    if (how) via.set(c.id, how); else orphans.push(c.id);
  }
  return { prereqs, via, orphans };
}
