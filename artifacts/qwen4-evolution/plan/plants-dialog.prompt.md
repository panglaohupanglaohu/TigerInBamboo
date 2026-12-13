资产 id: plants-dialog
资产: 芦苇水草 + 母女对话系统
需覆盖维度: model, material, motion, habit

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

### frontend/js/plants.js 第1-234行
// 水生植物：菖蒲（靠水小石旁，翠叶白花）、芦苇（阔水两岸，浅赭石色叶）
import * as THREE from "../assets/vendor/three/three.module.js";
import * as BufferGeometryUtils from "../assets/vendor/three/jsm/utils/BufferGeometryUtils.js";
import { makeRandom, groundHeight, streamQuery, streamCurve } from "./environment.js";

export class WaterPlants {
  constructor(scene, config, env) {
    this.scene = scene;
    this.reedClumps = []; // 每丛芦苇一个 Group（Interactive Engine 驱动其生长/枯萎）
    const rand = makeRandom(777);
    this._calamus(rand, env.streamRocks || []);
    this._reeds(rand);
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
    this._add(leafGeos, calamusLeafMat(), true);
    this._add(headGeos, calamusFlowerMat(), true);
  }

  _calamusClump(rand, x, z, leafGeos, headGeos) {
    const y0 = groundHeight(x, z);
    // 叶：狭长剑形，翠绿水灵，自基部扇形散出、叶尖外弯
    const nL = 9 + Math.floor(rand() * 6);
    for (let i = 0; i < nL; i++) {
      const len = 0.55 + rand() * 0.45;
      const g = new THREE.PlaneGeometry(0.075, len, 1, 4);
      g.translate(0, len / 2, 0);
      const pos = g.attributes.position;
      const bend = 0.25 + rand() * 0.35;
      for (let k = 0; k < pos.count; k++) {
        const t = Math.max(pos.getY(k), 0) / len;
        pos.setZ(k, pos.getZ(k) + bend * t * t * len * 0.6);
      }
      const m = new THREE.Matrix4()
        .makeTranslation(x, y0, z)
        .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
        .multiply(new THREE.Matrix4().makeRotationX(0.12 + rand() * 0.3));
      g.applyMatrix4(m);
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

  /** 生一丛芦苇：几何体以丛心为原点成组（缩放=生长，换材质=枯黄） */
  spawnReedClump(x, z, rand = Math.random) {
    const stemGeos = [], leafGeos = [], plumeGeos = [];
    this._reedClump(rand, x, z, stemGeos, leafGeos, plumeGeos);
    const y = groundHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const mk = (geos, mat) => {
      if (!geos.length) return null;
      const g = BufferGeometryUtils.mergeGeometries(geos);
      g.translate(-x, -y, -z);
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };
    const clump = {
      group, x, z,
      stem: mk(stemGeos, reedStemMat()), leaf: mk(leafGeos, reedLeafMat()), plume: mk(plumeGeos, reedPlumeMat()),
      phase: rand() * Math.PI * 2,
    };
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
  }

  _reedClump(rand, x, z, stemGeos, leafGeos, plumeGeos) {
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
      sg.applyMatrix4(m);
      stemGeos.push(sg);
      // 叶 3~4：狭长披针，浅赭石色，自竿身散出、叶尖垂弧
      const nL = 3 + Math.floor(rand() * 2);
      for (let k = 0; k < nL; k++) {
        const len = 0.6 + rand() * 0.5;
        const lg = new THREE.PlaneGeometry(0.05, len, 1, 3);
        lg.translate(0, len / 2, 0);
        const pos = lg.attributes.position;
        const droop = 0.5 + rand() * 0.5;
        for (let u = 0; u < pos.count; u++) {
          const t = Math.max(pos.getY(u), 0) / len;
          pos.setZ(u, pos.getZ(u) + droop * t * t * len * 0.8);
        }
        const lm = new THREE.Matrix4().copy(m)
          .multiply(new THREE.Matrix4().makeTranslation(0, h * (0.25 + rand() * 0.5), 0))
          .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
          .multiply(new THREE.Matrix4().makeRotationX(0.5 + rand() * 0.5));
        lg.applyMatrix4(lm);
        leafGeos.push(lg);
      }
      // 穗：顶端苇花（浅棕），约八成竿有穗
      if (rand() < 0.8) {
        const pg = new THREE.CylinderGeometry(0.02, 0.045, 0.32, 6);
        pg.translate(0, h + 0.14, 0);
        pg.applyMatrix4(m);
        plumeGeos.push(pg);
      }
    }
  }

  _add(geos, mat, shadow) {
    if (!geos.length) return;
    const mesh = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), mat);
    mesh.castShadow = shadow;
    this.scene.add(mesh);
  }
}

