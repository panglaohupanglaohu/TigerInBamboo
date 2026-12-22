// 母女对话协调器：开口意图由虎/兔各自的 AgentMind 产生；本模块编排多轮对白与呈现。
// 文本走统一同源 LLM 代理（本地 Glimmer-1.5），失败回落内置脚本；语音为 Microsoft Edge TTS 神经语音（同源 /api/tts），失败回落浏览器 speechSynthesis。
import * as THREE from "../assets/vendor/three/three.module.js";

// ---- 台词去重 / 距离·天气调制：唯一回滚开关 ----
// 回滚：config.dialog.freshPick = false，或把下面 FRESH_PICK_DEFAULT 改成 false。
//   关掉后：_pickFresh 直接 return _pick(list)（无记忆随机）、_rangeTag 恒返回 ""（不做距离过滤）、
//   _envPool 走旧 ENV_LINES 单句表、_fallbackLine 走逐字保留的 _fallbackLineLegacy，
//   行为等价于改动前的「纯 Math.random + 构造期固定环境句」。
const FRESH_PICK_DEFAULT = true;
const FRESH_RECENT_N = 3;   // 每个说话方记住最近 3 句，绝不复读
const SHOUT_DIST = 6.0;     // 母女水平距离 > 6m：隔空喊话
const WHISPER_DIST = 1.5;   // 母女水平距离 < 1.5m：贴耳亲昵

// 内置问答脚本：仅作 LLM 失败时的硬回落。tag 可选：'shout' 远 / 'whisper' 近 / 'event' 献获后
const DIALOGUES = [
  { ask: "妈妈，你睡的好吗？", reply: "睡的好，你别踹被子，冻着了。" },
  { ask: "妈妈，你饿吗？", reply: "妈妈不饿，但是你得多吃。" },
  { ask: "妈妈，我饿了。", reply: "虎虎，妈妈给做做水煎肉。", tag: "whisper" },
  { ask: "没手机，抓着玩，不无聊。", reply: "虎虎，别抓鸡了，我不吃。" },
  { ask: "妈妈——你听得见吗——", reply: "听得见——你慢些跑——", tag: "shout" },
  { ask: "妈妈，靠过来一些。", reply: "嗯，妈妈在这儿呢。", tag: "whisper" },
];

const DAUGHTER_FOLLOWS = [
  "知道啦，妈妈。",
  "妈妈最好了。",
  "嗯，虎虎记下了。",
  "妈妈放心，我壮着呢。",
  { t: "妈妈——我在这儿——", tag: "shout" },
  { t: "妈妈——你等等我——", tag: "shout" },
  { t: "妈妈——快来看呀——", tag: "shout" },
  { t: "妈妈——我追上去了——", tag: "shout" },
  { t: "嗯。", tag: "whisper" },
  { t: "妈妈，挨近点。", tag: "whisper" },
  { t: "我知道啦。", tag: "whisper" },
  { t: "妈妈身上好暖。", tag: "whisper" },
  { t: "妈妈，肉先给你。", tag: "event" },
  { t: "妈妈尝尝，肥不肥。", tag: "event" },
];
const MOTHER_OPENINGS = [
  "虎虎，过来让妈妈看看。",
  "斑阑，今天走得累不累？",
  "孩子，林子里风凉，挨妈妈近些。",
  { t: "斑阑——慢些跑——", tag: "shout" },
  { t: "虎虎——妈妈看得见你——", tag: "shout" },
  { t: "孩子——说句话呀——", tag: "shout" },
  { t: "过来，让妈妈闻闻。", tag: "whisper" },
  { t: "挨着妈妈坐。", tag: "whisper" },
];
const MOTHER_FOLLOWS = [
  "乖，妈妈在这里。",
  "慢慢走，别急。",
  "你平安回来，妈妈就放心了。",
  { t: "妈妈——听着呢——", tag: "shout" },
  { t: "慢些跑——别下水——", tag: "shout" },
  { t: "斑阑——妈妈应你——", tag: "shout" },
  { t: "嗯，妈妈在。", tag: "whisper" },
  { t: "轻些，别惊了林子。", tag: "whisper" },
  { t: "我的斑阑最能干。", tag: "event" },
  { t: "慢些吃，别噎着。", tag: "event" },
];

// 距离语气池：与天气无关、永远可用，保证远/近两档各有 ≥5 条新鲜候选（去重后仍不空）
const RANGE_LINES = {
  shout: {
    tiger: ["妈妈——！", "妈妈——你等等——", "妈妈——看得见我吗——", "妈妈——快过来——", "妈妈——我在这儿呢——"],
    rabbit: ["斑阑——慢些——", "虎虎——妈妈看得见——", "孩子——应妈妈一声——", "斑阑——别跑远——", "虎虎——妈妈听着呢——"],
  },
  whisper: {
    tiger: ["嘘，小声些。", "妈妈，别走。", "嗯，听妈妈的。", "妈妈，闻闻我。", "挨着些，风凉。"],
    rabbit: ["过来一些。", "乖，别动。", "妈妈在这儿呢。", "轻些，风凉。", "让妈妈看看牙。"],
  },
};

