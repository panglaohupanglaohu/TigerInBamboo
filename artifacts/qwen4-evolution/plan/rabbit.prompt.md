资产 id: rabbit
资产: 母亲·雪兔 —— 模型/材质/配色/骨骼/动作/习性
需覆盖维度: model, material, color, skeleton, motion, habit

输出 JSON 结构：
{"asset":"<id>","name":"<中文名>","summary":"<一句话总评原设计>",
 "issues":[{"id":"<asset>-1","dimension":"model|material|color|skeleton|motion|habit","title":"<缺陷标题>",
   "evidence":{"file":"<相对仓库路径>","function":"<函数/方法名>","quote":"<逐字引用的一小段原代码，≤160字符>"},
   "why_wrong":"<为什么不对：解剖/美术/动画/行为学依据>","goal":"<进化目标>",
   "change":{"file":"<文件>","function":"<函数>","approach":"<具体改法：参数/算法/结构>"},
   "visible_effect":"<进化后在画面中肉眼能看到什么>","priority":1-3,"risk":"<风险与回滚点>"}],
 "first_generation":"<建议第一代先进化哪一条 issue id 及理由>"}
要求：issues 4~7 条，覆盖本资产列出的每个维度至少 1 条；evidence.quote 必须真实存在于给你的代码中。

# 真实源码

### frontend/js/rabbit.js 第1-172行
// 雪兔智能体：行为层（小半径随机蹦跳、驻足竖耳）
// 身体由生物生成管线构建：数据仓库 LAGOMORPHA → SALTATORIAL 骨骼 → 程序化蒙皮 → 双跃驱动
// 体型小，不设物理刚体（不推竹）；耳/绒尾等外观件挂骨骼随动
import * as THREE from "../assets/vendor/three/three.module.js";
import { groundHeight, streamQuery } from "./environment.js";
import { BIOLOGICAL_TAXONOMY } from "./bio/BiologicalTaxonomyRegistry.js";
import { BioEntityMesh } from "./bio/BioEntityMesh.js";
import { attachAgentMind } from "./agentMind.js";
import { applyInkRabbit, buildInkRabbitDetails } from "./rabbitInk.js";

const CREAM = 0xf5f0e6;   // 耳内/绒尾
const PINK = 0xc98a8a;    // 鼻
const DARK = 0x1a1410;    // 眼

export class Rabbit {
  constructor(scene, config, grove) {
    this.scene = scene;
    this.config = config;
    this._grove = grove;               // 竹林环游的目标来源
    this.state = "IDLE";
    this.stateLabel = "驻足";
    this._timer = 2 + Math.random() * 2;   // 状态倒计时
    this._target = null;               // 当前蹦跳目标点
    this._heading = Math.random() * Math.PI * 2;
    this._movingCur = 0;
    this._gaitCyc = 0;
    this.home = new THREE.Vector3(-1, 0, 4); // 溪涧东岸的活动中心（环游不离家太远）

    // 生物生成管线：架构自动识别 SALTATORIAL，编译灰兔毛与跳跃骨骼
    const family = BIOLOGICAL_TAXONOMY.LAGOMORPHA.LEPORIDAE;
    const species = family.LEPUS.TIMIDUS;
    this.entity = new BioEntityMesh(family, species);
    this.group = this.entity;
    attachAgentMind(this, {
      id: "rabbit-mother",
      speciesId: "rabbit",
      species: species.scientificName,
      role: "mother",
      name: "母亲",
    }, config);
    this._dialogIntentCd = 2;
    this.group.position.set(this.home.x, groundHeight(this.home.x, this.home.z), this.home.z);
    applyInkRabbit(this.entity);          // 灰皮换水墨：留白纸色 + 淡墨罩染 + 墨线描边
    buildInkRabbitDetails(this.entity);   // 叶形耳（焦墨尖）/ 杏仁墨眼 / 粉鼻人字 / 绒尾
    scene.add(this.group);
  }

