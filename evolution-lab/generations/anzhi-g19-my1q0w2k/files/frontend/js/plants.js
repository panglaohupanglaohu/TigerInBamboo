// 水生植物：菖蒲（靠水小石旁，翠叶白花）、芦苇（阔水两岸，浅赭石色叶）
import * as THREE from "../assets/vendor/three/three.module.js";
import * as BufferGeometryUtils from "../assets/vendor/three/jsm/utils/BufferGeometryUtils.js";
import { makeRandom, groundHeight, streamQuery, streamCurve } from "./environment.js";

// ---- 苇穗（Phragmites 圆锥花序）LOD 与风抖：含回滚开关 ----
// 回滚：config.plants.plumeLOD = false（或把 PLUME_LOD_DEFAULT 改为 false），一行切回旧实心锥台
const PLUME_LOD_DEFAULT = true; // true=程序化蓬松花序；false=旧锥台
const PLUME_LOD_DIST = 25;      // 相机距离 >25m 回退旧锥台，控制面数
const PLUME_WIND_AMP = 0.008;   // 穗缘风抖幅度（米）
// ---- 穗头—茎顶衔接（监工最高优先级）：含回滚开关 ----
// 回滚：config.plants.plumeFollow = false（或把 PLUME_FOLLOW_DEFAULT 改为 false）→
//       穗头退回旧「滞后 0.5s、flutter 不门控」，会复现穗头与茎顶脱节；正常验收必须保持 true。
const PLUME_FOLLOW_DEFAULT = true; // true=穗头刚性跟随茎顶；false=旧滞后行为（会脱节）
const PLUME_INSERT = 0.10;         // 穗头基部向下插入茎顶深度（米）：实体重叠，杜绝静态断口
const PLUME_TIP_SPAN = 0.30;       // 茎顶以上风抖门控渐变高度（米）：aPlumeW 由 0 升到 1
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // 黄金角 ≈137.5°，细枝螺旋排布
const _plumeWindU = { uTime: { value: 0 }, uAmp: { value: PLUME_WIND_AMP } };

// ---- 叶片真实横截面（中脉脊 + 叶缘内卷 + 扭转 + 复合下垂）：含回滚开关 ----
// 回滚：config.plants.leafSection = false（或把 LEAF_SECTION_DEFAULT 改为 false），
//       一行切回旧「宽度 1 段纸片 + 单向 Z 弧」；把 *_SEG_W 常量改回 1 亦等效。
const LEAF_SECTION_DEFAULT = true; // true=有横截面/扭转；false=旧纸片叶
const LEAF_MIDRIB = 0.014;         // 中脉脊深（米）：叶缘相对中脉内卷的量
const LEAF_TWIST = 1.3;            // 沿长度随机扭转幅度（弧度，约 ±0.65）
const LEAF_TAPER = 0.30;           // 叶尖收窄比例，消除"矩形纸条"轮廓
const REED_SEG_W = 4;              // 芦苇叶宽度分段：取偶数使中脉正中恰有顶点，法线在此成锐利高光脊
const REED_SEG_L = 6;              // 芦苇叶长度分段
const CALAMUS_SEG_W = 4;           // 菖蒲叶宽度分段（同上取偶数）
const CALAMUS_SEG_L = 5;           // 菖蒲叶长度分段

// ---- 根—梢色阶 + 薄叶透光（wrap diffuse + 边缘 fresnel）：含回滚开关 ----
// 回滚：config.plants.shaderFx = false（或把 SHADER_FX_DEFAULT 改为 false），
//       材质工厂直接返回原始 MeshStandardMaterial，几何也不写 aH、不挂 onBeforeRender，
//       画面即回到旧「整丛单一 flat color」。
const SHADER_FX_DEFAULT = true; // true=根梢渐变+薄叶透光；false=旧单一 albedo
const REED_WRAP = 0.55;         // wrap diffuse 半宽：越大背光面越亮、越"透"
const REED_RIM = 0.22;          // 边缘 fresnel 提亮强度
const REED_TRANS = 0.55;        // 叶肉透光：太阳在叶背后时透向相机的强度
const REED_FILL = 0.20;         // 背光面补光：把 Lambert 归零处抬起来，避免死黑

// ---- 芦苇风场（悬臂梁弯倒 + 叶穗滞后 + 顺岸线行波）：含回滚开关 ----
// 回滚：config.plants.reedWind = false（或把 REED_WIND_DEFAULT 改为 false）→ 一行切回旧「绝对静止的雕塑」；
//       运行时也可 plants.setWindAmp(0) 或 plants.windUniforms.uWind.value.set(0,0)，顶点位移恒为 0，等价于现状。
const REED_WIND_DEFAULT = true; // true=芦苇随风弯倒回弹；false=旧绝对静止
const REED_WIND_AMP = 0.28;     // 竿梢最大水平位移（米）
const REED_WIND_SAG = 0.2143;   // 弯倒时梢部下沉 / 水平位移 之比（悬臂弧长守恒近似）
const REED_WAVE_W = 1.25;       // 行波时间频率（rad/s）
const REED_WAVE_K = 0.50;       // 行波空间频率（rad/m）→ 波长 12.6m、顺岸线推进 2.5m/s

// ---- 芦苇荡斑块化分布（母丛—子丛高斯斑块 + 水线平方分布 + 浅水浸水）：含回滚开关 ----
// 回滚：config.plants.reedPatch = false（或把 REED_PATCH_DEFAULT 改为 false）→ 一行切回旧「等距栅栏」分布
const REED_PATCH_DEFAULT = true;  // true=斑块化芦苇荡；false=旧等距排布（走 _reedsLegacy）
const REED_BUDGET_DEFAULT = 32;   // 芦苇总丛数上限（面数预算），config.plants.reedBudget 可覆盖
const REED_MOTHER_P = 0.18;       // 宽阔岸线采样点成为「母丛」的概率：母丛之间自然裸出泥滩碎石
const REED_MOTHER_CAP = 10;       // 母丛数上限：母丛越少斑块越大，与 budget 一起锁住总丛数
const REED_PATCH_SIGMA = 1.2;     // 子丛高斯斑块标准差 σ（米）：斑内密、斑缘疏
const REED_SHALLOW_P = 0.20;      // 落在浅水带（d<halfW）的子丛比例
const REED_SHALLOW_DEPTH = 1.1;   // 浅水带宽度（米）：只许退到水线内 1.1m，不进深潭
const REED_INLAND_MAX = 3.0;      // 离岸最远（米）：超出则弃，保持岸线苇带、斑间露滩
const REED_SINK_MIN = 0.10;       // 浸水丛整丛下沉下限（米）：保证竿基没入水面
const REED_SINK_SPAN = 0.14;      // 浸水丛下沉随机幅度（米）

// ---- 岸芷汀兰（溪岸兰草层）：含回滚开关 ----
// 回滚：config.plants.orchid = false（或把 ORCHID_DEFAULT 改为 false）→ 一行切回无兰草层
const ORCHID_DEFAULT = true;       // true=沿溪岸生成兰草丛；false=不生成
const ORCHID_BUDGET = 24;          // 兰草总丛数上限（面数预算）
const ORCHID_LEAF_MIN = 7;         // 每丛最少叶数
const ORCHID_LEAF_MAX = 13;        // 每丛最多叶数
const ORCHID_LEN_MIN = 0.28;       // 叶长下限（米）
const ORCHID_LEN_MAX = 0.52;       // 叶长上限（米）
const ORCHID_FLOWER_P = 0.18;      // 每丛出现白花的概率（克制，不成花海）
const ORCHID_FLOWER_N = 2;         // 白花小朵数（每丛最多）
const ORCHID_SHORE_MIN = 0.15;     // 距水线最近距离（米）：不堵溪涧
const ORCHID_SHORE_MAX = 2.8;      // 距水线最远距离（米）：远岸疏
const ORCHID_WIND_AMP = 0.06;      // 叶尖风摆幅度（米）：低频慢波，非抖动
const ORCHID_WIND_FREQ = 0.7;      // 风摆频率（rad/s）：与竹子 g15 风感一致
// ---- 宋画「岸芷汀兰」V2 细化：含回滚开关 ----
// 回滚：把 ORCHID_SONGBI_V2 改为 false → 丛数/叶数/叶长/花率/叶形/色阶/花瓣全部回落现网 ORCHID_* 与旧单球花。
const ORCHID_SONGBI_V2 = true;     // true=宋画 V2；false=现网兰草渲染

// ---- 风场守卫 / 只读遥测（本代新增，独立回滚开关）----
// 回滚：config.plants.windGuard = false（或把 WIND_GUARD_DEFAULT 改为 false）→ 守卫与遥测全关，
//       风场数学、顶点位移、画面与改动前逐字一致；画面级回滚仍用 setWindAmp(0) / uWindAmp=0。
const WIND_GUARD_DEFAULT = true;  // true=有限性守卫 + 4Hz 只读遥测；false=完全不管
const WIND_MIN_STEP = 1 / 120;    // 自驱最小积分步长（秒）：同帧多网格重复触发时先攒后积
const WIND_TEL_MS = 250;          // 遥测写入节流（毫秒）：4Hz 足够验收读取，不每步写 DOM

// ---- customProgramCacheKey 判空/绑定修复（紧急修复，独立回滚开关）----
// 事故：injectReedWind 里 `const prevKey = mat.customProgramCacheKey` 把原型方法摘成裸函数，
//       随后 `prevKey()` 在 ESM 严格模式下 this===undefined，而原型实现是
//       `return this.onBeforeCompile.toString()` → "Cannot read properties of undefined
//       (reading 'onBeforeCompile')"，渲染循环抛错、画面冻结。
//       蓬松穗/远景穗材质没走 applyBladeFx、没有自有 key，必然命中原型方法 → 必崩。
// 回滚：config.plants.cacheKeySafe = false（或把 CACHEKEY_SAFE_DEFAULT 改为 false）
//       → 逐字回到旧裸调写法（会复现上述崩溃），仅作对照，正常验收必须保持 true。
const CACHEKEY_SAFE_DEFAULT = true; // true=判空+bind+稳定字符串；false=旧裸调（会崩）
let _cacheKeySafe = CACHEKEY_SAFE_DEFAULT; // WaterPlants 构造时用 config.plants.cacheKeySafe 覆盖
let _plumeFollow = PLUME_FOLLOW_DEFAULT; // WaterPlants 构造时用 config.plants.plumeFollow 覆盖（穗材质是懒单例）