// ---------- 材质 ----------
let _calamusLeaf = null;
function calamusLeafMat() {
  if (!_calamusLeaf) {
    _calamusLeaf = new THREE.MeshStandardMaterial({
      color: 0x2f9e63, roughness: 0.65, side: THREE.DoubleSide, // 翠绿
    });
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
function reedStemMat() {
  if (!_reedStem) {
    _reedStem = new THREE.MeshStandardMaterial({ color: 0xb08a55, roughness: 0.8 });
  }
  return _reedStem;
}

let _reedLeaf = null;
function reedLeafMat() {
  if (!_reedLeaf) {
    _reedLeaf = new THREE.MeshStandardMaterial({
      color: 0xcfa06b, roughness: 0.85, side: THREE.DoubleSide, // 浅赭石
    });
  }
  return _reedLeaf;
}

let _reedPlume = null;
function reedPlumeMat() {
  if (!_reedPlume) {
    _reedPlume = new THREE.MeshStandardMaterial({ color: 0x8a6b42, roughness: 1 }); // 苇穗
  }
  return _reedPlume;
}

### frontend/js/dialog.js 第1-180行
// 母女对话协调器：开口意图由虎/兔各自的 AgentMind 产生；本模块编排多轮对白与呈现。
// 文本走统一同源 LLM 代理（本地 Qwen4），失败回落内置脚本；语音为 Microsoft Edge TTS 神经语音（同源 /api/tts），失败回落浏览器 speechSynthesis。
import * as THREE from "../assets/vendor/three/three.module.js";

// 内置问答脚本：仅作 LLM 失败时的硬回落
const DIALOGUES = [
  { ask: "妈妈，你睡的好吗？", reply: "睡的好，你别踹被子，冻着了。" },
  { ask: "妈妈，你饿吗？", reply: "妈妈不饿，但是你得多吃。" },
  { ask: "妈妈，我饿了。", reply: "虎虎，妈妈给做做水煎肉。" },
  { ask: "没手机，抓着玩，不无聊。", reply: "虎虎，别抓鸡了，我不吃。" },
];

const DAUGHTER_FOLLOWS = ["知道啦，妈妈。", "妈妈最好了。", "嗯，虎虎记下了。", "妈妈放心，我壮着呢。"];
const MOTHER_OPENINGS = ["虎虎，过来让妈妈看看。", "斑阑，今天走得累不累？", "孩子，林子里风凉，挨妈妈近些。"];
const MOTHER_FOLLOWS = ["乖，妈妈在这里。", "慢慢走，别急。", "你平安回来，妈妈就放心了。"];

const _pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const _v = new THREE.Vector3();
// 随环境的回落台词（本地模型不可用时用；键 = 天气，入夜优先）
const ENV_LINES = {
  snow: { tiger: "妈妈，下雪啦，竹叶都白了！", rabbit: "雪大了，靠着妈妈，暖和些。" },
  rain: { tiger: "妈妈，下雨了，溪里的鱼都在跳呢！", rabbit: "雨凉，别淋着。雨后笋就该冒头了。" },
  fog: { tiger: "妈妈，雾好大，远处的竹子都看不见了。", rabbit: "雾里别跑远，跟紧妈妈。" },
  wind: { tiger: "妈妈，风把竹子吹得直晃！", rabbit: "风大，老竹怕是要倒几竿，离远些。" },
  clear: { tiger: "妈妈，天晴啦，太阳照得雪亮亮的！", rabbit: "晴了好，晒晒毛，笋也长得快。" },
  cloudy: { tiger: "妈妈，云把太阳遮住了。", rabbit: "阴着也好，不晃眼，慢慢走。" },
  night: { tiger: "妈妈，天黑了，锦鸡都上树睡了。", rabbit: "夜深了，挨着妈妈歇一会儿吧。" },
};
const AGENT_TURNS = 4; // 一轮固定四句：虎兔交替，均为本地 Qwen4 智能体

/**
 * 对话出口规范：删除括号内的动作/语气说明，并把母亲称谓统一成“妈妈”。
 * 同时用于气泡与 TTS，避免仅靠提示词约束模型。
 */
export function sanitizeDialogueText(input) {
  let text = String(input ?? "");
  for (let i = 0; i < 2; i++) {
    text = text
      .replace(/（[^（）]*）/g, "")
      .replace(/\([^()]*\)/g, "")
      .replace(/【[^【】]*】/g, "")
      .replace(/\[[^\[\]]*\]/g, "");
  }
  text = text
    .replace(/娘亲|阿娘|额娘|娘娘|母亲|妈咪|阿母/g, "妈妈")
    .replace(/(^|[\s，。！？、：；“”"'])娘(?=$|[\s，。！？、：；“”"'])/g, "$1妈妈")
    .replace(/妈妈(?:[\s、，]*妈妈)+/g, "妈妈")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([，。！？、：；])/g, "$1")
    .trim();
  return text;
}

export class DialogSystem {
  /**
   * @param {Tiger} tiger - 女儿
   * @param {Rabbit} rabbit - 母亲
   * @param {Object} config - 全局配置（取 config.dialog）
   */
  constructor(tiger, rabbit, config) {
    this.tiger = tiger;
    this.rabbit = rabbit;
    this.cfg = config.dialog ?? {};
    this._cd = 2;          // 点开始后尽快可触发
    this._starting = false;
    this._preferRabbit = false;
    this._running = false; // 需用户点「开始对话」：解锁语音 + 允许智能体对谈
    this._convo = null;    // 进行中的会话 { lines, i, left }
    this._sharedHistory = []; // 跨轮次的近期对白（供两智能体共享上下文）
    this._voiceCache = { tiger: null, rabbit: null };
    this._audio = null;        // 当前 Edge TTS 播放的 Audio
    this._audioUrl = null;
    this._ttsAbort = null;
    this._speakToken = 0;      // 递增以作废过期的异步朗读
    this._audioPlaying = false; // 正在取/播语音：本句结束前不推进下一句
    this._bubbles = {
      tiger: document.getElementById("bubble-tiger"),
      rabbit: document.getElementById("bubble-rabbit"),
    };
    if ("speechSynthesis" in window) {
      speechSynthesis.onvoiceschanged = () => {
        this._voiceCache = { tiger: null, rabbit: null };
        speechSynthesis.getVoices();
      };
      speechSynthesis.getVoices();
    }
    this._bindControls();
  }

  _bindControls() {
    const btn = document.getElementById("dialog-toggle");
    if (!btn) return;
    const sync = () => {
      btn.textContent = this._running ? "⏸ 暂停对话" : "▶ 开始对话";
      btn.classList.toggle("active", this._running);
      btn.setAttribute("aria-pressed", this._running ? "true" : "false");
    };
    sync();
    btn.addEventListener("click", () => {
      if (this._running) this.pause();
      else this.start();
      sync();
    });
  }

  /** 用户开始：解锁 Web Speech，并允许虎兔智能体对谈。 */
  start() {
    this._running = true;
    if ("speechSynthesis" in window) speechSynthesis.resume();
    this._cd = Math.min(this._cd, 1.2);
    document.documentElement.dataset.dialogRunning = "1";
    this._unlockAudio();
  }

  /** 在用户点击手势内解锁 <audio> 播放权限，之后的 Edge TTS 朗读可自动播放。 */
  _unlockAudio() {
    if (this._audioUnlocked) return;
    try {
      const a = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=");
      a.volume = 0;
      const p = a.play();
      if (p && p.then) p.then(() => { this._audioUnlocked = true; }).catch(() => {});
      else this._audioUnlocked = true;
    } catch (_) { /* ignore */ }
  }

  /** 暂停：停语音、清当前轮，冷却后再允许。 */
  pause() {
    this._running = false;
    document.documentElement.dataset.dialogRunning = "0";
    this._stopSpeech();
    this._hideAll();
    this._convo = null;
    this._starting = false;
    this._cd = 2;
    // 暂停只丢弃普通开口意图；“献获后对话”保留在 tiger._afterHuntDialog，用户再点开始后补上
    this.tiger.mind?.consume("dialog");
    this.rabbit.mind?.consume("dialog");
  }

  _startDistance() {
    const v = Number(this.cfg.startDistance);
    return Number.isFinite(v) && v > 0 ? v : 2.0;
  }

  /** 虎与母亲的水平距离（米），与捕食献母判定口径一致。 */
  _motherDistance() {
    const a = this.tiger.group.position, b = this.rabbit.group.position;
    return Math.hypot(a.x - b.x, a.z - b.z);
  }

  /** 每帧：气泡跟随 + 会话推进；触发权属于虎/兔智能体的 dialog 意图。 */
  update(dt, camera) {
    this._place(camera);
    if (!this.cfg.enabled || this.tiger.group.visible === false) { this._hideAll(); return; }

    const afterHunt = this.tiger._afterHuntDialog || null;

    if (!this._running) {
      // 未开始时丢弃普通意图，避免一点开始就灌出积压台词；献获后意图保留
      this.tiger.mind?.consume("dialog");
      this.rabbit.mind?.consume("dialog");
      return;
    }

    if (this._convo) {
      // 语音还在取/播时不倒数，避免下一句盖住上一句
      if (this._audioPlaying) return;
      this._convo.left -= dt;
      if (this._convo.left <= 0) this._nextLine();
      return;
    }
    this._cd -= dt;
    // 献获后对话不等常规间隔
    if (afterHunt && !this._starting && this._cd > 0) this._cd = 0;
    if (this._cd > 0 || this._starting) {
      if (!afterHunt) {
        this.tiger.mind?.consume("dialog");
        this.rabbit.mind?.consume("dialog");
      }