  /** 环游目标：优先取活动半径内的随机竹竿（逐竹蹦跳即"竹林环游"）；竹稀则绕家转，避开水线 */
  _pickTarget() {
    const R = this.config.rabbit?.roamRadius ?? 6;
    const home = this.home;
    const cands = (this._grove?.bamboos ?? []).filter(
      (b) => Math.hypot(b.x - home.x, b.z - home.z) < R
    );
    if (cands.length) {
      const b = cands[(Math.random() * cands.length) | 0];
      return new THREE.Vector3(b.x + (Math.random() - 0.5) * 1.2, 0, b.z + (Math.random() - 0.5) * 1.2);
    }
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = R * (0.4 + Math.random() * 0.6);
      const x = home.x + Math.cos(a) * r, z = home.z + Math.sin(a) * r;
      const q = streamQuery(x, z);
      if (q.d > q.halfW + 1.2) return new THREE.Vector3(x, 0, z);
    }
    return home.clone();
  }

  /** 每帧：驻足 ↔ 蹦跳向目标（竹林环游）；行进只发生在蹬地冲量段（一窜一窜）
   *  女儿（虎）靠近时，母亲驻足等候 */
  update(dt, time, tiger) {
    if (this.config.rabbit?.enabled === false) { this.group.visible = false; return; }

    // 虎近身 5m 内：母亲察觉动静，停下等候（不逃、不再起跳）
    const tigerNear = tiger && tiger.group.visible !== false &&
      tiger.group.position.distanceTo(this.group.position) < 5.0;
    const tigerDistance = tigerNear ? tiger.group.position.distanceTo(this.group.position) : Infinity;
    if (tigerNear) {
      this._target = null;
      this.state = "IDLE";
      this._timer = Math.max(this._timer, 0.5);
    }
    this._dialogIntentCd = Math.max(0, this._dialogIntentCd - dt);
    const dialogStart = this.config.dialog?.startDistance ?? 2.0;
    const tigerHoriz = tiger ? Math.hypot(
      tiger.group.position.x - this.group.position.x,
      tiger.group.position.z - this.group.position.z,
    ) : Infinity;
    if (tigerHoriz <= dialogStart && this._dialogIntentCd <= 0) {
      this.mind.signal("dialog", {
        target: tiger?.mind?.identity?.id || "tiger-banlan",
        context: "女儿来到身边，母亲想问候她",
      });
      this._dialogIntentCd = 5;
    }

    // —— Interactive Engine 指令：啃竹（走到笋/嫩竹旁啃食 4 秒）与入夜安歇 ——
    let eating = false;
    const fg = this._forage;
    if (fg) {
      if (fg.b.removed || fg.b.life?.eaten) this._forage = null;
      else if (!tigerNear) {
        const dx = fg.b.x - this.group.position.x, dz = fg.b.z - this.group.position.z;
        if (Math.hypot(dx, dz) > 0.62) {
          this.state = "WALK"; this._timer = 2;
          this._target = new THREE.Vector3(fg.b.x, 0, fg.b.z);
          fg.walk = (fg.walk ?? 0) + dt;
          if (fg.walk > 45) this._forage = null; // 走不到就作罢
        } else {
          eating = true;
          this.state = "IDLE"; this._timer = 1; this._target = null;
          this._heading = Math.atan2(dx, dz);
          fg.t += dt;
          if (fg.t >= 4) { fg.done?.(); this._forage = null; }
        }
      }
    } else if (this.resting && !tigerNear) {
      this.state = "IDLE"; this._timer = Math.max(this._timer, 1); this._target = null;
    }

    this._timer -= dt;
    if (this.state === "WALK") {
      const arrived = this._target &&
        Math.hypot(this._target.x - this.group.position.x, this._target.z - this.group.position.z) < 0.45;
      if (arrived || this._timer <= 0) {
        this.state = "IDLE";
        this._timer = 1.5 + Math.random() * 2.5;
        this._target = null;
      }
    } else if (this._timer <= 0) {
      this.state = "WALK";
      this._timer = 3.5 + Math.random() * 2;
      this._target = this._pickTarget();
    }

    // 朝向目标点（越界保护：离家太远先回家）
    if (this._target) {
      const dh = Math.hypot(this.group.position.x - this.home.x, this.group.position.z - this.home.z);
      if (dh > (this.config.rabbit?.roamRadius ?? 6) * 1.8) {
        this._target = this.home.clone();
      }
      this._heading = Math.atan2(
        this._target.x - this.group.position.x, this._target.z - this.group.position.z
      );
    }

    const targetMoving = this.state === "WALK" ? 1 : 0;
    this._movingCur += (targetMoving - this._movingCur) * Math.min(dt * 4, 1);
    const moving = this._movingCur;

    // 步态相位推进：每周期一次腾跃，蹬地段才有水平位移
    const speed = this.config.rabbit?.speed ?? 0.7;
    this._gaitCyc = (this._gaitCyc + (speed / 0.45) * dt * Math.max(moving, 0.01)) % 1;
    const push = Math.max(0, Math.sin(this._gaitCyc * Math.PI * 2));
    const yaw = Math.atan2(
      Math.sin(this._heading - this.group.rotation.y), Math.cos(this._heading - this.group.rotation.y)
    );
    this.group.rotation.y += yaw * Math.min(dt * 5, 1);
    const v = speed * push * moving;
    this.group.position.x += Math.sin(this.group.rotation.y) * v * dt * 4;
    this.group.position.z += Math.cos(this.group.rotation.y) * v * dt * 4;
    // 地面贴合 + 腾空抛物线
    this.group.position.y =
      groundHeight(this.group.position.x, this.group.position.z) + push * 0.09 * moving;

    if (eating) this.group.position.y += Math.abs(Math.sin(time * 9)) * 0.012; // 啃食点头
    this.stateLabel = eating ? `啃${fg.label ?? "竹"}` : this._forage ? "觅竹" : moving > 0.3 ? "蹦跳" : this.resting ? "安歇" : "驻足";
    this.entity.setBehaviorState(moving > 0.3 ? "WALK" : "IDLE");
    this.entity.tick({ time, dt, gait: this._gaitCyc, moving });
  }
}