export class WaterPlants {
  constructor(scene, config, env) {
    this.scene = scene;
    this.config = config || {};
    // 苇穗 LOD 开关（回滚点）：config.plants.plumeLOD=false 切回旧实心锥台
    this.plumeLOD = this.config.plants?.plumeLOD ?? PLUME_LOD_DEFAULT;
    // 穗头随茎顶开关（回滚点）：config.plants.plumeFollow=false 切回旧「滞后0.5s、会脱节」
    this.plumeFollow = this.config.plants?.plumeFollow ?? PLUME_FOLLOW_DEFAULT;
    // 叶片横截面开关（回滚点）：config.plants.leafSection=false 切回旧纸片叶
    this.leafSection = this.config.plants?.leafSection ?? LEAF_SECTION_DEFAULT;
    // 根梢色阶/薄叶透光开关（回滚点）：config.plants.shaderFx=false 切回旧单一 albedo
    this.shaderFx = this.config.plants?.shaderFx ?? SHADER_FX_DEFAULT;
    // 芦苇风场开关（回滚点）：config.plants.reedWind=false 切回旧绝对静止
    this.reedWind = this.config.plants?.reedWind ?? REED_WIND_DEFAULT;
    // 芦苇荡斑块化分布开关（回滚点）：config.plants.reedPatch=false 切回旧「等距栅栏」
    this.reedPatch = this.config.plants?.reedPatch ?? REED_PATCH_DEFAULT;
    // 芦苇总丛数上限（面数预算）：config.plants.reedBudget 可调，非法值回落默认
    const _reedBudget = Number(this.config.plants?.reedBudget);
    this.reedBudget = Number.isFinite(_reedBudget) && _reedBudget > 0
      ? Math.floor(_reedBudget) : REED_BUDGET_DEFAULT;
    this.reedClumps = []; // 每丛芦苇一个 Group（Interactive Engine 驱动其生长/枯萎）
    // 风场共享 uniform：竿/叶/穗、远近 LOD 全部引用同一批对象，改一处全场同步
    this.windUniforms = _reedWindU;
    this._windCur = new THREE.Vector2(0, 0);
    this._windTarget = null;   // 外部 update(dt, wind) 给的目标风；null=用内置阵风噪声
    this._windDirAuto = 0.6;
    this._windExt = false;     // 主动画循环是否正在驱动
    this._windExtAt = -1e9;
    this._windLast = performance.now() * 0.001;
    this._windAcc = 0;      // 自驱攒步：不足 WIND_MIN_STEP 的部分先存着，同帧不重复推进
    this._windTelAt = -1e9; // 遥测节流时间戳（windGuard 开启时才写）
    // 风场守卫/遥测开关（本代独立回滚点）：config.plants.windGuard=false → 守卫与遥测全关，画面不变
    this.windGuard = this.config.plants?.windGuard ?? WIND_GUARD_DEFAULT;
    // customProgramCacheKey 判空/绑定修复开关（回滚点）：config.plants.cacheKeySafe=false → 旧裸调写法
    this.cacheKeySafe = this.config.plants?.cacheKeySafe ?? CACHEKEY_SAFE_DEFAULT;
    _cacheKeySafe = this.cacheKeySafe; // 材质工厂是模块级懒单例，必须在建材质之前落定
    _plumeFollow = this.plumeFollow; // 同上：穗材质工厂是懒单例，必须在建材质之前落定
    const rand = makeRandom(777);
    this.orchid = this.config.plants?.orchid ?? ORCHID_DEFAULT;
    this.orchidClumps = [];
    this.orchidSeasonT = 0.25;
    this._orchidTickAt = -1e9;
    this._calamus(rand, env.streamRocks || []);
    this._reeds(rand);
    if (this.orchid) this._orchids(rand);
  }

  // ---------- 菖蒲：靠水小石旁，翠绿叶、开白花 ----------
  _calamus(rand, rocks) {
    const leafGeos = [], headGeos = [];
    for (const rk of rocks) {
      if (rand() > 0.65) continue;              // 约六成石旁生菖蒲
      const nC = 1 + Math.floor(rand() * 2);    // 1~2 丛
      const q0 = streamQuery(rk.x, rk.z);
      const toWater = Math.atan2(q0.cx - rk.x, q0.cz - rk.z); // 朝涧心
      for (let c = 0; c < nC; c++) {
        const spread = 0.5 + rand() * 0.5;
        const px = rk.x + Math.sin(toWater) * spread + (rand() - 0.5) * 0.5;
        const pz = rk.z + Math.cos(toWater) * spread + (rand() - 0.5) * 0.5;
        if (streamQuery(px, pz).d < q0.halfW + 0.15) continue; // 不长进水里
        this._calamusClump(rand, px, pz, leafGeos, headGeos);
      }
    }
    this._add(leafGeos, calamusLeafMat(this.shaderFx), true);
    this._add(headGeos, calamusFlowerMat(), true);
  }

  /**
   * 叶片几何工厂：把一张平面改造成有真实横截面的禾本科叶。
   * ① 截面：|x| 越大越往 -z 凹 → 中脉（x=0）成脊、叶缘内卷，越靠叶尖折痕越浅；
   * ② 收窄：叶尖按 t² 收窄，消除"矩形纸条"轮廓；
   * ③ 扭转：绕叶轴（局部 Y）按 t 线性旋转 (x,z)，每片叶扭度随机，消除"同一张纸复制粘贴"；
   * ④ 复合下垂：y 下沉 + z 外翻，叶尖先垂后翻，不再是单向平面弧。
   * 全部在局部空间完成，调用方之后才 applyMatrix4 挂到竿身，避免被竿身旋转污染。
   * 末尾 computeVertexNormals()：中脉脊必须有法线，侧光下才出高光脊与暗色卷边。
   * 回滚：this.leafSection=false → 旧「宽度 1 段纸片 + 只写 Z 的单向弧」。
   */
  _leafGeo(rand, width, len, segW, segL, droop, opts = {}) {
    const g = new THREE.PlaneGeometry(width, len, segW, segL);
    g.translate(0, len / 2, 0);
    const pos = g.attributes.position;
    if (!this.leafSection) {
      // 旧行为（回滚分支）：纯纸片，只写 Z 的单向弧
      for (let u = 0; u < pos.count; u++) {
        const t = Math.max(pos.getY(u), 0) / len;
        pos.setZ(u, pos.getZ(u) + droop * t * t * len * (opts.legacyZ ?? 0.8));
      }
      return g;
    }
    const halfW = width * 0.5;
    const midrib = opts.midrib ?? LEAF_MIDRIB;
    const taper = opts.taper ?? LEAF_TAPER;
    const twist = (rand() - 0.5) * (opts.twist ?? LEAF_TWIST);
    const sink = opts.sink ?? 0.30;   // 下垂分量
    const curl = opts.curl ?? 0.55;   // 外翻分量
    for (let u = 0; u < pos.count; u++) {
      const t = Math.max(pos.getY(u), 0) / len;
      const x0 = pos.getX(u);
      let x = x0;
      let y = pos.getY(u);
      let z = pos.getZ(u);
      // ① 截面：中脉成脊、叶缘内卷
      z -= (Math.abs(x0) / halfW) * midrib * (1 - t * 0.55);
      // ② 叶尖收窄
      x *= 1 - taper * t * t;
      // ③ 扭转：绕叶轴旋转 (x, z)
      const ang = twist * t;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const nx = x * ca - z * sa;
      z = x * sa + z * ca;
      x = nx;
      // ④ 复合下垂：先垂后外翻
      y -= droop * t * t * len * sink;
      z += droop * t * t * len * curl;
      pos.setXYZ(u, x, y, z);
    }
    g.computeVertexNormals(); // 中脉脊/卷边的明暗全靠这一步
    return g;
  }