const _pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
/** Fisher-Yates 洗牌：返回新数组，不改入参 */
const _shuffled = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
};
/** 台词文本归一：字符串原样，{t} 取 t */
const _lineText = (x) => (typeof x === "string" ? x : String(x?.t ?? ""));
/** 台词语气标签：无 tag 返回 "" */
const _lineTag = (x) => (typeof x === "string" ? "" : String(x?.tag ?? ""));
const _v = new THREE.Vector3();
// 随环境的回落台词（旧单句表：仅供 freshPick=false 的回滚分支逐字复用）
const ENV_LINES = {
  snow: { tiger: "妈妈，下雪啦，竹叶都白了！", rabbit: "雪大了，靠着妈妈，暖和些。" },
  rain: { tiger: "妈妈，下雨了，溪里的鱼都在跳呢！", rabbit: "雨凉，别淋着。雨后笋就该冒头了。" },
  fog: { tiger: "妈妈，雾好大，远处的竹子都看不见了。", rabbit: "雾里别跑远，跟紧妈妈。" },
  wind: { tiger: "妈妈，风把竹子吹得直晃！", rabbit: "风大，老竹怕是要倒几竿，离远些。" },
  clear: { tiger: "妈妈，天晴啦，太阳照得雪亮亮的！", rabbit: "晴了好，晒晒毛，笋也长得快。" },
  cloudy: { tiger: "妈妈，云把太阳遮住了。", rabbit: "阴着也好，不晃眼，慢慢走。" },
  night: { tiger: "妈妈，天黑了，锦鸡都上树睡了。", rabbit: "夜深了，挨着妈妈歇一会儿吧。" },
};
// 环境台词多候选表：键 = 天气 / night，值 = 变体数组。每条可带 tiger/rabbit 与 tag，
// 由 _envKeys() 按「此刻」天气 + 时段实时挑选，不再是构造期固定的一句。
const ENV_LINES_V2 = {
  snow: [
    { tiger: "妈妈，下雪啦，竹叶都白了！", rabbit: "雪大了，靠着妈妈，暖和些。" },
    { tiger: { t: "妈妈——雪好大——", tag: "shout" }, rabbit: { t: "雪大了——靠近些——", tag: "shout" } },
    { tiger: { t: "妈妈，看我鼻尖上的雪。", tag: "whisper" }, rabbit: { t: "别动，妈妈给你拂掉。", tag: "whisper" } },
  ],
  rain: [
    { tiger: "妈妈，下雨了，溪里的鱼都在跳呢！", rabbit: "雨凉，别淋着。雨后笋就该冒头了。" },
    { tiger: { t: "妈妈——雨好大——", tag: "shout" }, rabbit: { t: "雨大——躲到妈妈这边——", tag: "shout" } },
    { tiger: { t: "妈妈，雨点打在叶子上了。", tag: "whisper" }, rabbit: { t: "听，竹子在喝水。", tag: "whisper" } },
  ],
  fog: [
    { tiger: "妈妈，雾好大，远处的竹子都看不见了。", rabbit: "雾里别跑远，跟紧妈妈。" },
    { tiger: { t: "妈妈——我看不见你了——", tag: "shout" }, rabbit: { t: "斑阑——喊妈妈——", tag: "shout" } },
    { tiger: { t: "妈妈，雾里好凉。", tag: "whisper" }, rabbit: { t: "贴着妈妈，雾散不了。", tag: "whisper" } },
  ],
  wind: [
    { tiger: "妈妈，风把竹子吹得直晃！", rabbit: "风大，老竹怕是要倒几竿，离远些。" },
    { tiger: { t: "妈妈——风把竹子吹倒了——", tag: "shout" }, rabbit: { t: "风大——离老竹远些——", tag: "shout" } },
    { tiger: { t: "妈妈，风挠我耳朵。", tag: "whisper" }, rabbit: { t: "挨近点，妈妈挡住。", tag: "whisper" } },
  ],
  clear: [
    { tiger: "妈妈，天晴啦，太阳照得雪亮亮的！", rabbit: "晴了好，晒晒毛，笋也长得快。" },
    { tiger: { t: "妈妈——日头出来了——", tag: "shout" }, rabbit: { t: "晴了——过来晒晒太阳——", tag: "shout" } },
    { tiger: { t: "妈妈，日头暖洋洋的。", tag: "whisper" }, rabbit: { t: "眯眼，睡一会儿。", tag: "whisper" } },
  ],
  cloudy: [
    { tiger: "妈妈，云把太阳遮住了。", rabbit: "阴着也好，不晃眼，慢慢走。" },
    { tiger: { t: "妈妈——云好厚——", tag: "shout" }, rabbit: { t: "云厚——慢些走——", tag: "shout" } },
    { tiger: { t: "妈妈，云像竹子倒着长。", tag: "whisper" }, rabbit: { t: "像，慢慢看。", tag: "whisper" } },
  ],
  night: [
    { tiger: "妈妈，天黑了，锦鸡都上树睡了。", rabbit: "夜深了，挨着妈妈歇一会儿吧。" },
    { tiger: { t: "妈妈——天好黑——", tag: "shout" }, rabbit: { t: "天黑——应妈妈一声——", tag: "shout" } },
    { tiger: { t: "妈妈，我睡不着。", tag: "whisper" }, rabbit: { t: "数着风睡，妈妈在。", tag: "whisper" } },
  ],
};
const AGENT_TURNS = 4; // 一轮固定四句：虎兔交替，均为本地 Glimmer-1.5 智能体