### frontend/js/bio/BioEntityMesh.js 第1-124行
// 聚合实体：骨骼装配 + 蒙皮网格 + 壳层皮毛 + 状态机驱动
// 多层皮毛的着色器改写全部在构建期一次性编译（onBeforeCompile），
// 运行期只读时钟更新骨骼旋转 —— 不克隆材质、不改着色器，杜绝 WebGL 报错
import * as THREE from "../../assets/vendor/three/three.module.js";
import { AnatomyRiggingEngine } from "./AnatomyRiggingEngine.js";
import { ProceduralSkinGenerator } from "./ProceduralSkinGenerator.js";
import { FelineLocomotionController } from "./FelineLocomotionController.js";

// 静态驻留的壳层皮毛顶点膨胀钩子：一次编译，终身复用
const FUR_VERTEX_HOOK = `
uniform float uFurOffset;
`;

// 高频噪声贴图（毛发发丝空隙），模块级单例
let _furNoise = null;
function furNoiseTexture() {
  if (_furNoise) return _furNoise;
  const N = 128;
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const v = Math.random() * 255;
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(48, 48); // 高频发丝空隙（加密一倍，消"刷子"颗粒感）
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  _furNoise = tex;
  return tex;
}

export class BioEntityMesh extends THREE.Group {
  /**
   * @param {Object} familyNode - 数据仓库科节点（含 anatomyType）
   * @param {Object} speciesNode - 数据仓库种节点（dimensions/anatomicalRef/rendering）
   * @param {Object} [hooks] - { paintGeometry(geo) } 物种外观注入（如虎斑纹）
   */
  constructor(familyNode, speciesNode, hooks = {}) {
    super();
    this.species = speciesNode;
    this.anatomyType = familyNode.anatomyType ?? "DIGITIGRADE";
    this.currentState = "IDLE";

    // 1. 骨骼装配
    const rig = AnatomyRiggingEngine.createSkeleton(speciesNode, this.anatomyType);
    this.boneMap = rig.boneMap;
    this.skeleton = rig.skeleton;
    rig.root.userData.baseY = rig.root.position.y; // 呼吸浮动基准
    this.add(rig.root);

    // 2. 程序化蒙皮网格（含权重；SALTATORIAL 走兔科轮廓与骨段吸附；shape 为形体旋钮）
    const geo = ProceduralSkinGenerator.generateSkinnedGeometry(
      speciesNode.dimensions, speciesNode.anatomicalRef, rig.skeleton.bones,
      this.anatomyType, speciesNode.shape ?? {}
    );
    hooks.paintGeometry?.(geo); // 物种外观（斑纹等顶点色）

    // 3. 基础皮肤
    const rc = speciesNode.rendering;
    const baseMat = new THREE.MeshStandardMaterial({
      vertexColors: !!rc.vertexColors,
      color: rc.baseColor ?? 0xffffff,
      roughness: rc.roughness ?? 0.85,
      metalness: 0,
      flatShading: false,
    });
    this.skin = new THREE.SkinnedMesh(geo, baseMat);
    this.skin.castShadow = true;
    this.skin.frustumCulled = false; // 蒙皮包围球不随骨骼更新，防止误剔除
    this.add(this.skin);
    // 关键：根骨挂在组上（与 skin 同级），bind 前必须更新组的世界矩阵，
    // 否则骨骼 matrixWorld 全是单位阵，逆绑定矩阵错误 → 头颈变形错位
    this.updateMatrixWorld(true);
    this.skin.bind(rig.skeleton);

    // 4. 壳层皮毛：构建期一次性编译 N 层（随骨骼同步变形）
    const layers = Math.max(0, Math.min(24, Math.round(rc.furLayers ?? 0)));
    const furLen = rc.furLength ?? 0;
    const noise = furNoiseTexture();
    this._shells = [];
    for (let i = 0; i < layers; i++) {
      const t = (i + 1) / layers;
      const mat = baseMat.clone();
      mat.transparent = true;
      mat.alphaMap = noise;
      mat.alphaTest = 0.08 + t * 0.55;   // 越外层越稀疏
      mat.opacity = 0.9 * (1 - t * 0.75);
      mat.depthWrite = false;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uFurOffset = { value: t * furLen };
        shader.vertexShader = FUR_VERTEX_HOOK + shader.vertexShader.replace(
          "#include <skinning_vertex>",
          `#include <skinning_vertex>
          transformed += normalize(objectNormal) * uFurOffset;`
        );
      };
      const shell = new THREE.SkinnedMesh(geo, mat);
      shell.bind(rig.skeleton, this.skin.bindMatrix);
      shell.castShadow = false;
      shell.frustumCulled = false;
      shell.renderOrder = 2 + i; // 由内向外绘制
      this.add(shell);
      this._shells.push(shell);
    }
  }

  /** 切换行为状态：'IDLE' | 'WALK' | 'ROAR' */
  setBehaviorState(state) {
    this.currentState = state;
  }

  /**
   * 运行时逻辑 Tick（主循环调用）
   * @param {Object} ctx - { time, dt, gait, moving }
   */
  tick(ctx) {
    FelineLocomotionController.update(this.boneMap, {
      ...ctx, state: this.currentState, anatomyType: this.anatomyType,
    });
  }
}