  _calamusClump(rand, x, z, leafGeos, headGeos) {
    const y0 = groundHeight(x, z);
    // 叶：狭长剑形，翠绿水灵，自基部扇形散出、叶尖外弯
    const nL = 9 + Math.floor(rand() * 6);
    for (let i = 0; i < nL; i++) {
      const len = 0.55 + rand() * 0.45;
      const bend = 0.25 + rand() * 0.35;
      // 剑形叶：中脉脊 + 叶缘内卷 + 随机扭转 + 外弯（回滚 leafSection=false → 旧纸片）
      const g = this._leafGeo(rand, 0.075, len, CALAMUS_SEG_W, CALAMUS_SEG_L, bend, {
        legacyZ: 0.6, midrib: 0.012, taper: 0.45, twist: 0.9, sink: 0.12, curl: 0.55,
      });
      const m = new THREE.Matrix4()
        .makeTranslation(x, y0, z)
        .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
        .multiply(new THREE.Matrix4().makeRotationX(0.12 + rand() * 0.3));
      g.applyMatrix4(m);
      if (this.shaderFx) writeAH(g, y0, len); // aH：叶基 0 → 叶梢 1，供根—梢色阶
      leafGeos.push(g);
    }
    // 白花：细葶 2~3 枝，顶端三粒小花成簇
    const nF = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < nF; i++) {
      const h = 0.5 + rand() * 0.25;
      const ang = rand() * Math.PI * 2, rr = 0.06 + rand() * 0.12;
      const fx = x + Math.cos(ang) * rr, fz = z + Math.sin(ang) * rr;
      const fy = groundHeight(fx, fz);
      const sg = new THREE.CylinderGeometry(0.008, 0.012, h, 5);
      sg.translate(0, h / 2, 0);
      const m = new THREE.Matrix4().makeTranslation(fx, fy, fz)
        .multiply(new THREE.Matrix4().makeRotationZ((rand() - 0.5) * 0.15));
      sg.applyMatrix4(m);
      if (this.shaderFx) writeAH(sg, fy, h); // 花葶同色阶，保证 merge 时属性集合一致
      leafGeos.push(sg); // 花葶同翠绿叶色
      for (let p = 0; p < 3; p++) {
        const hg = new THREE.SphereGeometry(0.028, 6, 5);
        const hm = new THREE.Matrix4().makeTranslation(
          fx + (rand() - 0.5) * 0.05, fy + h + (p - 1) * 0.035, fz + (rand() - 0.5) * 0.05);
        hg.applyMatrix4(hm);
        headGeos.push(hg);
      }
    }
  }

  // ---------- 芦苇：宽阔水面两侧岸边，浅赭石色叶 ----------
  _reeds(rand) {
    // 找宽阔水面（半宽 > 1.5）
    const spots = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const p = streamCurve.getPointAt(t);
      const q = streamQuery(p.x, p.z);
      if (q.halfW > 1.5) spots.push({ t, p, hw: q.halfW });
    }
    if (!spots.length) return;
    // 回滚：config.plants.reedPatch=false → 旧「等距栅栏」分布
    if (!this.reedPatch) { this._reedsLegacy(rand, spots); return; }
    this._reedsPatch(rand, spots);
  }

  /** 旧分布（回滚分支，逐字保留）：i+=3 等步长 + 均匀剔除 + 离岸窄带 → 等距"栅栏" */
  _reedsLegacy(rand, spots) {
    const up = new THREE.Vector3(0, 1, 0), tan = new THREE.Vector3(), side = new THREE.Vector3();
    for (let i = 0; i < spots.length; i += 3) {
      const s = spots[i];
      streamCurve.getTangentAt(s.t, tan);
      side.crossVectors(up, tan).normalize();
      for (const sg of [-1, 1]) {           // 两岸
        if (rand() > 0.75) continue;        // 约七成机会成丛
        const off = s.hw + 0.5 + rand() * 0.8;
        const cx = s.p.x + side.x * sg * off + (rand() - 0.5);
        const cz = s.p.z + side.z * sg * off + (rand() - 0.5);
        if (streamQuery(cx, cz).d < s.hw + 0.3) continue;
        this.spawnReedClump(cx, cz, rand);
      }
    }
  }

  /**
   * 自然芦苇荡：母丛—子丛两级结构（克隆植物靠根状茎成斑块扩张）。
   * ① 母丛沿宽阔岸线稀疏抽取（p=0.18），母丛之间自然裸出泥滩与碎石；
   * ② 每母丛在半径 1.5~4.0m 圆盘内投点，按高斯核 p=exp(-d²/2σ²)（σ=1.2）接受 → 斑内密、斑缘疏；
   * ③ 锚点离岸 off = hw + 0.12 + rand()²·1.7，平方分布把多数丛压向水线而非锁死在窄带；
   * ④ 约两成子丛落进 d<halfW 的浅水带：整丛下沉 0.10~0.24m，竿基没入水面。
   *    几何仍以 groundHeight 为竿基（writeAH 以竿基归零），水下段因此自动落到 bladeRamp
   *    最暗的浸水泥色，无需额外材质分支；
   * ⑤ 投点数随水面半宽缩放 ×(0.7+hw·0.3)，宽水处更密。
   * 面数预算：this.reedBudget 按母丛均摊截断，避免岸线一头有一头无。
   */
  _reedsPatch(rand, spots) {
    const budget = Math.max(6, this.reedBudget | 0);
    const up = new THREE.Vector3(0, 1, 0), tan = new THREE.Vector3(), side = new THREE.Vector3();
    const twoSigma2 = 2 * REED_PATCH_SIGMA * REED_PATCH_SIGMA;
    // ① 母丛点：稀疏抽取，斑块之间留出裸地
    const mothers = [];
    for (let i = 0; i < spots.length && mothers.length < REED_MOTHER_CAP; i++) {
      if (rand() < REED_MOTHER_P) mothers.push(spots[i]);
    }
    if (!mothers.length) mothers.push(spots[spots.length >> 1]); // 兜底：岸线不能一丛不剩
    const share = Math.max(3, Math.floor(budget / mothers.length)); // 每母丛配额
    const perSide = Math.max(2, Math.ceil(share / 2));
    for (const s of mothers) {
      streamCurve.getTangentAt(s.t, tan);
      side.crossVectors(up, tan).normalize();
      // ⑤ 密度随水面半宽缩放：宽水处每母丛更密
      const dens = 0.7 + Math.min(s.hw, 4) * 0.3;
      const nTry = Math.max(8, Math.round((10 + rand() * 8) * dens));
      let made = 0;
      for (const sg of [-1, 1]) {           // 两岸各自成斑
        if (made >= share) break;
        // ③ 锚点离岸距离：平方分布把锚点压向水线
        const offM = s.hw + 0.12 + Math.pow(rand(), 2.0) * 1.7;
        const ax = s.p.x + side.x * sg * offM;
        const az = s.p.z + side.z * sg * offM;
        const R = 1.5 + rand() * 2.5;       // ② 斑块半径 1.5~4.0m
        let sideMade = 0;
        for (let k = 0; k < nTry && sideMade < perSide && made < share; k++) {
          const rr = R * Math.sqrt(rand()); // 圆盘内均匀投点
          const ang = rand() * Math.PI * 2;
          if (rand() >= Math.exp(-(rr * rr) / twoSigma2)) continue; // 高斯接受 → 斑块
          const cx = ax + Math.cos(ang) * rr;
          const cz = az + Math.sin(ang) * rr;
          const q = streamQuery(cx, cz);
          let sink = 0;
          if (q.d < q.halfW) {
            // ④ 浅水带：只放约两成进来，且不许退到深潭
            if (rand() >= REED_SHALLOW_P) continue;
            if (q.d < q.halfW - REED_SHALLOW_DEPTH) continue;
            sink = REED_SINK_MIN + rand() * REED_SINK_SPAN;
          } else if (q.d > q.halfW + REED_INLAND_MAX) {
            continue; // 太靠内陆：保持岸线苇带，斑间露出泥滩碎石
          }
          const clump = this.spawnReedClump(cx, cz, rand);
          if (!clump) continue;
          // 浸水丛整丛下沉：竿基没入水面，形成前景—中景的水线遮挡层次
          if (sink > 0) clump.group.position.y -= sink;
          sideMade++; made++;
        }
      }
    }
  }

  /** 生一丛芦苇：几何体以丛心为原点成组（缩放=生长，换材质=枯黄） */
  spawnReedClump(x, z, rand = Math.random) {
    const stemGeos = [], leafGeos = [], plumeGeos = [], loPlumeGeos = [];
    this._reedClump(rand, x, z, stemGeos, leafGeos, plumeGeos, loPlumeGeos);
    // phase 提前取（rand 调用次序与原来逐字一致：紧跟 _reedClump 之后），
    // 现在它真的有人用了：作为本丛叶/穗高频抖动的错相，写进 aAnchor.y。
    const phase = rand() * Math.PI * 2;
    const y = groundHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    // 沿溪岸线坐标：行波才能顺着岸线推进，而不是横切水面（reedWind=false 时不算）
    const frame = this.reedWind ? shoreFrame(x, z) : null;
    const mk = (geos, mat) => {
      if (!geos.length) return null;
      const g = BufferGeometryUtils.mergeGeometries(geos);
      g.translate(-x, -y, -z);
      if (frame) writeReedAnchor(g, frame, phase); // aAnchor.x=沿岸线弧长(m)，aAnchor.y=丛内局部高度+phase
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };
    const clump = {
      group, x, z,
      stem: mk(stemGeos, reedStemMat(this.shaderFx, this.reedWind)),
      leaf: mk(leafGeos, reedLeafMat(this.shaderFx, this.reedWind)),
      plume: mk(plumeGeos, reedPlumeMat(this.plumeLOD, this.reedWind)),
      phase,
    };
    // 薄叶透光需要太阳方向：借 onBeforeRender 每 ~200ms 从场景取一次主平行光（shaderFx=false 时不挂）
    if (this.shaderFx) {
      for (const mesh of [clump.stem, clump.leaf]) {
        if (mesh) mesh.onBeforeRender = (_r, scene, camera) => updateBladeSun(scene, camera);
      }
    }
    // 苇穗 LOD：近景用蓬松花序，相机 >PLUME_LOD_DIST 回退旧锥台（面数预算）
    if (this.plumeLOD && clump.plume && loPlumeGeos.length) {
      const loGeo = BufferGeometryUtils.mergeGeometries(loPlumeGeos);
      loGeo.translate(-x, -y, -z);
      if (frame) writeReedAnchor(loGeo, frame, phase); // 远景锥台同样要能弯，LOD 切换才不跳形
      clump.plumeHi = clump.plume.geometry;
      clump.plumeLo = loGeo;
      const mesh = clump.plume;
      mesh.onBeforeRender = (_renderer, _scene, camera) => {
        _plumeWindU.uTime.value = performance.now() * 0.001; // 驱动穗缘风抖
        if (!camera) return;
        const want = camera.position.distanceTo(group.position) > PLUME_LOD_DIST ? clump.plumeLo : clump.plumeHi;
        if (mesh.geometry !== want) mesh.geometry = want;
      };
    }
    // 风场自驱：主动画循环没调 update() 时，由芦苇网格的 onBeforeRender 推进 uWindTime/uWind/uGust，
    // 画面照样有风；一旦外部开始调 update()，这里自动让位，不会重复推进。
    if (this.reedWind) {
      for (const mesh of [clump.stem, clump.leaf, clump.plume]) {
        if (mesh) chainBeforeRender(mesh, () => this._tickWind());
      }
    }
    this.scene.add(group);
    this.reedClumps.push(clump);
    return clump;
  }

  removeReedClump(clump) {
    const i = this.reedClumps.indexOf(clump);
    if (i < 0) return;
    this.reedClumps.splice(i, 1);
    this.scene.remove(clump.group);
    clump.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    clump.plumeHi?.dispose();
    clump.plumeLo?.dispose();
  }

  // ---------- 风场：外部驱动入口 / 回滚 / 内部积分 ----------
  /**
   * 风场推进。可由主动画循环调用；未调用时由芦苇网格的 onBeforeRender 自驱（_tickWind），
   * 画面照样有风，所以本方法只是"可选的外部驱动入口"，不是生效前提。
   * @param {number} dt 秒
   * @param {number|{x:number,z:number}|{dir:number,speed:number}} [wind] 目标风；省略=用内置阵风噪声
   */
  update(dt, wind) {
    if (!this.reedWind) return;
    this._setWindTarget(wind);
    this._windExt = true;
    this._windExtAt = performance.now() * 0.001;
    this._stepWind(Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 1 / 60);
  }

  /** 回滚/调参：setWindAmp(0) → 芦苇完全静止（等价于改动前）；传非法值复位到 REED_WIND_AMP。 */
  setWindAmp(a) {
    const v = Number(a);
    _reedWindU.uWindAmp.value = Number.isFinite(v) && v >= 0 ? v : REED_WIND_AMP;
  }

  /** 内部自驱：由芦苇网格 onBeforeRender 触发；外部 update() 在驱动时自动让位。 */
  _tickWind() {
    const now = performance.now() * 0.001;
    const dt = now - this._windLast;
    this._windLast = now;
    if (this._windExt && now - this._windExtAt < 0.5) return; // 主动画循环在驱动，别重复推进
    this._windExt = false;
    if (!(dt > 0)) return;                                    // 同帧内其它网格重复触发
    // 一帧里几十丛 × 竿/叶/穗 三个网格都会触发本函数：旧写法每次都真积分一次，
    // 白跑几十次噪声与 uniform 写入。改成「先攒步、攒够 WIND_MIN_STEP 才积分一次」：
    // dt 仍是距上次触发的真实间隔，累加总量与真实经过时间严格相等 —— 不重复推进，也不漏时间。
    this._windAcc += dt;
    if (this._windAcc < WIND_MIN_STEP) return;
    const step = this._windAcc;
    this._windAcc = 0;
    this._stepWind(Math.min(step, 0.05));
  }

  /** 积分一步：风向缓转 + 阵风包络 + 平滑趋近（lerp 0.06/帧，按帧率归一） */
  _stepWind(dt) {
    const u = _reedWindU;
    u.uWindTime.value += dt;
    const t = u.uWindTime.value;
    let tx, tz, mag;
    if (this._windTarget) {
      tx = this._windTarget.x; tz = this._windTarget.y;
      mag = Math.hypot(tx, tz);
      if (mag > 1e-5) { tx /= mag; tz /= mag; } else { tx = 1; tz = 0; mag = 0; }
      mag *= 0.72 + 0.5 * fbm1(t * 0.13 + 3.1); // 外部风也叠一点自然起伏，不会像机械恒风
    } else {
      this._windDirAuto = fbm1(t * 0.031) * Math.PI * 4;        // 风向缓慢摆动
      tx = Math.cos(this._windDirAuto); tz = Math.sin(this._windDirAuto);
      mag = 0.16 + 1.05 * Math.pow(fbm1(t * 0.105 + 7.3), 1.6); // 阵风：静→猛→静
    }
    u.uGust.value = Math.min(1, Math.max(0, (mag - 0.16) / 1.05));
    const k = 1 - Math.pow(0.94, dt * 60);
    this._windCur.x += (tx * mag - this._windCur.x) * k;
    this._windCur.y += (tz * mag - this._windCur.y) * k;
    // 守卫（windGuard=false 时整段跳过）：任何一步算出 NaN/Inf 都当场复位，绝不喂进 shader
    // —— 顶点位移一旦变 NaN，整丛芦苇会直接消失。uWindAmp=0 是合法回滚值（有限且 ≥0），不受影响。
    if (this.windGuard) {
      if (!Number.isFinite(this._windCur.x)) this._windCur.x = 0;
      if (!Number.isFinite(this._windCur.y)) this._windCur.y = 0;
      if (!Number.isFinite(u.uGust.value)) u.uGust.value = 0;
      if (!Number.isFinite(u.uWindAmp.value) || u.uWindAmp.value < 0) u.uWindAmp.value = REED_WIND_AMP;
      this._publishWind();
    }
    u.uWind.value.set(this._windCur.x, this._windCur.y);
  }

  /**
   * 只读遥测（由 windGuard 开关控制）：把风场快照写到 window.__reedWind 与 <html> dataset，
   * 供验收脚本读取「风有没有在动、幅度多少、阵风包络、是否被外部驱动、场上多少丛」。
   * 本模块只写不读任何外部状态；4Hz 节流。回滚：config.plants.windGuard=false → 一行都不写。
   */
  _publishWind() {
    const now = performance.now();
    if (now - this._windTelAt < WIND_TEL_MS) return;
    this._windTelAt = now;
    const u = _reedWindU;
    const amp = u.uWindAmp.value;
    const wx = u.uWind.value.x, wz = u.uWind.value.y;
    const snap = {
      t: Number(u.uWindTime.value.toFixed(3)),
      amp: Number(amp.toFixed(4)),
      wind: [Number(wx.toFixed(4)), Number(wz.toFixed(4))],
      gust: Number(u.uGust.value.toFixed(3)),
      ext: !!this._windExt,
      clumps: this.reedClumps.length,
      moving: Math.hypot(wx, wz) * amp > 1e-4, // setWindAmp(0) 后恒为 false = 回到绝对静止
    };
    try {
      window.__reedWind = snap;
      const d = document.documentElement;
      d.dataset.reedWindAmp = String(snap.amp);
      d.dataset.reedWindGust = String(snap.gust);
      d.dataset.reedWindMoving = snap.moving ? "1" : "0";
      d.dataset.reedWindClumps = String(snap.clumps);
      d.dataset.reedWindExt = snap.ext ? "1" : "0";
    } catch (_) { /* 无 DOM 环境：遥测跳过，风场照常 */ }
  }

  _setWindTarget(w) {
    if (w == null) return;
    if (!this._windTarget) this._windTarget = new THREE.Vector2();
    const t = this._windTarget;
    if (typeof w === 'number') {
      if (!Number.isFinite(w)) return;
      t.set(Math.cos(this._windDirAuto), Math.sin(this._windDirAuto)).multiplyScalar(Math.max(0, w));
      return;
    }
    if (Array.isArray(w) && w.length >= 2) { t.set(Number(w[0]) || 0, Number(w[1]) || 0); return; }
    if (typeof w === 'object') {
      if (Number.isFinite(w.x) && Number.isFinite(w.z)) { t.set(w.x, w.z); return; }
      if (Number.isFinite(w.speed)) {
        const d = Number.isFinite(w.dir) ? w.dir : this._windDirAuto;
        t.set(Math.cos(d), Math.sin(d)).multiplyScalar(Math.max(0, w.speed));
      }
    }
  }

  _reedClump(rand, x, z, stemGeos, leafGeos, plumeGeos, loPlumeGeos) {
    const n = 5 + Math.floor(rand() * 4);   // 一丛 5~8 竿
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, rr = rand() * 0.45;
      const x0 = x + Math.cos(a) * rr, z0 = z + Math.sin(a) * rr;
      const y0 = groundHeight(x0, z0) - 0.05;
      const h = 1.7 + rand() * 1.1;
      const m = new THREE.Matrix4().makeTranslation(x0, y0, z0)
        .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
        .multiply(new THREE.Matrix4().makeRotationZ((rand() - 0.5) * 0.16));
      const sg = new THREE.CylinderGeometry(0.012, 0.02, h, 5);
      sg.translate(0, h / 2, 0);
      // aFlex 必须在竿身局部坐标系里写（竿基=原点、竿轴=+Y、竿高=h），弯倒才连续、不撕开
      if (this.reedWind) writeReedFlex(sg, 'stem', h);
      sg.applyMatrix4(m);
      if (this.shaderFx) writeAH(sg, y0, h); // aH：泥里基部 0 → 该竿梢部 1
      stemGeos.push(sg);
      // 叶 3~4：狭长披针，浅赭石色，自竿身散出、叶尖垂弧
      const nL = 3 + Math.floor(rand() * 2);
      for (let k = 0; k < nL; k++) {
        const len = 0.6 + rand() * 0.5;
        const droop = 0.5 + rand() * 0.5;
        // 披针叶：真实横截面（中脉脊/叶缘内卷）+ 绕叶轴随机扭转 + 下垂—外翻复合曲线；
        // 变形全在局部空间，随后才 applyMatrix4(lm)，不被竿身旋转污染
        const lg = this._leafGeo(rand, 0.05, len, REED_SEG_W, REED_SEG_L, droop, {
          legacyZ: 0.8, midrib: LEAF_MIDRIB, taper: LEAF_TAPER,
          twist: LEAF_TWIST, sink: 0.30, curl: 0.55,
        });
        // 拆成「竿身局部矩阵」+「竿身矩阵」两段：先在局部系写 aFlex（r=hypot(x,z) 即到竿轴半径），
        // 再乘 m 到世界。rand() 调用次序与原来逐字一致，画面布局不变。
        const lmLocal = new THREE.Matrix4()
          .makeTranslation(0, h * (0.25 + rand() * 0.5), 0)
          .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
          .multiply(new THREE.Matrix4().makeRotationX(0.5 + rand() * 0.5));
        lg.applyMatrix4(lmLocal);
        if (this.reedWind) writeReedFlex(lg, 'leaf', h);
        lg.applyMatrix4(m);
        if (this.shaderFx) writeAH(lg, y0, h); // 叶按所在竿高归一：低位叶偏绿、高位叶偏干黄
        leafGeos.push(lg);
      }
      // 穗：顶端苇花（浅棕），约八成竿有穗
      if (rand() < 0.8) {
        if (this.plumeLOD) {
          this._reedPlume(rand, h, m, plumeGeos);     // 蓬松圆锥花序（近景）
          this._reedPlumeLegacy(h, m, loPlumeGeos);   // 旧锥台（远景 LOD 回退）
        } else {
          this._reedPlumeLegacy(h, m, plumeGeos);     // 回滚：旧实心锥台
        }
      }
    }
  }

  /** 程序化蓬松苇穗：主轴 + 黄金角螺旋细枝 + 枝端小穗；sin(πt) 包络成纺锤形，边缘镂空透光 */
  _reedPlume(rand, h, m, geos) {
    const axisH = 0.34;
    const axisY = h + 0.14;            // 主轴中心（底端略插入竿顶，避免接缝）
    const baseY = axisY - axisH / 2;
    // ⓪ 插入塞：光杆圆柱向下延伸 PLUME_INSERT 插进茎顶内部，与茎实体重叠 → 静态无断口；
    //    无细枝不会穿出茎壁。茎顶以下 aPlumeW=0，风摆时完全随茎顶走、不脱节。
    const plugH = PLUME_INSERT + 0.05;
    const plug = new THREE.CylinderGeometry(0.006, 0.010, plugH, 4);
    plug.translate(0, h - PLUME_INSERT + plugH / 2, 0);
    if (this.reedWind) writeReedFlex(plug, 'plume', h);
    writePlumeW(plug, h);
    plug.applyMatrix4(m);
    geos.push(plug);
    const ag = new THREE.CylinderGeometry(0.006, 0.01, axisH, 4); // ① 主轴
    ag.translate(0, axisY, 0);
    if (this.reedWind) writeReedFlex(ag, 'plume', h); // 竿身局部系：tc=y/h 可 >1 → 穗梢自然过冲
    writePlumeW(ag, h);
    ag.applyMatrix4(m);
    geos.push(ag);
    const nB = 36 + Math.floor(rand() * 9); // ② 36~44 根细枝
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const rot = new THREE.Matrix4();
    for (let i = 0; i < nB; i++) {
      const t = (i + 0.5) / nB;
      const len = 0.11 * Math.sin(Math.PI * t) + 0.02; // 纺锤形包络
      const az = i * GOLDEN_ANGLE + (rand() - 0.5) * 0.42; // 黄金角螺旋 + ±12° 偏摆
      const el = (18 + rand() * 12) * Math.PI / 180;       // 上翘 18°~30°
      const yB = baseY + t * axisH;
      dir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      const bg = new THREE.CylinderGeometry(0.0016, 0.0007, len, 3, 1, true);
      bg.translate(0, len / 2, 0);
      q.setFromUnitVectors(up, dir);
      rot.makeRotationFromQuaternion(q);
      bg.applyMatrix4(rot);
      bg.translate(0, yB, 0);
      if (this.reedWind) writeReedFlex(bg, 'plume', h);
      writePlumeW(bg, h);
      bg.applyMatrix4(m);
      geos.push(bg);
      const sg = new THREE.SphereGeometry(0.012, 4, 3); // ③ 枝端小穗鼓包
      sg.translate(dir.x * len, yB + dir.y * len, dir.z * len);
      if (this.reedWind) writeReedFlex(sg, 'plume', h);
      writePlumeW(sg, h);
      sg.applyMatrix4(m);
      geos.push(sg);
    }
  }

  /** 旧实心锥台苇穗：回滚分支 / LOD 远景回退用 */
  _reedPlumeLegacy(h, m, geos) {
    // 插入塞：与蓬松穗同一衔接逻辑，远景 LOD 回退时穗头也不脱节
    const plugH = PLUME_INSERT + 0.05;
    const plug = new THREE.CylinderGeometry(0.008, 0.012, plugH, 5);
    plug.translate(0, h - PLUME_INSERT + plugH / 2, 0);
    if (this.reedWind) writeReedFlex(plug, 'plume', h);
    writePlumeW(plug, h);
    plug.applyMatrix4(m);
    geos.push(plug);
    const pg = new THREE.CylinderGeometry(0.02, 0.045, 0.32, 6);
    pg.translate(0, h + 0.14, 0);
    if (this.reedWind) writeReedFlex(pg, 'plume', h); // 远近两套穗都要能弯，LOD 切换才不跳形
    writePlumeW(pg, h);
    pg.applyMatrix4(m);
    geos.push(pg);
  }

  // ---------- 岸芷汀兰：溪岸水线旁兰草丛，细长带状弧垂叶 + 白花点缀 ----------
  _orchids(rand) {
    const spots = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const p = streamCurve.getPointAt(t);
      const q = streamQuery(p.x, p.z);
      if (q.halfW > 0.6) spots.push({ t, p, hw: q.halfW });
    }
    if (!spots.length) return;
    const up = new THREE.Vector3(0, 1, 0), tan = new THREE.Vector3(), side = new THREE.Vector3();
    const _ob = ORCHID_SONGBI_V2 ? 48 : ORCHID_BUDGET;
    let made = 0;
    for (let i = 0; i < spots.length && made < _ob; i += 2) {
      const s = spots[i];
      streamCurve.getTangentAt(s.t, tan);
      side.crossVectors(up, tan).normalize();
      for (const sg of [-1, 1]) {
        if (made >= _ob) break;
        // 近水密远岸疏：平方分布把多数丛压向水线
        const off = s.hw + ORCHID_SHORE_MIN + Math.pow(rand(), 2.0) * (ORCHID_SHORE_MAX - ORCHID_SHORE_MIN);
        const cx = s.p.x + side.x * sg * off + (rand() - 0.5) * 0.6;
        const cz = s.p.z + side.z * sg * off + (rand() - 0.5) * 0.6;
        const q = streamQuery(cx, cz);
        if (q.d < q.halfW + ORCHID_SHORE_MIN) continue; // 不堵溪涧
        if (q.d > q.halfW + ORCHID_SHORE_MAX) continue; // 太远不要
        this._orchidClump(rand, cx, cz);
        made++;
      }
    }
    const _oSum = { clumps: made, leafMin: ORCHID_SONGBI_V2 ? 11 : ORCHID_LEAF_MIN, leafMax: ORCHID_SONGBI_V2 ? 19 : ORCHID_LEAF_MAX, lenMin: ORCHID_SONGBI_V2 ? 0.38 : ORCHID_LEN_MIN, lenMax: ORCHID_SONGBI_V2 ? 0.68 : ORCHID_LEN_MAX, flowerP: ORCHID_SONGBI_V2 ? 0.45 : ORCHID_FLOWER_P, flowerN: ORCHID_SONGBI_V2 ? 3 : ORCHID_FLOWER_N, shoreMin: ORCHID_SHORE_MIN, shoreMax: ORCHID_SHORE_MAX, windAmp: ORCHID_WIND_AMP, windFreq: ORCHID_WIND_FREQ, songbiV2: ORCHID_SONGBI_V2 };
    _oSum.season = { seasonT: this.orchidSeasonT, yearSec: 900 };
    try { window.__orchidSummary = _oSum; } catch (_) {}
  }

  _orchidClump(rand, x, z) {
    const leafGeos = [], flowerGeos = [], lipGeos = [];
    const y0 = groundHeight(x, z);
    const _lMin = ORCHID_SONGBI_V2 ? 11 : ORCHID_LEAF_MIN;
    const _lMax = ORCHID_SONGBI_V2 ? 19 : ORCHID_LEAF_MAX;
    const nL = _lMin + Math.floor(rand() * (_lMax - _lMin + 1));
    for (let i = 0; i < nL; i++) {
      const _layer = nL > 1 ? i / (nL - 1) : 0; // 0=内叶挺秀，1=外叶舒展垂弧
      const _lenMin = ORCHID_SONGBI_V2 ? 0.38 : ORCHID_LEN_MIN;
      const _lenMax = ORCHID_SONGBI_V2 ? 0.68 : ORCHID_LEN_MAX;
      const len = (_lenMin + rand() * (_lenMax - _lenMin)) * (ORCHID_SONGBI_V2 ? 0.82 + _layer * 0.32 : 1);
      const _droop = ORCHID_SONGBI_V2 ? 0.35 + _layer * 0.85 : 0.7 + rand() * 0.3;
      // 细长带状弧垂叶：基部挺起、叶尖自然下垂成弧（非直立尖刺）
      const g = new THREE.PlaneGeometry(ORCHID_SONGBI_V2 ? 0.034 : 0.025, len, 3, 8);
      g.translate(0, len / 2, 0);
      const pos = g.attributes.position;
      for (let u = 0; u < pos.count; u++) {
        const t = Math.max(pos.getY(u), 0) / len;
        const px = pos.getX(u);
        // 叶尖收窄
        let nx = px * (1 - 0.6 * t * t);
        // 弧垂：基部挺起(t小→y高)，叶尖下垂成弧（抛物线+外翻）；V2 外叶垂弧更深、内叶更挺
        const droopAmt = _droop;
        let ny = pos.getY(u) - droopAmt * t * t * len * 0.55;
        let nz = pos.getZ(u) + droopAmt * t * t * len * 0.40;
        // 中脉微脊
        nz -= (Math.abs(px) / 0.0125) * 0.006 * (1 - t * 0.5);
        pos.setXYZ(u, nx, ny, nz);
      }
      g.computeVertexNormals();
      const ang = rand() * Math.PI * 2;
      const tilt = ORCHID_SONGBI_V2 ? 0.08 + _layer * 0.42 + rand() * 0.12 : 0.15 + rand() * 0.35; // V2 外叶外展、内叶直立
      const m = new THREE.Matrix4()
        .makeTranslation(x, y0, z)
        .multiply(new THREE.Matrix4().makeRotationY(ang))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      writeReedFlex(g, 'leaf', len);
      g.applyMatrix4(m);
      if (this.shaderFx) writeAH(g, y0, len);
      leafGeos.push(g);
    }
    // 白花点缀：V2 花率与花数上调，花葶亭亭微拱出叶丛
    if (rand() < (ORCHID_SONGBI_V2 ? 0.45 : ORCHID_FLOWER_P)) {
      const nF = 1 + Math.floor(rand() * (ORCHID_SONGBI_V2 ? 3 : ORCHID_FLOWER_N));
      for (let i = 0; i < nF; i++) {
        const fh = ORCHID_SONGBI_V2 ? 0.34 + rand() * 0.16 : 0.18 + rand() * 0.12;
        const fa = rand() * Math.PI * 2, fr = 0.03 + rand() * 0.06;
        const fx = x + Math.cos(fa) * fr, fz = z + Math.sin(fa) * fr;
        const fy = groundHeight(fx, fz);
        // 细茎：V2 微拱（绕 Z 小倾斜，梢部探出叶丛）
        const sg = new THREE.CylinderGeometry(0.003, 0.005, fh, 4);
        sg.translate(0, fh / 2, 0);
        const sm = new THREE.Matrix4().makeTranslation(fx, fy, fz)
          .multiply(new THREE.Matrix4().makeRotationZ(ORCHID_SONGBI_V2 ? (rand() - 0.5) * 0.28 : 0));
        writeReedFlex(sg, 'leaf', fh);
        sg.applyMatrix4(sm);
        if (this.shaderFx) writeAH(sg, fy, fh);
        leafGeos.push(sg); // 茎同叶色
        const topY = fy + fh * (ORCHID_SONGBI_V2 ? 0.97 : 1);
        if (!ORCHID_SONGBI_V2) {
          const fg = new THREE.SphereGeometry(0.015, 5, 4);
          fg.translate(fx + (rand() - 0.5) * 0.02, topY, fz + (rand() - 0.5) * 0.02);
          flowerGeos.push(fg);
        } else {
          // 舒展兰瓣：5 瓣扁球绕心排布，象牙白/淡玉青由材质色承担
          for (let p = 0; p < 5; p++) {
            const pa = (p / 5) * Math.PI * 2 + rand() * 0.3;
            const pg = new THREE.SphereGeometry(0.016, 6, 4);
            pg.applyMatrix4(new THREE.Matrix4().makeScale(1.5, 0.45, 0.85));
            pg.translate(fx + Math.cos(pa) * 0.022, topY + 0.004, fz + Math.sin(pa) * 0.022);
            flowerGeos.push(pg);
          }
          // 唇瓣与蕊心：淡绛紫小瓣 + 鹅黄蕊点，独立材质网格
          const lg = new THREE.SphereGeometry(0.011, 6, 4);
          lg.applyMatrix4(new THREE.Matrix4().makeScale(1.3, 0.5, 1.0));
          lg.translate(fx, topY + 0.012, fz);
          lipGeos.push(lg);
          const cg = new THREE.SphereGeometry(0.005, 5, 4);
          cg.translate(fx, topY + 0.018, fz);
          lipGeos.push(cg);
        }
      }
    }
    // 合并几何，单次 draw call
    if (leafGeos.length) {
      const phase = rand() * Math.PI * 2;
      const merged = BufferGeometryUtils.mergeGeometries(leafGeos);
      merged.translate(-x, -y0, -z);
      const frame = shoreFrame(x, z);
      writeReedAnchor(merged, frame, phase);
      const mesh = new THREE.Mesh(merged, orchidLeafMat(this.shaderFx));
      mesh.position.set(x, y0, z);
      mesh.castShadow = true;
      chainBeforeRender(mesh, () => this._tickOrchidSeason());
      this.scene.add(mesh);
      let fMesh = null;
      if (flowerGeos.length) {
        const fm = BufferGeometryUtils.mergeGeometries(flowerGeos);
        fm.translate(-x, -y0, -z);
        writeReedAnchor(fm, frame, phase);
        fMesh = new THREE.Mesh(fm, orchidFlowerMat());
        fMesh.position.set(x, y0, z);
        this.scene.add(fMesh);
      }
      let lipMesh = null;
      if (lipGeos.length) {
        const lm = BufferGeometryUtils.mergeGeometries(lipGeos);
        lm.translate(-x, -y0, -z);
        writeReedAnchor(lm, frame, phase);
        lipMesh = new THREE.Mesh(lm, orchidLipMat());
        lipMesh.position.set(x, y0, z);
        this.scene.add(lipMesh);
      }
      this.orchidClumps.push({ leafMesh: mesh, flowerMesh: fMesh, lipMesh, x, z, y0, phase });
    }
  }

  _add(geos, mat, shadow) {
    if (!geos.length) return;
    const mesh = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), mat);
    mesh.castShadow = shadow;
    this.scene.add(mesh);
  }
}

