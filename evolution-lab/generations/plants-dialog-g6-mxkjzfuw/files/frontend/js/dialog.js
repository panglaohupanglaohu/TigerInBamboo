// 母女对话协调器：开口意图由虎/兔各自的 AgentMind 产生；本模块编排多轮对白与呈现。
// 文本走统一同源 LLM 代理（本地 Qwen4），失败回落内置脚本；语音为 Microsoft Edge TTS 神经语音（同源 /api/tts），失败回落浏览器 speechSynthesis。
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
    const want = Number.isFinite(n) ? n : Math.min(this._recentN, list.length - 1);
    const cap = Math.max(0, Math.min(want, Math.max(0, list.length - 1)));
    const fresh = (src) => src.filter((it) => !recent.includes(sig(it)));
    let pool = tag ? fresh(list.filter((it) => _lineTag(it) === tag)) : [];
    if (!pool.length) pool = fresh(list);
    if (!pool.length) {
      const tagged = tag ? list.filter((it) => _lineTag(it) === tag) : [];
      pool = _shuffled(tagged.length ? tagged : list);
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
        const clean = sanitizeDialogueText(text) || this._fallbackLine(who, i, initiator, turnHistory, scene);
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
        "你是名叫斑阑的小老虎女儿，也是画中本地智能体（本机 Qwen4）。" +
        "对方是你亲爱的雪兔母亲。用中文口语说一两句，天真亲昵，不要书面腔。" +
        "你们正在互相语音交谈；只输出你说出口的话。"
      )
      : (
        "你是雪兔母亲，也是画中本地智能体（本机 Qwen4）。" +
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
    const el = this._bubbles[line.who];
    if (el) {
      el.textContent = text;
      el.classList.add("show");
    }
    // 事件志：供验收统计「连续 N 轮无复读」与「远/近语气切换」
    this._lineLog.push({ t: Date.now(), who: line.who, text, range: line.tag || this._range || "mid" });
    if (this._lineLog.length > 64) this._lineLog.splice(0, this._lineLog.length - 64);
    this._publishStats();
    this._speak(text, line.who);
    this._convo.left = THREE.MathUtils.clamp(1.6 + text.length * 0.14, 2.5, 6.5);
  }

  _hideAll() {
    for (const el of Object.values(this._bubbles)) el?.classList.remove("show");
  }

  /** 每个生物用自己的 AgentMind 调统一本地模型；失败返回 null，由调用方回落脚本。 */
  async _agentLine(agent, system, user) {
    const raw = await agent?.mind?.chat([
      { role: "system", content: system +
        "最终只输出角色真正说出口的台词，不得使用圆括号、方括号或任何括号补充动作和语气。" +
        "涉及母亲称谓时只能说‘妈妈’，禁止使用‘娘亲’‘娘’‘母亲’‘妈咪’等同义称呼。" },
      { role: "user", content: user },
    ], { maxTokens: 120, temperature: 0.8 });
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