### frontend/js/rabbitInk.js 第1-120行
// 水墨兔装配：把生物管线的灰兔皮换成宣纸留白 + 淡墨罩染 + 焦墨耳尖 + 墨线描边
// 设计语言与湖沼虎一致：纸 = 留白、墨分浓淡（焦浓重淡）、笔势提按顿挫、点睛唯一亮色
// 形：雪兔 Lepus timidus —— 白毛、耳尖焦墨、杏仁墨眼
import * as THREE from "../assets/vendor/three/three.module.js";

const INK = {
  paper: 0xf4efe4,   // 宣纸暖白（兔毛留白处即纸色）
  ink: 0x241f1b,     // 焦墨（耳尖/眼）
  inkLight: 0x6f655c,// 淡墨（罩染/晕染）
  wash: 0x9a9085,    // 更淡的墨晕
  flesh: 0xd9a08c,   // 耳内赭粉
  nose: 0xc98a8a,    // 鼻粉
};

// ---------- 蒙皮水墨材质（皮） ----------
function inkCoatMaterial(isOutline = false) {
  const m = new THREE.MeshBasicMaterial({
    color: isOutline ? INK.ink : 0xffffff,
    fog: false,
    side: isOutline ? THREE.BackSide : THREE.FrontSide,
  });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uPaper: { value: new THREE.Color(INK.paper) },
      uInk: { value: new THREE.Color(INK.ink) },
      uInkLight: { value: new THREE.Color(INK.inkLight) },
      uWash: { value: new THREE.Color(INK.wash) },
      uOutline: { value: 0.008 }, // 兔小距远，描边要阔到可在半米外读出线质
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform float uOutline;
        varying vec3 vRestP; varying vec3 vRestN; varying vec3 vViewN;
        float rnH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float rnN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnH(i),rnH(i+vec2(1,0)),f.x),mix(rnH(i+vec2(0,1)),rnH(i+vec2(1,1)),f.x),f.y);}`)
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>
        vRestP = position; vRestN = normal;
        #ifdef USE_SKINNING
        vViewN = normalize(normalMatrix * objectNormal);
        #else
        vViewN = normalize(normalMatrix * normal);
        #endif
        ${isOutline ? `
        // 提按顿挫：线宽沿体长起伏，脊背重按、腹面提笔
        float press = .3 + 1.5 * rnN(position.zy * 22.0 + position.x * 8.0) * rnN(position.xz * 30.0 + 7.0);
        #ifdef USE_SKINNING
        transformed += normalize(objectNormal) * uOutline * press;
        #else
        transformed += normalize(normal) * uOutline * press;
        #endif` : ""}`);
    if (isOutline) return;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 uPaper; uniform vec3 uInk; uniform vec3 uInkLight; uniform vec3 uWash;
        varying vec3 vRestP; varying vec3 vRestN; varying vec3 vViewN;
        float rH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float rN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rH(i),rH(i+vec2(1,0)),f.x),mix(rH(i+vec2(0,1)),rH(i+vec2(1,1)),f.x),f.y);}`)
      .replace("#include <map_fragment>", `
        // 绑定空间：x ±0.1 体宽，y 0.05~0.24 背高，z -0.17(臀)~0.25(吻)
        vec3 p = vRestP; vec3 n = normalize(vRestN);
        vec2 q = p.zy * 30.0;                       // 兔体小，噪声频率拉高
        float grain = rN(q * 1.1 + p.x * 40.0) * .6 + rN(q * 2.9 + 11.0) * .4;   // 洇化颗粒
        float tone  = rN(q * .7 + 5.0) * .55 + rN(q * 2.1) * .45;                // 浓淡
        // 笔势：背毛自脊向后拖，顺 z 低频、横 x 高频 → 丝状飞白
        float streak = rN(vec2(p.x * 900.0 + p.y * 300.0, p.z * 40.0)) * .65
                     + rN(vec2(p.x * 1600.0, p.z * 80.0)) * .35;
        float fr = 1.0 - abs(normalize(vViewN).z);   // 形体转折

        // 纸：全身底色即宣纸（白兔留白），带纤维细粒
        vec3 paper = uPaper * (.97 + .045 * rN(q * 26.0));

        // 淡墨罩染：脊背一线最浓，向体侧渐淡；臀胯积墨、头颈轻
        float dorsal = smoothstep(.05, .9, n.y)                          // 朝上表面
                     * smoothstep(-.03, .04, p.y - .12)                  // 背线以上
                     * (.55 + .45 * smoothstep(.06, -.12, p.z));         // 臀厚背浓、颈前渐轻
        dorsal *= .6 + .4 * tone;
        vec3 col = mix(paper, uWash, smoothstep(.1, .6, dorsal + (grain - .5) * .3) * .95);
        col = mix(col, uInkLight, smoothstep(.4, .9, dorsal * tone * 1.6) * .7); // 脊心积重墨
        // 脊线一笔：弓背最高处一笔焦墨拖出拱形（水墨兔的定形之笔）
        float spineStroke = smoothstep(.75, .98, n.y) * smoothstep(.05, .12, p.y - .1)
                          * smoothstep(.14, .02, abs(p.z - .02)) * 2.2;
        spineStroke = clamp(spineStroke, 0., 1.) * (1. - smoothstep(.6, .85, streak) * .5); // 飞白断笔
        col = mix(col, uInk, spineStroke * .5);

        // 飞白丝：背脊区干笔拖出毛丝，扫过处露纸
        float dry = smoothstep(.62, .8, streak) * smoothstep(.2, .6, dorsal);
        col = mix(col, paper, dry * .55);
        col = mix(col, uInkLight, smoothstep(.68, .85, streak) * dorsal * .5);      // 干笔焦丝

        // 腹/颊/腿内侧留白更净：下转面墨尽
        col = mix(col, paper, smoothstep(-.1, -.6, n.y) * .85);

        // 转折处淡墨晕一笔（兼作体积）
        col = mix(col, uWash, smoothstep(.55, 1.0, fr) * .18);

        // 微光衰减：与虎同法的假光照
        float l = dot(normalize(vViewN), normalize(vec3(-.35, .75, .55)));
        col *= .9 + .1 * smoothstep(-.2, .2, l);
        diffuseColor.rgb = col * diffuse;`);
  };
  m.customProgramCacheKey = () => "rabbit-ink-" + (isOutline ? "line" : "fill");
  return m;
}

// ---------- 耳：叶形长耳几何（基窄、中阔、尖圆微曲） ----------
// 在耳骨局部空间构建：+y 沿耳向上，+z 朝前（杯面）
function buildEarGeometry(len) {
  const g = new THREE.SphereGeometry(1, 14, 12);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // 球体 y∈[-1,1] → t∈[0,1] 自耳根至耳尖
    const t = (v.y + 1) / 2;
    // 叶形宽度包线：根窄(0.45) → 2/3 处最阔(1) → 尖圆(0.12)
    const w = t < 0.66
      ? 0.45 + 0.55 * Math.sin((t / 0.66) * Math.PI * 0.5)
      : Math.max(0.12, Math.cos(((t - 0.66) / 0.34) * Math.PI * 0.5));
    // 厚度：中叶稍隆，边缘薄（杯状）
    const cup = 0.16 + 0.1 * Math.sin(t * Math.PI);