// ---------- 根—梢色阶 / 薄叶透光：共享 uniform、aH 写入与 shader 注入 ----------
const _bladeU = {
  uSunDirView: { value: new THREE.Vector3(0.35, 0.72, 0.6).normalize() },
  uSunTint: { value: new THREE.Vector3(1, 0.94, 0.82) },
  uSunAmt: { value: 0.55 },
};
const _bladeSun = { t: -1e9 };
const _bsA = new THREE.Vector3(), _bsB = new THREE.Vector3();

/** 取场景里最亮的主平行光（太阳）→ 视空间方向 + 归一化颜色，喂给叶片透光 shader。 */
function updateBladeSun(scene, camera) {
  if (!scene || !camera) return;
  const now = performance.now();
  if (now - _bladeSun.t < 200) return; // 太阳走得很慢，200ms 采样足够
  _bladeSun.t = now;
  let sun = null, bestW = -1;
  scene.traverse((o) => {
    if (!o.isDirectionalLight) return;
    const w = o.intensity * (o.color.r + o.color.g + o.color.b);
    if (w > bestW) { bestW = w; sun = o; }
  });
  if (!sun) return;
  _bsA.setFromMatrixPosition(sun.matrixWorld);
  if (sun.target) _bsB.setFromMatrixPosition(sun.target.matrixWorld);
  else _bsB.set(0, 0, 0);
  _bsA.sub(_bsB);
  if (_bsA.lengthSq() < 1e-9) _bsA.set(0, 1, 0);
  _bsA.normalize();
  _bladeU.uSunDirView.value.copy(_bsA).transformDirection(camera.matrixWorldInverse);
  const c = sun.color, i = sun.intensity;
  const m = Math.max(c.r, c.g, c.b) * i;
  if (m > 1e-5) {
    _bladeU.uSunTint.value.set((c.r * i) / m, (c.g * i) / m, (c.b * i) / m);
    _bladeU.uSunAmt.value = Math.min(m, 1); // 入夜/厚云时自动衰减，不会夜里发光
  } else {
    _bladeU.uSunTint.value.set(1, 0.94, 0.82);
    _bladeU.uSunAmt.value = 0;
  }
}