// ---- 对话驱动身体：停步 / 视线交汇 / 耳尾次级弹簧 / 气泡缓动（plants-dialog-7）----
// 回滚：config.dialog.bodyFx = false，或把下面 BODY_FX_DEFAULT 改成 false。
//   关掉后 _poseBody 立即 return（不改任何骨骼与位移），_bubbleIn/_bubbleOut 退回
//   原来的 el.textContent + classList.add/remove('show')，句尾不再等淡出，
//   mind 的 speak/listen 协作钩子也一并不发 —— 行为与改动前逐字一致。
const BODY_FX_DEFAULT = true;
const GAZE_SLERP = 0.08;      // 视线 slerp：每帧（按 60fps 归一）朝对方偏航推进 8%，不是 snap
const GAZE_MAX_YAW = 0.96;    // 头部相对身体正前方最大偏航 ±55°（~0.96 rad）：猫科自然范围，防回头拧断
const GAZE_NATURAL_DEFAULT = true; // true=基于自然正前方计算+钳制+淡出归位；false=关闭视线转头（只归位，不写偏航）
const HOLD_MAX = 0.85;        // 对话中抵消掉的水平位移比例（0=照走，1=完全钉住）
const HOLD_TELEPORT = 1.2;    // 单帧水平位移超过此值判为传送/重置，不做抵消
const SPRING_K = 40;          // 耳/尾/须角弹簧刚度
const SPRING_C = 6;           // 角弹簧阻尼
const SPRING_AMP = 0.42;      // 角位移上限（弧度）：极端包络下也不把耳朵甩飞
const IMPULSE = 2.4;          // 每句起始给耳/尾的一次性角速度冲量（rad/s）
const DRIVE = 2.6;            // 语音包络对弹簧的持续激励强度
const BUBBLE_IN_MS = 200;     // 气泡弹出：scale(.86)→1 + opacity 0→1
const BUBBLE_OUT_MS = 300;    // 句尾淡出时长：淡完才推进下一句
const _UP = new THREE.Vector3(0, 1, 0);
const _hp = new THREE.Vector3(), _tp = new THREE.Vector3(), _fwd = new THREE.Vector3();
const _sax = new THREE.Vector3(), _wq = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const _lq = new THREE.Quaternion(), _tq = new THREE.Quaternion(), _spin = new THREE.Quaternion();
const _sq = new THREE.Quaternion();
const _euler = new THREE.Euler(), _nq = new THREE.Quaternion();
const _wrapPi = (a) => { let x = a; while (x > Math.PI) x -= Math.PI * 2; while (x < -Math.PI) x += Math.PI * 2; return x; };
const _qclose = (a, b) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6
  && Math.abs(a.z - b.z) < 1e-6 && Math.abs(a.w - b.w) < 1e-6;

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
    // ---- 台词去重 / 距离·天气调制状态（回滚：config.dialog.freshPick = false）----
    this.freshPick = this.cfg.freshPick ?? FRESH_PICK_DEFAULT;
    this._recent = { tiger: [], rabbit: [] }; // 各说话方最近用过的台词文本（防复读记忆）
    this._recentN = FRESH_RECENT_N;
    this._range = "";      // 本轮语气：'shout' / 'whisper' / 'event' / ''（中距）
    this._lineLog = [];    // 事件志：{t, who, text, range}，供验收统计
    this._repeatHits = 0;  // 被迫复用旧句的次数（正常应恒为 0）
    this._bubbles = {
      tiger: document.getElementById("bubble-tiger"),
      rabbit: document.getElementById("bubble-rabbit"),
    };
    // ---- 对话驱动身体状态（回滚：config.dialog.bodyFx = false）----
    this.bodyFx = this.cfg.bodyFx ?? BODY_FX_DEFAULT;
    this._poseW = 0;        // 身体驱动权重：会话中 1，会话结束淡出到 0
    this._env = 0;          // 合成语音包络 0..1（驱动耳/尾持续激励与头部微颤）
    this._envT = 0;
    this._rigs = null;      // { tiger:{head,sec[]}, rabbit:{...} }，懒发现
    this._rigAt = -1e9;
    this.gazeNatural = this.cfg.gazeNatural ?? GAZE_NATURAL_DEFAULT; // 回滚：config.dialog.gazeNatural=false → 只归位不转头
    this._gaze = {
      tiger: { yaw: null, restY: null, restZ: null },
      rabbit: { yaw: null, restY: null, restZ: null },
    };
    this._face = {
      tiger: { x: NaN, z: NaN, init: false, n: 0, sumZ: 0, sumN: 0, sign: 0 },
      rabbit: { x: NaN, z: NaN, init: false, n: 0, sumZ: 0, sumN: 0, sign: 0 },
    };
    this._hold = {
      tiger: { x: NaN, z: NaN, init: false },
      rabbit: { x: NaN, z: NaN, init: false },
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

  /**
   * 有记忆随机抽取（替代无记忆 _pick）：
   * ① 先剔除 _recent[key] 里最近 n 句用过的文本；
   * ② tag 匹配且没用过的优先，其次全集里没用过的；
   * ③ 仍为空则整表 Fisher-Yates 洗牌后取（tag 优先），保证永不返回 null；
   * ④ 命中后写回 _recent 并截断到 n。
   * @param {Array} arr 候选：字符串或 {t, tag}
   * @param {string} key 记忆槽（'tiger' / 'rabbit'）
   * @param {number} [n] 记住最近几句，默认 min(FRESH_RECENT_N, arr.length-1)
   * @param {Function} [sig] 取文本签名，默认 _lineText
   * @param {string} [tag] 优先语气；无匹配自动退回全集
   * @returns {*} 命中的候选原样（字符串或对象）
   */
  _pickFresh(arr, key, n, sig = _lineText, tag = "") {
    const list = (arr || []).filter(Boolean);
    if (!list.length) return null;
    if (!this.freshPick) return _pick(list); // ← 回滚点：无记忆随机，等价改动前
    const recent = this._recent[key] || (this._recent[key] = []);
    const tagged = tag ? list.filter((it) => _lineTag(it) === tag) : [];
    const effective = tagged.length ? tagged : list;
    // 记忆窗口取有效候选数-1：同一语气/同一池内整池走完前不复读，池子够大时 20 轮不复读；
    // 显式传入 n 时仍以 n 为准。语气池走完只在语气池内重洗并避开上一句，不退回无语气全集。
    const want = Number.isFinite(n) ? n : Math.max(0, effective.length - 1);
    const cap = Math.max(0, Math.min(want, Math.max(0, effective.length - 1)));
    const fresh = (src) => src.filter((it) => !recent.includes(sig(it)));
    let pool = tagged.length ? fresh(tagged) : [];
    if (!pool.length && tagged.length) {
      const last = recent[recent.length - 1];
      const alt = tagged.filter((it) => sig(it) !== last);
      pool = _shuffled(alt.length ? alt : tagged);
    }
    if (!pool.length) pool = fresh(list);
    if (!pool.length) {
      const last = recent[recent.length - 1];
      const alt = list.filter((it) => sig(it) !== last);
      pool = _shuffled(alt.length ? alt : list);
    }
    const hit = pool[Math.floor(Math.random() * pool.length)];
    const text = sig(hit);
    if (cap > 0 && recent.includes(text)) this._repeatHits++; // 验收指标：应恒为 0
    recent.push(text);
    while (recent.length > cap) recent.shift();
    this._publishStats();
    return hit;
  }

  /** 此刻母女距离 → 台词语气：远=隔空喊话，近=贴耳亲昵，中距=中性（回滚时恒为 ""） */
  _rangeTag() {
    if (!this.freshPick) return "";
    let d = NaN;
    try { d = this._motherDistance(); } catch (_) { d = NaN; }
    if (!Number.isFinite(d)) return "";
    if (d > SHOUT_DIST) return "shout";
    if (d < WHISPER_DIST) return "whisper";
    return "";
  }

  /** 环境台词候选键：按「此刻」天气 + 时段实时决定优先级，而非构造期固定。 */
  _envKeys(world) {
    const out = [];
    const push = (k) => { if (k && ENV_LINES_V2[k] && !out.includes(k)) out.push(k); };
    const w = String(world?.weather ?? "");
    const hour = Number(world?.hour);
    const night = !!world?.night || (Number.isFinite(hour) && (hour < 6 || hour >= 19));
    if (night) push("night");
    push(w);
    if (out.length < 2) push(night ? "clear" : (w === "cloudy" ? "clear" : "cloudy"));
    if (!out.length) push("clear");
    return out;
  }

  /** 环境台词候选池（多句 + 可选 tag）；freshPick=false 时返回旧 ENV_LINES 单句。 */
  _envPool(world, who) {
    if (!this.freshPick) {
      const key = world?.night ? "night" : world?.weather;
      const line = ENV_LINES[key]?.[who];
      return line ? [line] : [];
    }
    const out = [];
    for (const k of this._envKeys(world)) {
      for (const v of (ENV_LINES_V2[k] || [])) {
        const side = v?.[who];
        if (side) out.push(side);
      }
    }
    return out;
  }

  /** 把去重/距离调制状态写进 <html> dataset，供事件志与验收统计读取。 */
  _publishStats() {
    const d = document.documentElement;
    d.dataset.dialogFreshPick = this.freshPick ? "1" : "0";
    d.dataset.dialogRange = this._range || "mid";
    d.dataset.dialogRepeatHits = String(this._repeatHits);
    d.dataset.dialogRecent = [...(this._recent.tiger || []), ...(this._recent.rabbit || [])].join("｜");
    d.dataset.dialogLog = this._lineLog.slice(-24)
      .map((l) => `${l.who}:${l.range || "mid"}:${l.text}`).join("｜");
  }

  /** 每帧：气泡跟随 + 身体驱动 + 会话推进；触发权属于虎/兔智能体的 dialog 意图。 */
  update(dt, camera) {
    this._place(camera);
    // 对话驱动身体：停步 / 视线交汇 / 耳尾次级弹簧（bodyFx=false 时内部直接 return）
    this._poseBody(dt);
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
      // 句尾淡出中：淡完（300ms）才推进下一句，避免气泡硬切
      if (this._convo.fading) {
        this._convo.fadeLeft -= dt;
        if (this._convo.fadeLeft <= 0) { this._convo.fading = false; this._nextLine(); }
        return;
      }
      this._convo.left -= dt;
      if (this._convo.left <= 0) {
        if (this.bodyFx) this._beginFade();
        else this._nextLine();
      }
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
      return;
    }
    const d = this._motherDistance();
    if (d > this._startDistance()) return;
    const tigerIntent = this.tiger.mind?.consume("dialog");
    const rabbitIntent = this.rabbit.mind?.consume("dialog");
    if (!tigerIntent && !rabbitIntent && !afterHunt) return;
    let initiator;
    let scene = null;
    if (afterHunt) {
      // 献获后：斑阑先开口献宝
      initiator = "tiger";
      scene = { reason: "after-hunt", context: afterHunt.context || "斑阑刚刚捕到猎物献给妈妈" };
      this.tiger._afterHuntDialog = null;
    } else {
      initiator = tigerIntent && rabbitIntent
        ? (this._preferRabbit ? "rabbit" : "tiger")
        : (rabbitIntent ? "rabbit" : "tiger");
      this._preferRabbit = !this._preferRabbit;
    }
    document.documentElement.dataset.lastDialogReason = scene?.reason || "proximity";
    this._start(initiator, scene);
  }

  async _start(initiator = "tiger", scene = null) {
    if (this._starting || this._convo || !this._running) return;
    this._starting = true;
    document.documentElement.dataset.dialogTrigger = "agent-qwen4";
    document.documentElement.dataset.lastDialogInitiator = initiator;
    document.documentElement.dataset.lastDialogAt = String(Date.now());
    try {
      const lines = [];
      const turnHistory = [];
      // 本轮语气：献获后 = event；否则按此刻母女距离定 shout / whisper / 中性
      this._range = scene?.reason === "after-hunt" ? "event" : this._rangeTag();
      this._publishStats();
      let who = initiator === "rabbit" ? "rabbit" : "tiger";
      for (let i = 0; i < AGENT_TURNS; i++) {
        if (!this._running) break;
        const text = await this._generateTurn(who, turnHistory, i, initiator, scene);
        let clean = sanitizeDialogueText(text);
        // LLM 句也受近期记忆约束：命中该说话方最近用过的台词就改走去重回落，避免智能体复读
        if (this.freshPick && clean && (this._recent[who] || []).includes(clean)) clean = "";
        if (!clean) clean = this._fallbackLine(who, i, initiator, turnHistory, scene);
        else {
          const rec = this._recent[who] || (this._recent[who] = []);
          rec.push(clean);
          while (rec.length > 12) rec.shift();
          this._publishStats();
        }
        lines.push({ who, text: clean, tag: this._range || "" });
        turnHistory.push({ who, text: clean });
        who = who === "tiger" ? "rabbit" : "tiger";
      }
      if (!this._running) {
        // 生成期间被暂停：献获后对话重新排队，等用户再点开始
        if (scene?.reason === "after-hunt" && !this.tiger._afterHuntDialog) this.tiger._afterHuntDialog = scene;
        return;
      }
      if (!lines.length) return;
      // 写入共享近期历史，供下一轮两侧智能体延续语境
      this._sharedHistory = [...this._sharedHistory, ...turnHistory].slice(-12);
      this._convo = { lines, i: 0, left: 0, initiator };
      this._playLine();
    } finally {
      this._starting = false;
    }
  }

  /**
   * 回落台词：去重 + 距离/天气/事件调制。
   * 所有出口统一走 _pickFresh（带最近记忆），并按 _rangeTag() 过滤语气；
   * 语气无匹配时 _pickFresh 自动退回全集，不会出现空候选。
   */
  _fallbackLine(who, turnIndex, initiator, turnHistory, scene = null) {
    if (!this.freshPick) return this._fallbackLineLegacy(who, turnIndex, initiator, turnHistory, scene);
    // 献获后首句恒为献宝台词（保留旧行为）
    if (scene?.reason === "after-hunt" && turnIndex === 0 && who === "tiger") {
      return `妈妈，你看，我抓到${scene?.prey || "猎物"}啦，送给你！`;
    }
    const afterHunt = scene?.reason === "after-hunt";
    const tag = afterHunt ? "event" : this._rangeTag();
    this._range = tag;
    let pair = null;
    const getPair = () => {
      if (!pair) pair = this._pickFresh(DIALOGUES, who, undefined, (p) => (who === "tiger" ? p.ask : p.reply));
      return pair;
    };
    // ① 环境句：按此刻天气+时段实时取多候选，再叠一层与天气无关的距离语气池
    const world = this.worldContext?.();
    if (world && turnIndex < 2 && !afterHunt) {
      const pool = this._envPool(world, who);
      if (tag && RANGE_LINES[tag]?.[who]) {
        for (const s of RANGE_LINES[tag][who]) pool.push({ t: s, tag });
      }
      const hit = this._pickFresh(pool, who, undefined, _lineText, tag);
      if (hit) return _lineText(hit);
    }
    // ② 内置问答 / 跟随池：同样走去重与语气过滤
    if (who === "tiger") {
      if (turnIndex === 0 && initiator === "tiger") return getPair().ask;
      if (turnHistory.length) return this._pickFresh(DAUGHTER_FOLLOWS, who, undefined, _lineText, tag) || "妈妈。";
      return getPair().ask;
    }
    if (turnIndex === 0 && initiator === "rabbit") {
      return this._pickFresh(MOTHER_OPENINGS, who, undefined, _lineText, tag) || "虎虎。";
    }
    if (turnHistory.length && turnHistory[0]?.who === "tiger") {
      const p = getPair();
      if (turnHistory[0].text === p.ask) return p.reply;
    }
    return this._pickFresh(MOTHER_FOLLOWS, who, undefined, _lineText, tag) || "妈妈在呢。";
  }

  /** 旧回落分支（freshPick=false 时逐字复用）：无记忆随机 + 构造期固定环境句。 */
  _fallbackLineLegacy(who, turnIndex, initiator, turnHistory, scene = null) {
    if (scene?.reason === "after-hunt" && turnIndex === 0 && who === "tiger") return `妈妈，你看，我抓到${scene?.prey || "猎物"}啦，送给你！`;
    // 模型不可用时的回落台词也随环境
    const world = this.worldContext?.();
    if (world && turnIndex < 2 && scene?.reason !== "after-hunt") {
      const key = world.night ? "night" : world.weather;
      const line = ENV_LINES[key]?.[who];
      if (line) return line;
    }
    const pair = _pick(DIALOGUES);
    if (who === "tiger") {
      if (turnIndex === 0 && initiator === "tiger") return pair.ask;
      if (turnHistory.length) return _pick(DAUGHTER_FOLLOWS);
      return pair.ask;
    }
    if (turnIndex === 0 && initiator === "rabbit") return _pick(MOTHER_OPENINGS);
    if (turnHistory.length && turnHistory[0]?.who === "tiger") {
      const ask = turnHistory[0].text;
      return ask === pair.ask ? pair.reply : _pick(MOTHER_FOLLOWS);
    }
    return _pick(MOTHER_FOLLOWS);
  }

  async _generateTurn(who, turnHistory, turnIndex, initiator, scene = null) {
    const agent = who === "tiger" ? this.tiger : this.rabbit;
    const system = who === "tiger"
      ? (
        "你是名叫斑阑的小老虎女儿，也是画中本地智能体（本机 Glimmer-1.5）。" +
        "对方是你亲爱的雪兔母亲。用中文口语说一两句，天真亲昵，不要书面腔。" +
        "你们正在互相语音交谈；只输出你说出口的话。"
      )
      : (
        "你是雪兔母亲，也是画中本地智能体（本机 Glimmer-1.5）。" +
        "女儿斑阑是一只小老虎（女孩）。用中文口语说一两句关心或叮嘱，温柔溺爱，不要书面腔。禁止叫儿子。" +
        "你们正在互相语音交谈；只输出你说出口的话。"
      );

    const recent = [...this._sharedHistory.slice(-6), ...turnHistory]
      .map((line) => `${line.who === "tiger" ? "斑阑" : "妈妈"}：${line.text}`)
      .join("\n");

    let user;
    if (scene?.reason === "after-hunt") {
      const ctx = scene.context || "斑阑刚刚捕到猎物献给妈妈";
      if (!turnHistory.length) {
        // 虎视角：她亲眼看到的猎捕经过
        user = scene.tigerView
          ? `情景：${ctx}。${scene.tigerView}。`
          : `情景：${ctx}。你刚刚把捕到的猎物放到妈妈面前献给她，请主动开口，把这份猎物送给妈妈，语气得意又亲昵。`;
      } else if (turnHistory.length === 1 && who === "rabbit") {
        // 妈妈视角：她远远看到的那一幕
        user = scene.motherView
          ? `情景：${ctx}。女儿刚才说：「${turnHistory[0].text}」\n${scene.motherView}。`
          : `情景：${ctx}。女儿刚才说：「${turnHistory[0].text}」\n请回应她献上的这份猎物，夸夸她或关心她。`;
      } else {
        const last = turnHistory[turnHistory.length - 1];
        user = `情景：${ctx}。对方刚才说：「${last.text}」\n请接着用一两句口语回应。`;
      }
    } else if (!turnHistory.length) {
      // 首句说话者恒为 initiator
      user = who === "tiger"
        ? "你蹦到妈妈身边，主动开口说话。"
        : "女儿来到你身边，请主动开口关心她。";
    } else {
      const last = turnHistory[turnHistory.length - 1];
      user = `对方刚才说：「${last.text}」\n请接着用一两句口语回应。`;
    }
    if (recent) {
      user = `近期你们的对话：\n${recent}\n\n${user}`;
    }
    // Interactive Engine 供给的世界语境：台词须联系此刻的环境
    const world = this.worldContext?.();
    if (world?.text) {
      user = `【画中此刻】${world.text}` +
        (world.recent?.length ? `\n【刚发生的事】${world.recent.join("；")}` : "") +
        "\n（说话时自然带到眼前的时辰、天气，或身边的竹、芦苇、鱼、锦鸡中的一两样，像亲眼看到的那样说；不要逐条复述，不要报数字。）\n\n" + user;
    }

    return await this._agentLine(agent, system, user);
  }

  _nextLine() {
    this._hideAll();
    this._convo.i++;
    if (this._convo.i >= this._convo.lines.length) {
      this._convo = null;
      this._cd = this.cfg.interval ?? 26;
      this._publishStats();
      return;
    }
    // 生成期间母女可能已走远/走近：未带 tag 的句子按此刻距离补标，事件志才统计得准
    const cur = this._convo.lines[this._convo.i];
    if (cur && !cur.tag) { cur.tag = this._rangeTag(); this._range = cur.tag; }
    this._playLine();
  }

  _playLine() {
    const line = this._convo.lines[this._convo.i];
    const text = sanitizeDialogueText(line.text) || (line.who === "tiger" ? "妈妈。" : "妈妈在呢。");
    line.text = text;
    const dur = THREE.MathUtils.clamp(1.6 + text.length * 0.14, 2.5, 6.5);
    // 气泡弹出（scale .86→1 + opacity 0→1，200ms ease-out）；bodyFx=false 时退回旧硬切
    this._bubbleIn(this._bubbles[line.who], text);
    // 对话驱动身体：本句起始给耳/尾/须一次冲量，并向双方智能体发 speak/listen 协作钩子
    this._impulse(line.who, IMPULSE);
    this._mindCue(line.who, dur + 0.6);
    // 事件志：供验收统计「连续 N 轮无复读」与「远/近语气切换」
    this._lineLog.push({ t: Date.now(), who: line.who, text, range: line.tag || this._range || "mid" });
    if (this._lineLog.length > 64) this._lineLog.splice(0, this._lineLog.length - 64);
    this._publishStats();
    this._speak(text, line.who);
    this._convo.left = dur;
  }

  _hideAll() {
    for (const el of Object.values(this._bubbles)) {
      if (!el) continue;
      el.classList.remove("show");
      const span = el.firstElementChild;
      if (span && span.tagName === "SPAN" && span.classList.contains("bubble-line")) {
        span.style.transition = "none";
        span.style.opacity = "";
        span.style.transform = "";
      }
    }
  }

  // ==================== 对话驱动身体（plants-dialog-7）====================
  // 回滚总开关：config.dialog.bodyFx = false（或 BODY_FX_DEFAULT = false）。
  // 关掉后：_poseBody 立即 return（骨骼与位移一律不动），气泡退回 classList 硬切，
  //         句尾不等淡出，mind 协作钩子不发 —— 等价于改动前。

  /** 气泡弹出：内层 span 做 scale(.86)→1 + opacity 0→1（200ms ease-out）。 */
  _bubbleIn(el, text) {
    if (!el) return;
    if (!this.bodyFx) { el.textContent = text; el.classList.add("show"); return; }
    let span = el.firstElementChild;
    if (!span || span.tagName !== "SPAN" || !span.classList.contains("bubble-line")) {
      el.textContent = "";
      span = document.createElement("span");
      span.className = "bubble-line";
      el.appendChild(span);
    }
    span.textContent = text;
    el.classList.add("show");
    span.style.transition = "none";
    span.style.opacity = "0";
    span.style.transform = "scale(.86) translateY(6px)";
    void span.offsetWidth; // 强制回流：先落实起始态，再过渡到结束态
    span.style.transition = `opacity ${BUBBLE_IN_MS}ms ease-out, transform ${BUBBLE_IN_MS}ms ease-out`;
    span.style.opacity = "1";
    span.style.transform = "scale(1) translateY(0)";
  }

  /** 句尾淡出：300ms 内 opacity 1→0 + scale(.94)；外层 .show 保留到淡完由 _hideAll 收。 */
  _bubbleOut(el) {
    if (!el) return;
    const span = el.firstElementChild;
    if (!this.bodyFx || !span || span.tagName !== "SPAN" || !span.classList.contains("bubble-line")) {
      el.classList.remove("show");
      return;
    }
    span.style.transition = `opacity ${BUBBLE_OUT_MS}ms ease-in, transform ${BUBBLE_OUT_MS}ms ease-in`;
    span.style.opacity = "0";
    span.style.transform = "scale(.94) translateY(-4px)";
  }

  /** 本句时长用尽 → 先淡出气泡，淡完再由 update 推进下一句（避免硬切）。 */
  _beginFade() {
    if (!this._convo) return;
    const line = this._convo.lines[this._convo.i];
    this._convo.fading = true;
    this._convo.fadeLeft = BUBBLE_OUT_MS / 1000;
    this._bubbleOut(this._bubbles[line?.who]);
  }

  /** 每帧身体驱动入口：停步 → 视线交汇 → 耳/尾/须弹簧。bodyFx=false 时什么都不做。 */
  _poseBody(dt) {
    if (!this.bodyFx) return;
    const d = Math.min(Math.max(Number(dt) || 0, 0), 0.05);
    if (d <= 0) return;
    this._speechEnvStep(d);
    const want = this._convo ? 1 : 0;
    this._poseW += (want - this._poseW) * (1 - Math.pow(0.02, d)); // ≈0.26s 淡入淡出
    const hold = this._poseW * HOLD_MAX;
    this._holdStep("tiger", d, hold);
    this._holdStep("rabbit", d, hold);
    const rigs = this._rigsOf();
    this._gazeStep(d, rigs);
    this._springStep(d, rigs);
  }

  /** 合成语音包络：朗读中按音节率起伏，停嘴后指数衰减到 0（驱动耳尾持续激励）。 */
  _speechEnvStep(d) {
    this._envT += d;
    const t = this._envT;
    const active = !!this._audioPlaying && !!this._convo;
    const syl = 0.42 + 0.58 * Math.abs(Math.sin(t * 5.7)) * (0.55 + 0.45 * Math.sin(t * 2.1 + 0.7));
    const target = active ? Math.min(1, Math.max(0, syl)) : 0;
    this._env += (target - this._env) * (1 - Math.pow(0.0008, d));
  }

  /**
   * 停步：抵消本帧水平位移的一部分。只改 group.position 的增量、不写任何绝对锚点，
   * 因此会话结束权重归零时不会突跳；探不到位移（传送）就跳过，绝不误伤。
   */
  _holdStep(who, d, hold) {
    const st = this._hold[who];
    const agent = who === "tiger" ? this.tiger : this.rabbit;
    const p = agent?.group?.position;
    if (!st || !p) return;
    if (st.init && hold > 0.001) {
      const dx = p.x - st.x, dz = p.z - st.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1e-6 && dist < HOLD_TELEPORT) { p.x -= dx * hold; p.z -= dz * hold; }
    }
    st.x = p.x; st.z = p.z; st.init = true;
  }

  /**
   * 视线交汇：把头部骨骼的「世界偏航」平滑设到对方方向（slerp 0.08/帧，非 snap），
   * 俯仰/滚转保留生物自身姿态。正面朝向（+Z / −Z）由 _faceSign 运行时标定，
   * 标定不出来就不转头 —— 宁可不转，也不能转反 180°。
   */
  _gazeStep(d, rigs) {
    const w = this._poseW;
    for (const who of ["tiger", "rabbit"]) {
      const head = rigs?.[who]?.head;
      if (!head || !head.rotation) continue;
      const st = this._gaze[who] || (this._gaze[who] = { yaw: null, restY: null, restZ: null });
      // 首次写入前采样自然静止局部 y/z（外部动画只写 x，y/z 即静止值，通常为 0）
      if (!Number.isFinite(st.restY) || !Number.isFinite(st.restZ)) {
        st.restY = head.rotation.y;
        st.restZ = head.rotation.z;
      }
      const k = 1 - Math.pow(1 - GAZE_SLERP, d * 60);
      // 淡出结束 / 开关关闭：平滑归回自然 y/z（保留外部每帧写的 x），不再 continue 跳过
      if (!this.gazeNatural || w < 0.01) {
        head.rotation.y += (st.restY - head.rotation.y) * k;
        head.rotation.z += (st.restZ - head.rotation.z) * k;
        if (Math.abs(head.rotation.y - st.restY) < 1e-4 && Math.abs(head.rotation.z - st.restZ) < 1e-4) {
          head.rotation.y = st.restY;
          head.rotation.z = st.restZ;
        }
        st.yaw = null;
        continue;
      }
      const oHead = rigs?.[who === "tiger" ? "rabbit" : "tiger"]?.head;
      const agent = who === "tiger" ? this.tiger : this.rabbit;
      if (!oHead || !agent?.group) continue;
      const sign = this._faceSign(who, agent, head, d);
      if (!sign) continue;
      const parent = head.parent;
      if (!parent) continue;
      // 自然正前方：局部 y/z 取静止值、保留当前 x，换算世界朝向 —— 不从上一帧被扭过的 quaternion 叠算
      parent.getWorldQuaternion(_pq);
      _euler.set(head.rotation.x, st.restY, st.restZ, head.rotation.order || "XYZ");
      _nq.setFromEuler(_euler);
      _wq.copy(_pq).multiply(_nq);
      _fwd.set(0, 0, sign).applyQuaternion(_wq);
      _fwd.y = 0;
      if (_fwd.lengthSq() < 1e-8) continue;
      _fwd.normalize();
      const naturalYaw = Math.atan2(sign * _fwd.x, sign * _fwd.z);
      head.getWorldPosition(_hp);
      oHead.getWorldPosition(_tp);
      const dx = _tp.x - _hp.x, dz = _tp.z - _hp.z;
      if (dx * dx + dz * dz < 1e-6) continue;
      const wantYaw = Math.atan2(sign * dx, sign * dz);
      // 相对身体正前方的偏航，钳制到猫科自然范围 ±55°
      let rel = _wrapPi(wantYaw - naturalYaw);
      rel = Math.max(-GAZE_MAX_YAW, Math.min(GAZE_MAX_YAW, rel));
      if (st.yaw === null || !Number.isFinite(st.yaw)) st.yaw = 0; // 从自然正前方起步，不继承扭曲姿态
      st.yaw += _wrapPi(rel - st.yaw) * k;
      // 从自然朝向按 w 混合到目标（w>=0.999 直接取目标），只写 y/z，绝不碰 x
      if (w >= 0.999) {
        head.rotation.y = st.restY + st.yaw;
        head.rotation.z = st.restZ;
      } else {
        head.rotation.y = st.restY + st.yaw * w;
        head.rotation.z += (st.restZ - head.rotation.z) * k;
      }
    }
  }

  /**
   * 标定模型正面是局部 +Z 还是 −Z：用「水平运动方向」与「头部前向」的夹角投票。
   * 对话进行中不采样（避免自反馈）；票不够就不出符号，调用方据此跳过转头。
   * 也可用 config.dialog.faceSign = 1 / -1 直接强制。
   */
  _faceSign(who, agent, head, d) {
    const st = this._face[who];
    if (!st) return 0;
    if (st.sign) return st.sign;
    const forced = Number(this.cfg.faceSign);
    if (forced === 1 || forced === -1) { st.sign = forced; return forced; }
    if (this._poseW > 0.05) return 0;
    const p = agent?.group?.position;
    if (!p) return 0;
    const dx = p.x - st.x, dz = p.z - st.z;
    st.x = p.x; st.z = p.z;
    if (!st.init) { st.init = true; return 0; }
    const dist = Math.hypot(dx, dz);
    if (!(dist > 0.004)) return 0;                 // 几乎没动，不采样
    head.getWorldQuaternion(_wq);
    _fwd.set(0, 0, 1).applyQuaternion(_wq);
    _fwd.y = 0;
    if (_fwd.lengthSq() < 1e-8) return 0;
    _fwd.normalize();
    const dot = (_fwd.x * dx + _fwd.z * dz) / dist;
    st.sumZ += 1 - dot;                            // 前向=+Z 时的累计误差
    st.sumN += 1 + dot;                            // 前向=−Z 时的累计误差
    st.n++;
    if (st.n >= 8) {
      if (st.sumZ + 0.30 < st.sumN) st.sign = 1;
      else if (st.sumN + 0.30 < st.sumZ) st.sign = -1;
      else if (st.n >= 48) st.sign = st.sumZ <= st.sumN ? 1 : -1;
    }
    return st.sign || 0;
  }

  /** 耳/尾/须角弹簧积分 + 叠加：k=40、c=6，语音包络持续激励 + 环境微风底噪。 */
  _springStep(d, rigs) {
    const t = this._envT;
    for (const who of ["tiger", "rabbit"]) {
      const list = rigs?.[who]?.sec;
      if (!list) continue;
      for (const s of list) {
        const o = s.obj;
        if (!o) continue;
        // 基准姿态：上一帧的叠加若未被生物覆盖 → 回到静止参考；否则以生物当前姿态为基准
        let base;
        if (s.applied && _qclose(o.quaternion, s.lastQ)) base = s.restQ;
        else { base = o.quaternion; s.restQ.copy(base); }
        const drive = this._env * s.gain * Math.sin(t * s.freq + s.phase) * DRIVE
          + 0.22 * s.gain * Math.sin(t * 0.9 + s.phase * 1.7);   // 环境微风底噪
        s.v += (-SPRING_K * s.a - SPRING_C * s.v + drive) * d;
        s.a += s.v * d;
        if (s.a > SPRING_AMP) { s.a = SPRING_AMP; s.v *= -0.25; }
        else if (s.a < -SPRING_AMP) { s.a = -SPRING_AMP; s.v *= -0.25; }
        _sq.setFromAxisAngle(s.axis, s.a);
        s.lastQ.copy(base).multiply(_sq);
        o.quaternion.copy(s.lastQ);
        s.applied = true;
      }
    }
  }

  /** 每句起始：给该说话方的耳/尾/须一次角速度冲量（耳朵随开口「抖一下」）。 */
  _impulse(who, mag) {
    if (!this.bodyFx) return;
    const list = this._rigsOf()?.[who]?.sec;
    if (!list) return;
    for (const s of list) s.v += mag * s.gain * (0.75 + 0.5 * Math.random());
  }

  /**
   * 协作钩子：向说话方发 speak、向对方发 listen（低优先级通道，dur 到期自动释放）。
   * mind 若未提供 inject 通道则为 no-op；身体效果由本模块的 _poseBody 独立保证。
   */
  _mindCue(who, dur) {
    if (!this.bodyFx) return;
    const speaker = who === "tiger" ? this.tiger : this.rabbit;
    const listener = who === "tiger" ? this.rabbit : this.tiger;
    try {
      speaker?.mind?.inject?.("speak", { target: listener, dur, channel: "dialog", priority: "low" });
      listener?.mind?.inject?.("listen", { target: speaker, dur, channel: "dialog", priority: "low" });
    } catch (_) { /* mind 无此通道：忽略，身体驱动仍由 _poseBody 承担 */ }
  }

  /** 骨骼懒发现 + 缓存；Head 缺失时每秒重试一次（实体可能晚于对话系统构建）。 */
  _rigsOf() {
    const now = performance.now();
    const need = !this._rigs || (now - this._rigAt > 1000
      && (!this._rigs.tiger?.head || !this._rigs.rabbit?.head));
    if (need) {
      this._rigs = { tiger: this._collectRig(this.tiger), rabbit: this._collectRig(this.rabbit) };
      this._rigAt = now;
    }
    return this._rigs;
  }

  /** 从 boneMap 与实体子树里挑出 Head / 耳 / 尾 / 须，名字匹配不到就跳过（不猜）。 */
  _collectRig(agent) {
    const rig = { head: null, sec: [] };
    if (!agent) return rig;
    const seen = new Set();
    const take = (name, obj) => {
      if (!obj || obj.isObject3D !== true || seen.has(obj.uuid)) return;
      const n = String(name ?? obj.name ?? "");
      if (!n) return;
      const l = n.toLowerCase();
      if (!rig.head && /head|skull/.test(l) && !/ear|jaw|snout|muzzle|nose|eye|cheek|horn|antler/.test(l)) {
        seen.add(obj.uuid); rig.head = obj; return;
      }
      let kind = "";
      if (/ear/.test(l)) kind = "ear";
      else if (/tail/.test(l)) kind = "tail";
      else if (/whisk|vibriss|beard|moustach|brow/.test(l)) kind = "whisker";
      if (!kind) return;
      seen.add(obj.uuid);
      rig.sec.push(this._mkSpring(obj, kind));
    };
    const bm = agent.entity?.boneMap;
    if (bm) {
      const entries = bm instanceof Map ? [...bm.entries()]
        : (typeof bm === "object" ? Object.entries(bm) : []);
      for (const [k, v] of entries) take(k, v);
    }
    const root = agent.entity?.root || agent.entity?.group || agent.entity?.model || agent.group;
    if (root && typeof root.traverse === "function") root.traverse((o) => take(o?.name, o));
    return rig;
  }

  /** 建一根角弹簧：耳=俯仰+外.roll，尾=摆尾+俯仰，须=roll；轴与增益按种类定死。 */
  _mkSpring(obj, kind) {
    const spec = {
      ear: { gain: 1.00, freq: 9.1, axis: [1, 0, 0.35] },
      tail: { gain: 0.72, freq: 6.3, axis: [0.3, 1, 0.2] },
      whisker: { gain: 0.45, freq: 11.7, axis: [0.25, 0.15, 1] },
    }[kind] || { gain: 0.5, freq: 8.0, axis: [1, 0, 0] };
    const axis = new THREE.Vector3(spec.axis[0], spec.axis[1], spec.axis[2]);
    if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0);
    axis.normalize();
    return {
      obj, kind, axis,
      gain: spec.gain, freq: spec.freq,
      phase: Math.random() * Math.PI * 2,
      a: 0, v: 0,
      restQ: obj.quaternion.clone(),
      lastQ: obj.quaternion.clone(),
      applied: false,
    };
  }

  /** 每个生物用自己的 AgentMind 调统一本地模型；失败返回 null，由调用方回落脚本。 */
  async _agentLine(agent, system, user) {
    const raw = await agent?.mind?.chat([
      { role: "system", content: system +
        "最终只输出角色真正说出口的台词，不得使用圆括号、方括号或任何括号补充动作和语气。" +
        "涉及母亲称谓时只能说‘妈妈’，禁止使用‘娘亲’‘娘’‘母亲’‘妈咪’等同义称呼。" },
      { role: "user", content: user },
    ], { maxTokens: 1200, temperature: 0.8 });
    return sanitizeDialogueText(raw) || null;
  }

  /** 停止当前朗读（Edge TTS 音频 + 浏览器回落 + 进行中的合成请求）。 */
  _stopSpeech() {
    this._speakToken++;
    if (this._ttsAbort) { try { this._ttsAbort.abort(); } catch (_) {} this._ttsAbort = null; }
    if (this._audio) {
      try { this._audio.pause(); } catch (_) {}
      this._audio.onended = null;
      this._audio.onerror = null;
      this._audio = null;
    }
    if (this._audioUrl) { URL.revokeObjectURL(this._audioUrl); this._audioUrl = null; }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    this._audioPlaying = false;
  }

  _finishSpeech(token) {
    if (token !== this._speakToken) return;
    this._audioPlaying = false;
    // 读完后留一点停顿再进入下一句
    if (this._convo) this._convo.left = Math.min(this._convo.left, 0.7);
  }

  /**
   * 语音朗读：优先 Microsoft Edge TTS 神经语音（同源 POST /api/tts，返回 MP3）；
   * 失败时回落浏览器 speechSynthesis 中文女声。
   */
  async _speak(text, who) {
    if (!this._running) return;
    const spoken = sanitizeDialogueText(text);
    if (!spoken) return;
    this._stopSpeech();
    const token = this._speakToken;
    this._audioPlaying = true;
    const tts = this.cfg.tts ?? {};
    if ((tts.engine ?? "edge-tts") === "edge-tts") {
      try {
        const voice = who === "rabbit"
          ? (tts.motherVoice || "zh-CN-XiaoxiaoNeural")
          : (tts.daughterVoice || "zh-CN-XiaoyiNeural");
        const ctrl = new AbortController();
        this._ttsAbort = ctrl;
        const resp = await fetch(tts.endpoint || "/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: spoken, who, voice }),
          signal: ctrl.signal,
        });
        if (!resp.ok) throw new Error(`tts http ${resp.status}`);
        const blob = await resp.blob();
        if (token !== this._speakToken) return;
        if (!this._running) { this._audioPlaying = false; return; }
        this._ttsAbort = null;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        const rc = (who === "rabbit" ? this.cfg.mother : this.cfg.daughter) ?? {};
        audio.volume = rc.voiceVolume ?? 0.9;
        this._audio = audio;
        this._audioUrl = url;
        audio.onended = () => this._finishSpeech(token);
        audio.onerror = () => this._finishSpeech(token);
        await audio.play();
        document.documentElement.dataset.lastTtsEngine = "edge-tts";
        document.documentElement.dataset.lastTtsVoice = voice;
        return;
      } catch (e) {
        if (token !== this._speakToken) return;
        console.warn("[dialog] Edge TTS 不可用，回落浏览器语音：", e);
      }
    }
    this._speakBrowser(spoken, who, token);
  }

  /** 回落：浏览器 Web Speech API；母女尽量用不同中文系统嗓音 + 不同音高。 */
  _speakBrowser(spoken, who, token) {
    if (!("speechSynthesis" in window) || !this._running) { this._finishSpeech(token); return; }
    const rc = (who === "rabbit" ? this.cfg.mother : this.cfg.daughter) ?? {};
    const u = new SpeechSynthesisUtterance(spoken);
    u.lang = "zh-CN";
    const v = this._pickVoice(who, rc.voiceName);
    if (v) u.voice = v;
    u.rate = rc.voiceRate ?? (who === "tiger" ? 1.05 : 0.98);
    u.pitch = rc.voicePitch ?? (who === "rabbit" ? 1.22 : 1.02);
    u.volume = rc.voiceVolume ?? 0.9;
    u.onend = () => this._finishSpeech(token);
    u.onerror = () => this._finishSpeech(token);
    document.documentElement.dataset.lastTtsEngine = "speechSynthesis";
    speechSynthesis.speak(u);
  }

  _pickVoice(who, voiceName) {
    const vs = speechSynthesis.getVoices();
    if (!vs.length) return null;
    const name = (voiceName ?? "auto").trim();
    if (name && name !== "auto") {
      const hit = vs.find((v) => v.name === name) ?? vs.find((v) => v.name.includes(name));
      if (hit) return hit;
    }
    if (this._voiceCache[who]) return this._voiceCache[who];
    const zh = vs.filter((v) => v.lang.toLowerCase().startsWith("zh"));
    if (!zh.length) return null;

    // 尽量给虎/兔分配两把不同的中文女声
    const score = (v) => {
      const n = v.name.toLowerCase();
      let s = 0;
      if (/xiaoxiao|xiaoyi|yaoyao|tingting|ting-ting|meijia|mei-jia|sinji|huihui|female|女|tingting|li-mu|liyue/.test(n)) s += 3;
      if (/zh-cn|china|chinese/.test(v.lang.toLowerCase() + " " + n)) s += 1;
      return s;
    };
    const ranked = [...zh].sort((a, b) => score(b) - score(a));
    let tigerVoice = ranked[0] || null;
    let rabbitVoice = ranked.find((v) => v !== tigerVoice) || ranked[0] || null;
    // 偏好：兔用更“柔”的名字（xiao、yao、mei），虎用另一把
    const soft = ranked.find((v) => /xiao|yao|mei|ting|hui|sinji/i.test(v.name));
    const other = ranked.find((v) => v !== soft);
    if (soft && other) {
      rabbitVoice = soft;
      tigerVoice = other;
    }
    this._voiceCache.tiger = tigerVoice;
    this._voiceCache.rabbit = rabbitVoice;
    return who === "rabbit" ? rabbitVoice : tigerVoice;
  }

  /** 气泡跟随：世界坐标（头顶）→ 屏幕像素 */
  _place(camera) {
    for (const [who, agent] of [["tiger", this.tiger], ["rabbit", this.rabbit]]) {
      const el = this._bubbles[who];
      if (!el || !el.classList.contains("show")) continue;
      const head = agent.entity.boneMap.get("Head");
      if (!head) continue;
      head.getWorldPosition(_v);
      _v.y += who === "tiger" ? 0.55 : 0.28;
      _v.project(camera);
      el.style.left = `${(_v.x * 0.5 + 0.5) * window.innerWidth}px`;
      el.style.top = `${(-_v.y * 0.5 + 0.5) * window.innerHeight}px`;
    }
  }
}
