// 配置读写：优先走后端 api/config，离线（file:// 等）回退 localStorage
export const DEFAULT_CONFIG = {
  scene: {
    bambooCount: 90,
    mist: 0.6,
    goldBackground: true,
  },
  weather: {
    temperature: -5,     // 摄氏度：> 0 下雨，<= 0 下雪
    snowfall: 1.0,       // 降水强度
    wind: 0.3,           // 风力（吹偏雨雪、摇动竹子）
    windDirection: 0,    // 风向（度）：0=北(+Z) 90=东(+X)，风往该方向吹
  },
  tiger: {
    speed: 1.0,
    patrolRadius: 1.0,
    stripeContrast: 1.0,
    tailCurl: true,
    furLength: 1.0,      // 皮毛长度倍率（壳层纹理）
    furLayers: 12,       // 皮毛壳层数（越多越厚实，性能开销越大）
    pauseInterval: 16,   // 驻足平均间隔（秒）
    pauseDuration: 2.4,  // 驻足时长（秒）
    tailCurlDistance: 1.75, // 缠竹触发距离（米）
  },
  tigerFamily: {          // 母子虎同框（tiger-family-2）
    enabled: true,
    cubScale: 0.48,       // 幼虎 = 母虎当前 scale.x × 此比例（须 <0.7 才明显更小）
    followDistance: 1.6,  // 依偎距离（米）：紧贴母虎侧后，保证同框
    catchUpDistance: 3.0, // 超过此距离加速追赶
    cubGaitRate: 1.55,    // 幼虎步频倍率：小步快跑
  },
  bamboo: {
    stiffness: 3.0,      // 回正刚度（角速度增益）
    sway: 1.0,           // 风摆幅度倍率
  },
  physics: {
    gravity: -9.82,        // 重力加速度（m/s²）
    solverIterations: 8,   // 物理求解迭代次数
  },
  pheasant: {
    enabled: true,
    count: 5,          // 锦鸡数量（0~6）
    fleeDistance: 6.0,
    returnDistance: 14.0,
    drinkInterval: 25.0,
    perchTime: 4.0,
    alertDistance: 10.0, // 警觉距离（>fleeDistance 时冻结观察）
    runDuration: 1.2,    // 拍翅奔逃时长（秒），之后惊飞
    respawnDelay: 20.0,  // 被获后重生延时（秒）
    escapeDistance: 7.0, // 惊飞逃逸距离（米）：短促抛物线
    escapeArc: 1.6,      // 逃逸抛物线弧高（米）
  },
  hunt: {                // 虎捕食（任意背景音乐播放时开启）
    enabled: true,
    stalkDistance: 30.0,   // 发现猎物距离（超过 30 米正常步行，不狩猎）
    sprintSpeed: 3.0,      // 奔跑速度倍率（15~30m 奔跑逼近，约奔 10m 后起扑）
    pounceDistance: 20.0,  // 跃起距离（奔进 10~25m 窗口后起扑）
    directPounceDistance: 15.0, // 直接跃起距离（15m 内不起步直接扑）
    airCatchProbability: 0.35,  // 锦鸡空中被捕获概率（0~1）
    bulletTimeScale: 0.22,      // 子弹时间倍率（空捕触发）
    bulletTimeDuration: 1.6,    // 子弹时间持续（秒）
    ponderDuration: 2.4,        // 扑空后思量时长（秒）：就地驻留扫视，随后就地重猎
    feedDuration: 6.0,     // 进食时长（秒）
    cooldown: 15.0,        // 捕食间隔（秒）
    sfxVolume: 0.8,        // 虎啸音效音量（0~1）
    catchProbability: 0.6, // 飞扑捕获概率（0~1，与猎物逃跑路线无关）
  },
  rockBamboo: {          // 大山石周边小竹：石竹相依、雪压外倾
    clusters: 5,         // 每组山石周围竹丛数
    perCluster: 8,       // 每丛小竹棵数（密集）
    snowCover: 0.9,      // 枝叶积雪覆盖率（0~1）
    lean: 14,            // 雪压外倾角（度，以山石为中心向外倾斜）
  },
  rabbit: {
    enabled: true,
    speed: 0.7,        // 蹦跳速度
    roamRadius: 6.0,   // 环游半径（米）
  },
  agentLlm: {             // 所有生物智能体共用；供应商密钥只保存在后端
    enabled: true,
    endpoint: "/api/llm/chat",
    model: "qwen4-35b-a3b-local",
  },
  dialog: {
    enabled: true,
    interval: 26,          // 母女对话触发间隔（秒）
    startDistance: 2.0,    // 虎与母亲距离 ≤ 此值（米）才开始母女对话
    tts: {                 // 语音朗读：Microsoft Edge TTS 神经语音（同源 /api/tts）；失败回落浏览器 speechSynthesis
      engine: "edge-tts",
      endpoint: "/api/tts",
      daughterVoice: "zh-CN-XiaoyiNeural",   // 虎（女儿）：活泼女声
      motherVoice: "zh-CN-XiaoxiaoNeural",   // 兔（妈妈）：温暖女声
    },
    daughter: {            // 虎（女儿）：语音与大模型接口单独配置
      voiceName: "auto",   // 嗓音：auto 自动选中文女声
      voiceRate: 1.0,      // 语速
      voicePitch: 1.05,    // 音高（略低嫩）
      voiceVolume: 0.9,    // 音量 0~1
      llmEndpoint: "/api/llm/chat", // 走同源后端代理，浏览器不接触密钥
      llmApiKey: "",
      llmModel: "qwen4-35b-a3b-local",
    },
    mother: {              // 兔（母亲）
      voiceName: "auto",
      voiceRate: 1.0,
      voicePitch: 1.2,     // 音高（偏高柔）
      voiceVolume: 0.9,
      llmEndpoint: "/api/llm/chat",
      llmApiKey: "",
      llmModel: "qwen4-35b-a3b-local",
    },
  },
  sceneEdit: {           // 拟生场景 · 对话编辑（大模型，OpenAI 兼容接口）
    llmEndpoint: "/api/llm/chat", // 与所有智能体共用同源代理
    llmApiKey: "",
    llmModel: "qwen4-35b-a3b-local",
  },
  ecology: {
    // 逻辑接口预留：标记不在此处强行改变捕食状态机，由后续规则查询。
    agentMarks: {
      tiger: { displayName: "斑阑", foodChainLevel: "apex", tags: ["food-chain-apex"] },
      rabbit: { displayName: "母亲", foodChainLevel: "apex", tags: ["food-chain-apex"] },
    },
    relations: [
      { a: "tiger", b: "pheasant", type: "predator-prey", drive: "fear", strength: 0.7,
        note: "锦鸡对虎保持警戒，进入警戒距离即惊飞" },
      { a: "tiger", b: "bamboo", type: "physical", drive: "none", strength: 1.0,
        note: "虎身挤开竹竿，尾巴缠绕竹竿" },
      { a: "pheasant", b: "stream", type: "resource", drive: "thirst", strength: 0.5,
        note: "锦鸡定时到涧水边饮水" },
    ],
  },
  style: {
    inkOutline: false,
    cameraPreset: "panorama",
  },
  plum: {                // 《寒梅归雁图》场景（独立配置页 plum-config.html）
    blossomDensity: 1.0, // 梅花花量倍率
    petalCount: 220,     // 落花瓣数量
    reedClusters: 12,    // 塘岸芦苇丛数
    restGeese: 3,        // 塘边休息大雁数量
    flockGeese: 5,       // 空中归飞雁群数量（含领头雁）
    gooseScale: 2.5,     // 大雁体型倍率
    circuitTime: 38,     // 归飞盘旋时长（秒）
    circuitAlt: 13,      // 盘旋高度（米）
    groundedTime: 42,    // 游水/岸栖时长（秒）
    mist: 0.55,          // 雾气浓度 0~1
    snowfall: 0.35,      // 薄雪强度 0~2（0=无雪）
    wind: 0.25,          // 风力（梅枝轻颤、雪飘）
    windDirection: 0,    // 风向（度）：0=北(+Z) 90=东(+X)
    cameraPreset: "panorama", // 初始机位：panorama/plum/pond/flight/mountains
    rocks: {               // 梅树附近山石（独立石 A/B/C + 护根盘石挪开位）
      solo0: { x: -3.5, z: 14.1, sink: 0, tilt: 0 },
      solo1: { x: -14, z: 19.3, sink: 0.33, tilt: 30 },  // 画面最左侧
      solo2: { x: -2.8, z: 18.5, sink: 0.33, tilt: 30 }, // 梅右前方
      root: { x: -18, z: 10, sink: 0, tilt: 0 },              // 护根盘石（近根者）挪开落点
    },
    bamboo: {              // 梅下小竹
      count: 5,            // 每丛竹数
      lean: 12,            // 最大倾斜角（度，各竿随机不超过此值）
      clumps: [            // 丛位（X/Z，可增减丛数）
        { x: -14, z: 11.5 },
        { x: -4, z: 12.5 },
        { x: -10, z: 13 },
      ],
    },
  },
  // 环境物象 3D：sculpt（默认，SculptSpec 程序化）| pointcloud | mesh | auto
  environmentModel: "sculpt",
  // 生物物象 3D：sculpt（默认）| procedural | mesh
  biologyModel: "sculpt",
  bgm: {
    volume: 0.5,         // 背景音乐音量 0~1
    playlist: [          // 歌单（顺序循环）
      "assets/audio/bgm.mp3",
      "assets/audio/duange_xing.mp3",
    ],
  },
};