/**
 * 写入 attribute aH：0=泥里基部，1=该竿梢部/穗下。根—梢色阶全靠它。
 * 必须在 geometry 已 applyMatrix4 到世界位姿之后调用：用世界 y 相对该竿基点 y0 归一化。
 * 在 mergeGeometries 之前写完，保证同一 merge 组内属性集合一致。
 */
function writeAH(g, y0, span) {
  const pos = g.attributes.position;
  if (!pos) return g;
  const n = pos.count;
  let a = g.attributes.aH;
  if (!a || a.count !== n) {
    a = new THREE.BufferAttribute(new Float32Array(n), 1);
    g.setAttribute('aH', a);
  }
  const s = span > 1e-5 ? span : 1e-5;
  for (let i = 0; i < n; i++) a.setX(i, Math.min(1, Math.max(0, (pos.getY(i) - y0) / s)));
  a.needsUpdate = true;
  return g;
}

/**
 * 给叶/茎材质注入三件事（全在片元里做，不加贴图、不改 transparent，保持 opaque 无排序成本）：
 * ① aH 三段 ramp 覆写 albedo：基部暗绿褐 → 中段赭 → 梢部干黄，消除"整丛一个色值"；
 * ② wrap diffuse + 背光补光：Lambert 归零的背光面仍保留叶肉色，不再死黑；
 * ③ 边缘 fresnel + 叶肉透光：太阳在叶背后时叶缘发亮、光透向相机。
 */