const STORAGE_KEY = "living-classical-art-config";

function merge(base, override) {
  const out = JSON.parse(JSON.stringify(base));
  if (!override || typeof override !== "object") return out;
  for (const [k, v] of Object.entries(override)) {
    if (k in out && typeof out[k] === "object" && !Array.isArray(out[k]) && typeof v === "object" && !Array.isArray(v)) {
      out[k] = merge(out[k], v);
    } else if (k in out) {
      out[k] = v;
    }
  }
  return out;
}

function withAgentLlmDefaults(config) {
  const shared = config.agentLlm || DEFAULT_CONFIG.agentLlm;
  const endpoint = shared.endpoint || "/api/llm/chat";
  const model = shared.model || "qwen4-35b-a3b-local";
  for (const role of [config.dialog?.daughter, config.dialog?.mother, config.sceneEdit]) {
    if (!role) continue;
    role.llmEndpoint ||= endpoint;
    role.llmModel ||= model;
    role.llmApiKey = "";
  }
  return config;
}

export async function loadConfig() {
  let cfg = null;
  try {
    const res = await fetch("api/config");
    if (res.ok) cfg = await res.json();
  } catch (_) { /* 离线回退 */ }
  if (!cfg) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) cfg = JSON.parse(raw);
    } catch (_) { /* ignore */ }
  }
  // 迁移：旧版 scene.snowfall / scene.wind 并入 weather 栏目
  if (cfg?.scene && cfg.weather === undefined) {
    cfg.weather = {};
    if (cfg.scene.snowfall !== undefined) cfg.weather.snowfall = cfg.scene.snowfall;
    if (cfg.scene.wind !== undefined) cfg.weather.wind = cfg.scene.wind;
  }
  // 迁移：旧版 dialog 平铺语音/大模型键 → 母女各自分组
  // （语音键原为共用，并入双方；llm 键原仅母亲应答用，并入母亲）
  const d = cfg?.dialog;
  if (d && d.daughter === undefined && d.mother === undefined) {
    const voiceKeys = ["voiceName", "voiceRate", "voicePitch", "voiceVolume"];
    const llmKeys = ["llmEndpoint", "llmApiKey", "llmModel"];
    if (voiceKeys.some((k) => k in d) || llmKeys.some((k) => k in d)) {
      d.daughter = Object.fromEntries(voiceKeys.filter((k) => k in d).map((k) => [k, d[k]]));
      d.mother = {
        ...Object.fromEntries(voiceKeys.filter((k) => k in d).map((k) => [k, d[k]])),
        ...Object.fromEntries(llmKeys.filter((k) => k in d).map((k) => [k, d[k]])),
      };
      for (const k of [...voiceKeys, ...llmKeys]) delete d[k];
    }
  }
  return withAgentLlmDefaults(merge(DEFAULT_CONFIG, cfg));
}

export async function saveConfig(config) {
  const merged = withAgentLlmDefaults(merge(DEFAULT_CONFIG, config));
  try {
    const res = await fetch("api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(merged),
    });
    if (res.ok) return true;
  } catch (_) { /* 离线回退 */ }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    return true;
  } catch (_) {
    return false;
  }
}

export async function resetConfig() {
  try {
    await fetch("api/config/reset", { method: "POST" });
  } catch (_) { /* ignore */ }
  try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* ignore */ }
  return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}