function applyBladeFx(mat, o) {
  const u = {
    uSunDirView: _bladeU.uSunDirView,
    uSunTint: _bladeU.uSunTint,
    uSunAmt: _bladeU.uSunAmt,
    uWrap: { value: o.wrap ?? REED_WRAP },
    uRim: { value: o.rim ?? REED_RIM },
    uTrans: { value: o.trans ?? REED_TRANS },
    uFill: { value: o.fill ?? REED_FILL },
    uCBase: { value: new THREE.Color(o.base) },
    uCMid: { value: new THREE.Color(o.mid) },
    uCTip: { value: new THREE.Color(o.tip) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aH;\nvarying float vBladeH;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvBladeH = aH;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uSunDirView;
uniform vec3 uSunTint;
uniform float uSunAmt;
uniform float uWrap;
uniform float uRim;
uniform float uTrans;
uniform float uFill;
uniform vec3 uCBase;
uniform vec3 uCMid;
uniform vec3 uCTip;
varying float vBladeH;
vec3 bladeRamp( float h ) {
	vec3 c = mix( uCBase, uCMid, smoothstep( 0.03, 0.56, h ) );
	return mix( c, uCTip, smoothstep( 0.50, 0.97, h ) );
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
	diffuseColor.rgb = bladeRamp( clamp( vBladeH, 0.0, 1.0 ) );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	{
		vec3 N = normalize( normal );
		vec3 L = normalize( uSunDirView );
		vec3 V = normalize( vViewPosition );
		float ndl = dot( N, L );
		float w = max( uWrap, 0.001 );
		float wrapL = max( 0.0, ( ndl + w ) / ( 1.0 + w ) );
		float wrapR = max( 0.0, ( -ndl + w ) / ( 1.0 + w ) );
		float lit = max( wrapL, wrapR );
		float trans = pow( clamp( dot( V, -L ), 0.0, 1.0 ), 2.0 );
		float rim = pow( 1.0 - clamp( dot( N, V ), 0.0, 1.0 ), 3.0 ) * uRim;
		vec3 sun = uSunTint * uSunAmt;
		float amt = lit * trans * uTrans + rim * ( 0.25 + 0.75 * trans ) + max( 0.0, -ndl ) * uFill;
		totalEmissiveRadiance += bladeRamp( clamp( vBladeH, 0.0, 1.0 ) ) * sun * amt;
	}`);
  };
  mat.customProgramCacheKey = () => o.key; // 防止与其它 standard 材质复用错乱
  return mat;
}

// ---------- 芦苇风场：共享 uniform / 值噪声 / 沿溪岸线坐标 / 顶点属性 / shader 注入 ----------
// 所有芦苇材质（竿/叶/穗、远近 LOD）引用同一批 uniform 对象，改一处全场同步。
// 注意 GLSL 名用 uWindTime 而非 uTime：蓬松穗材质已自行声明过 uniform float uTime，重名会编译失败。
const _reedWindU = {
  uWindTime: { value: 0 },
  uWind: { value: new THREE.Vector2(0, 0) },
  uGust: { value: 0 },
  uWindAmp: { value: REED_WIND_AMP },
};

function _hash1(n) {
  const s = Math.sin(n * 127.1) * 43758.5453123;
  return s - Math.floor(s);
}
/** 一维值噪声（smoothstep 插值）：驱动风向缓转与阵风包络 */
function noise1(x) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  return _hash1(i) * (1 - u) + _hash1(i + 1) * u;
}
/** 三分频 fbm，输出约 0..1 */
function fbm1(x) {
  return noise1(x) * 0.6 + noise1(x * 2.13 + 11.7) * 0.3 + noise1(x * 4.71 + 31.3) * 0.1;
}

// 沿溪采样表：把世界坐标映射成"沿岸线弧长坐标"，行波才能顺着岸线推进而不是横切水面
const _shore = { n: 0, px: null, pz: null, tx: null, tz: null };
function _shoreInit() {
  if (_shore.n) return _shore;
  const n = 96;
  _shore.n = n;
  _shore.px = new Float32Array(n); _shore.pz = new Float32Array(n);
  _shore.tx = new Float32Array(n); _shore.tz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const p = streamCurve.getPointAt(u);
    const t = streamCurve.getTangentAt(u);
    _shore.px[i] = p.x; _shore.pz[i] = p.z;
    _shore.tx[i] = t.x; _shore.tz[i] = t.z;
  }
  return _shore;
}
/** 最近溪流采样点的切向 + 沿溪有符号弧长坐标（米） */
function shoreFrame(x, z) {
  const L = _shoreInit();
  let best = 0, bd = Infinity;
  for (let i = 0; i < L.n; i++) {
    const dx = x - L.px[i], dz = z - L.pz[i];
    const d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = i; }
  }
  const tx = L.tx[best], tz = L.tz[best];
  const tl = Math.hypot(tx, tz) || 1;
  return { s: (x * tx + z * tz) / tl, tx: tx / tl, tz: tz / tl };
}

/**
 * 写 attribute aFlex：悬臂梁弯倒权重。0=根完全不动，1=竿梢，>1=叶梢/穗梢过冲。
 * 必须在 geometry 仍处于「竿身局部坐标系」时调用（竿基=原点、竿轴=局部 +Y、竿高=h）：
 *   tc = y/h 为沿竿归一高度，r = hypot(x,z) 为到竿轴半径。
 * 叶基/穗基因此与所在高度竿身的 aFlex 严格相等 → 弯倒时叶、穗不会从竿上撕开。
 */
function writeReedFlex(g, kind, h) {
  const pos = g.attributes.position;
  if (!pos) return g;
  const n = pos.count;
  let a = g.attributes.aFlex;
  if (!a || a.count !== n) {
    a = new THREE.BufferAttribute(new Float32Array(n), 1);
    g.setAttribute('aFlex', a);
  }
  const s = h > 1e-5 ? h : 1e-5;
  for (let i = 0; i < n; i++) {
    const tc = pos.getY(i) / s;
    const base = Math.pow(Math.min(Math.max(tc, 0), 1.6), 1.8); // 悬臂梁：根 0 → 竿梢 1
    let f = base;
    if (kind === 'leaf') f = base + 0.35 * Math.min(1, Math.hypot(pos.getX(i), pos.getZ(i)) / 0.45);
    a.setX(i, f);
  }
  a.needsUpdate = true;
  return g;
}

/**
 * 写 attribute aPlumeW：穗头风抖/微颤的「离茎顶高度」门控权重。
 * 0=茎顶及以下（插入段，完全随茎顶弯摆，绝不脱节）；1=穗尖（自由摆动+细碎抖动）。
 * 必须在 geometry 仍处于竿身局部坐标系（竿基=原点、竿顶 y=h）时调用，与 writeReedFlex 同址。
 */
function writePlumeW(g, h, span = PLUME_TIP_SPAN) {
  const pos = g.attributes.position;
  if (!pos) return g;
  const n = pos.count;
  let a = g.attributes.aPlumeW;
  if (!a || a.count !== n) {
    a = new THREE.BufferAttribute(new Float32Array(n), 1);
    g.setAttribute('aPlumeW', a);
  }
  const s = span > 1e-5 ? span : 1e-5;
  for (let i = 0; i < n; i++) {
    a.setX(i, Math.min(1, Math.max(0, (pos.getY(i) - h) / s)));
  }
  a.needsUpdate = true;
  return g;
}

/**
 * 写 attribute aAnchor（vec2）：x=沿溪岸线弧长坐标（米，含丛内沿切向偏移），y=丛内局部高度+本丛 phase。
 * x 供行波相位（波顺岸线推进、两岸依次弯倒），y 供叶/穗高频抖动的错相。
 * 必须在 mergeGeometries + translate(-x,-y,-z) 之后调用。
 */
function writeReedAnchor(g, frame, phase = 0) {
  const pos = g.attributes.position;
  if (!pos) return g;
  const n = pos.count;
  let a = g.attributes.aAnchor;
  if (!a || a.count !== n) {
    a = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    g.setAttribute('aAnchor', a);
  }
  for (let i = 0; i < n; i++) {
    a.setXY(i, frame.s + pos.getX(i) * frame.tx + pos.getZ(i) * frame.tz, pos.getY(i) + phase);
  }
  a.needsUpdate = true;
  return g;
}

/**
 * 给芦苇材质注入风场顶点位移：零几何改动、不加贴图、保持 opaque、无排序成本。
 * ① 行波：相位 = uWindTime*W - aAnchor.x*K → 一道波顺岸线推进，两岸芦苇依次弯倒；
 * ② 悬臂梁弯倒：位移 ∝ aFlex，根不动、梢最大；同时梢部按弧长守恒近似下沉；
 * ③ 叶/穗滞后：uLag 让叶、穗比竿晚半拍，uFlutter 叠高频抖动 → 次级运动。
 * 回滚：uWindAmp=0 或 uWind=(0,0) → 位移恒为 0，等价于改动前的绝对静止。
 */
function injectReedWind(mat, o) {
  const u = {
    uWindTime: _reedWindU.uWindTime,
    uWind: _reedWindU.uWind,
    uGust: _reedWindU.uGust,
    uWindAmp: _reedWindU.uWindAmp,
    uLag: { value: o.lag ?? 0 },
    uFlutter: { value: o.flutter ?? 0 },
  };
  // 可选：用顶点属性门控 flutter（穗基部 aPlumeW=0 → 不抖，杜绝穗头从茎顶撕开）。
  // 该属性由穗材质自身 onBeforeCompile 声明，这里只引用、不重复声明。
  const flutterAttr = o.flutterAttr || null;
  // 链式：不覆盖既有根梢色阶/薄叶透光注入。先 typeof 判空，绝不把 undefined 当函数调。
  const prev = typeof mat.onBeforeCompile === 'function' ? mat.onBeforeCompile : null;
  // 关键修复：Material.prototype.customProgramCacheKey 的实现是 `return this.onBeforeCompile.toString()`。
  // 旧写法 `const prevKey = mat.customProgramCacheKey` 把它摘成裸函数，调用时 this===undefined（ESM 严格模式）
  // → 读 undefined.onBeforeCompile 抛错、渲染循环冻结。这里只认「材质自有」的 key（applyBladeFx 挂的箭头函数），
  // 并 bind(mat) 后调用；原型方法一律不碰。prevKeyRaw 仅为回滚分支逐字保留。
  const prevKeyRaw = mat.customProgramCacheKey;
  const ownKey = (Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey')
    && typeof prevKeyRaw === 'function') ? prevKeyRaw.bind(mat) : null;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uWindTime;
uniform vec2 uWind;
uniform float uGust;
uniform float uWindAmp;
uniform float uLag;
uniform float uFlutter;
attribute float aFlex;
attribute vec2 aAnchor;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	{
		float wt = uWindTime - uLag;
		float ph = wt * ${REED_WAVE_W.toFixed(3)} - aAnchor.x * ${REED_WAVE_K.toFixed(3)};
		float sway = 0.18 + 0.82 * ( 0.5 + 0.5 * sin( ph ) );
		vec2 windV = uWind * ( 0.80 + 0.30 * uGust );
		transformed.xz += windV * ( aFlex * uWindAmp * sway );
		transformed.y -= length( windV ) * aFlex * uWindAmp * ${REED_WIND_SAG.toFixed(4)} * sway;
		transformed.x += sin( wt * 6.0 + aAnchor.y * 3.1 ) * uFlutter * ${flutterAttr || '1.0'} * aFlex * uWindAmp * length( uWind );
		transformed.z += cos( wt * 5.3 + aAnchor.y * 2.7 ) * uFlutter * ${flutterAttr || '1.0'} * aFlex * uWindAmp * length( uWind );
	}`);
  };
  // 稳定 cacheKey：自有 key（如 'reedStem'）优先，无自有 key 时用 'std'；绝不回调未绑定的原型方法。
  mat.customProgramCacheKey = () => {
    if (!_cacheKeySafe) return `${prevKeyRaw ? prevKeyRaw() : 'std'}|reedwind|${o.key}`; // 回滚：旧裸调（会崩）
    let base = 'std';
    if (ownKey) {
      try {
        const k = ownKey();
        if (typeof k === 'string' && k) base = k;
      } catch (_) { base = 'std'; }
    }
    return `${base}|reedwind|${o.key}`;
  };
  return mat;
}

/** 串联 onBeforeRender：不覆盖既有的太阳采样 / 苇穗 LOD 回调 */
function chainBeforeRender(mesh, fn) {
  const prev = mesh.onBeforeRender;
  if (!prev) { mesh.onBeforeRender = fn; return mesh; }
  mesh.onBeforeRender = function (...a) { prev.apply(this, a); fn.apply(this, a); };
  return mesh;
}

// ---------- 材质 ----------
// ---------- 岸芷汀兰季节化：共享 uniform + 驱动 ----------
const _orchidSeasonU = { uSeasonDry: { value: 0 } };

/** 季节时钟懒读 + vigor 平滑曲线 + 全丛形态/颜色/花显隐更新（~150ms 节流） */
WaterPlants.prototype._tickOrchidSeason = function () {
  const nowMs = performance.now();
  if (nowMs - this._orchidTickAt < 150) return;
  this._orchidTickAt = nowMs;
  let worldT;
  try { worldT = window.__dbg?.engine?.t; } catch (_) {}
  if (!Number.isFinite(worldT)) worldT = performance.now() * 0.001;
  const seasonT = ((worldT / 900) % 1 + 1) % 1;
  this.orchidSeasonT = seasonT;
  // vigor：春(0→0.25)升、夏(0.25→0.5)盛、秋(0.5→0.75)衰、冬(0.75→1)枯，平滑余弦无阶梯跳变
  const pi = Math.PI;
  let vigor;
  if (seasonT < 0.25) vigor = 0.5 - 0.5 * Math.cos(pi * seasonT / 0.25);
  else if (seasonT < 0.5) vigor = 1.0;
  else if (seasonT < 0.75) vigor = 0.5 + 0.5 * Math.cos(pi * (seasonT - 0.5) / 0.25);
  else vigor = 0.5 * (1 + Math.cos(pi * (seasonT - 0.75) / 0.25));
  const scaleY = 0.35 + vigor * 1.0;
  const scaleXZ = 0.6 + vigor * 0.65;
  const dry = 1 - vigor;
  const flowerVis = vigor > 0.45;
  const fScale = flowerVis ? Math.min(1.6, 0.8 + (vigor - 0.45) / 0.55 * 0.8) : 0.001;
  _orchidSeasonU.uSeasonDry.value = dry;
  const mat = orchidLeafMat(this.shaderFx);
  if (!this.shaderFx) {
    const c = new THREE.Color(0x3a8f5c).lerp(new THREE.Color(0x7a6b3a), dry * 0.72);
    mat.color.copy(c);
  }
  for (const cl of this.orchidClumps) {
    if (!cl.leafMesh) continue;
    cl.leafMesh.scale.set(scaleXZ, scaleY, scaleXZ);
    if (cl.flowerMesh) {
      cl.flowerMesh.visible = flowerVis;
      if (flowerVis) cl.flowerMesh.scale.set(fScale, fScale, fScale);
    }
    if (cl.lipMesh) {
      cl.lipMesh.visible = flowerVis;
      if (flowerVis) cl.lipMesh.scale.set(fScale, fScale, fScale);
    }
  }
  let ts = 1;
  try { ts = window.__dbg?.engine?.timeScale ?? 1; } catch (_) {}
  try {
    window.__orchidSeason = { seasonT, vigor, scaleY, scaleXZ, dry, flowerVisible: flowerVis, worldT, timeScale: ts };
  } catch (_) {}
};

// ---------- 岸芷汀兰材质工厂 ----------
let _orchidLeaf = null;
function orchidLeafMat(fx = SHADER_FX_DEFAULT) {
  if (!_orchidLeaf) {
    _orchidLeaf = new THREE.MeshStandardMaterial({
      color: 0x3a8f5c, roughness: 0.7, side: THREE.DoubleSide, // 兰草翠绿偏深
    });
    if (fx) applyBladeFx(_orchidLeaf, ORCHID_SONGBI_V2 ? { base: 0x173f31, mid: 0x2e7a5e, tip: 0x7fc98a, key: 'orchidLeaf' } : { base: 0x1e5c38, mid: 0x3a8f5c, tip: 0x6dbb7a, key: 'orchidLeaf' });
    const _prevOBC = typeof _orchidLeaf.onBeforeCompile === 'function' ? _orchidLeaf.onBeforeCompile : null;
    const _ownKeyRaw = _orchidLeaf.customProgramCacheKey;
    const _ownKeyFn = (typeof _ownKeyRaw === 'function') ? _ownKeyRaw.bind(_orchidLeaf) : null;
    _orchidLeaf.onBeforeCompile = (shader, renderer) => {
      if (_prevOBC) _prevOBC(shader, renderer);
      shader.uniforms.uSeasonDry = _orchidSeasonU.uSeasonDry;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uSeasonDry;')
        .replace('return mix( c, uCTip, smoothstep( 0.50, 0.97, h ) );', 'return mix( mix( c, uCTip, smoothstep( 0.50, 0.97, h ) ), vec3( 0.48, 0.36, 0.18 ), uSeasonDry * 0.72 );');
    };
    _orchidLeaf.customProgramCacheKey = () => {
      let b = 'std';
      if (_ownKeyFn) { try { const k = _ownKeyFn(); if (typeof k === 'string' && k) b = k; } catch (_) {} }
      return b + '|seasonDry';
    };
    // 低频慢波风摆：与芦苇共用风场 uniform，但幅度/频率克制（叶尖摆幅 ~0.06m）
    injectReedWind(_orchidLeaf, { key: 'orchidWind', lag: 0.15, flutter: 0 });
  }
  return _orchidLeaf;
}

let _orchidFlower = null;
function orchidFlowerMat() {
  if (!_orchidFlower) {
    _orchidFlower = new THREE.MeshStandardMaterial({ color: ORCHID_SONGBI_V2 ? 0xf2f0e2 : 0xf5f5ec, roughness: 0.6, side: THREE.DoubleSide }); // 素心象牙白/淡玉青
  }
  return _orchidFlower;
}

let _orchidLip = null;
function orchidLipMat() {
  if (!_orchidLip) {
    _orchidLip = new THREE.MeshStandardMaterial({ color: 0xd9a0b8, roughness: 0.55 }); // 淡绛紫唇瓣（蕊心同网格以鹅黄近似的柔和点缀）
  }
  return _orchidLip;
}

let _calamusLeaf = null;
function calamusLeafMat(fx = SHADER_FX_DEFAULT) {
  if (!_calamusLeaf) {
    _calamusLeaf = new THREE.MeshStandardMaterial({
      color: 0x2f9e63, roughness: 0.65, side: THREE.DoubleSide, // 翠绿
    });
    // 回滚：fx=false → 原始 flat 材质，不注入 shader、不读 aH
    if (fx) applyBladeFx(_calamusLeaf, { base: 0x256b46, mid: 0x2f9e63, tip: 0x8ad08f, key: 'calamusLeaf' });
  }
  return _calamusLeaf;
}

let _calamusFlower = null;
function calamusFlowerMat() {
  if (!_calamusFlower) {
    _calamusFlower = new THREE.MeshStandardMaterial({ color: 0xf7f7ee, roughness: 0.6 }); // 白花
  }
  return _calamusFlower;
}

let _reedStem = null;
function reedStemMat(fx = SHADER_FX_DEFAULT, wind = REED_WIND_DEFAULT) {
  if (!_reedStem) {
    _reedStem = new THREE.MeshStandardMaterial({ color: 0xb08a55, roughness: 0.8 });
    // 回滚：fx=false → 旧单一 albedo
    if (fx) applyBladeFx(_reedStem, { base: 0x6a7340, mid: 0xb08a55, tip: 0xdcc08d, key: 'reedStem' });
    // 回滚：wind=false → 旧绝对静止（不注入风场、不读 aFlex/aAnchor）
    if (wind) injectReedWind(_reedStem, { key: 'stem', lag: 0, flutter: 0 });
  }
  return _reedStem;
}

let _reedLeaf = null;
function reedLeafMat(fx = SHADER_FX_DEFAULT, wind = REED_WIND_DEFAULT) {
  if (!_reedLeaf) {
    _reedLeaf = new THREE.MeshStandardMaterial({
      color: 0xcfa06b, roughness: 0.85, side: THREE.DoubleSide, // 浅赭石
    });
    // 回滚：fx=false → 旧单一 albedo（整丛一个色值、背光面死黑）
    if (fx) applyBladeFx(_reedLeaf, { base: 0x6f7a3f, mid: 0xcfa06b, tip: 0xe9cd9f, key: 'reedLeaf' });
    // 叶比竿晚半拍（uLag）+ 高频抖动（uFlutter）= 次级运动
    if (wind) injectReedWind(_reedLeaf, { key: 'leaf', lag: 0.28, flutter: 0.07 });
  }
  return _reedLeaf;
}

let _reedPlumeMatFluffy = null; // 蓬松花序材质（近景：逆光微透 + 风抖）
let _reedPlumeMatLegacy = null; // 旧实心锥台材质（回滚分支）
function reedPlumeMat(fluffy = true, wind = REED_WIND_DEFAULT) {
  if (!fluffy) {
    if (!_reedPlumeMatLegacy) {
      _reedPlumeMatLegacy = new THREE.MeshStandardMaterial({ color: 0x8a6b42, roughness: 1 }); // 苇穗
      // 回滚：wind=false → 旧绝对静止
      if (wind) injectReedWind(_reedPlumeMatLegacy, { key: 'plumeLo', lag: 0.50, flutter: 0.05 });
    }
    return _reedPlumeMatLegacy;
  }
  if (!_reedPlumeMatFluffy) {
    const follow = _plumeFollow; // 捕获穗头随茎顶开关（懒单例，构造期已落定）
    _reedPlumeMatFluffy = new THREE.MeshStandardMaterial({
      color: 0x8a6b42, roughness: 1,
      transparent: true, opacity: 0.94, depthWrite: true, alphaTest: 0.05, // 逆光透光
    });
    // 风过时穗缘细碎抖动：顶点级高频微扰。
    // follow=true：门控权重改用顶点属性 aPlumeW（茎顶及以下=0 完全不抖 → 穗头基部绝不脱节）；
    // follow=false：回退旧「按绝对高度 smoothstep(1.1,2.4)」写法。
    _reedPlumeMatFluffy.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = _plumeWindU.uTime;
      shader.uniforms.uAmp = _plumeWindU.uAmp;
      const gateDecl = follow ? '\nattribute float aPlumeW;' : '';
      const gateExpr = follow ? 'aPlumeW' : 'smoothstep( 1.1, 2.4, transformed.y )';
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uAmp;" + gateDecl)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          float plumeW = ${gateExpr};
          float plumePhase = transformed.x * 13.7 + transformed.z * 17.3;
          transformed.x += sin(uTime * 11.0 + plumePhase) * uAmp * plumeW;
          transformed.z += cos(uTime * 8.3 + plumePhase * 1.31) * uAmp * plumeW;
        `);
    };
    // 回滚：wind=false → 只保留上面这条穗缘微抖，竿身不再弯（等价于改动前）
    // follow=true：lag=0（与茎同相）+ flutter 按 aPlumeW 门控 → 穗头刚性跟随茎顶、不断开；
    // follow=false：回退旧 lag=0.50、flutter 不门控（会复现穗头脱节）。
    if (wind) injectReedWind(_reedPlumeMatFluffy, {
      key: 'plumeHi',
      lag: follow ? 0 : 0.50,
      flutter: 0.11,
      flutterAttr: follow ? 'aPlumeW' : null,
    });
  }
  return _reedPlumeMatFluffy;
}
