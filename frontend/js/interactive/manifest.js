// Interactive Engine · 能力清单（单一事实来源）
// 画境页的 HUD、能力图谱页（engine.html）、发给本地 Glimmer-1.5 的决策提示词都读这一份。
export const IE_NAME = "Interactive Engine";
export const IE_VERSION = "1.0";
export const IE_CHANNEL = "interactive-engine"; // BroadcastChannel：画境 ⇄ 能力图谱页

/** 世界时钟（世界秒；timeScale=1 时即现实秒） */
export const TIMING = {
  weatherPeriod: 600,   // 每 10 分钟换一次天气
  ecologyCycle: 900,    // 植物/动物一代生命压缩为 15 分钟
  dayLength: 1200,      // 一昼夜 20 分钟（昼 13 / 夜 7）
  decisionPeriod: 60,   // 每 60 秒向本地 Glimmer-1.5 请一次生态决策
  startHour: 6.1,       // 开场：日出时分，朝云在天
};

/** 六种天气 → 物理参数靶值（由 Atmosphere 平滑过渡） */
export const WEATHER = {
  clear:  { label: "晴", icon: "☀", cloud: 0.14, precip: 0.0, temp: 3,  fog: 0.0035, dim: 1.0,  wind: 0.15, moisture: 1.0,  desc: "天清气朗，日影分明" },
  cloudy: { label: "云", icon: "☁", cloud: 0.78, precip: 0.0, temp: 1,  fog: 0.008,  dim: 0.78, wind: 0.25, moisture: 1.0,  desc: "层云蔽日，光线柔和" },
  wind:   { label: "风", icon: "༄", cloud: 0.42, precip: 0.0, temp: 0,  fog: 0.005,  dim: 0.92, wind: 0.95, moisture: 0.9,  desc: "朔风过林，万竿摇曳" },
  rain:   { label: "雨", icon: "☂", cloud: 0.92, precip: 1.3, temp: 6,  fog: 0.013,  dim: 0.62, wind: 0.45, moisture: 1.55, desc: "冷雨打叶，溪水见涨" },
  snow:   { label: "雪", icon: "❄", cloud: 0.68, precip: 1.4, temp: -5, fog: 0.012,  dim: 0.76, wind: 0.3,  moisture: 0.6,  desc: "雪落无声，竹叶积白" },
  fog:    { label: "雾", icon: "〰", cloud: 0.55, precip: 0.0, temp: 1,  fog: 0.046,  dim: 0.7,  wind: 0.05, moisture: 1.2,  desc: "大雾弥谷，远竹隐没" },
};
export const WEATHER_KEYS = Object.keys(WEATHER);

/** 族群上限 */
export const CAPS = { fish: 8, pheasant: 6, reedExtra: 2 };

/** 生命阶段（占一生的比例上界） */
export const BAMBOO_STAGES = [
  { id: "shoot", label: "笋", until: 0.08 },
  { id: "young", label: "幼竹", until: 0.3 },
  { id: "mature", label: "成竹", until: 0.74 },
  { id: "old", label: "老竹", until: 0.92 },
  { id: "wither", label: "凋零", until: 1.0 },
];
export const REED_STAGES = [
  { id: "sprout", label: "新芽", until: 0.15 },
  { id: "grow", label: "拔节", until: 0.45 },
  { id: "plume", label: "抽穗", until: 0.75 },
  { id: "wither", label: "枯黄", until: 0.92 },
  { id: "fall", label: "倒伏", until: 1.0 },
];

/** 十二时辰 */
const SHICHEN = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
export function shichen(hour) { return SHICHEN[Math.floor(((hour + 1) % 24) / 2)] + "时"; }
export function phaseOfDay(hour) {
  if (hour < 5) return "深夜";
  if (hour < 6) return "拂晓";
  if (hour < 7.5) return "黎明·朝云";
  if (hour < 11) return "上午";
  if (hour < 13) return "正午";
  if (hour < 16.5) return "午后";
  if (hour < 18) return "黄昏·晚霞";
  if (hour < 19) return "薄暮";
  return "夜";
}
export function fmtClock(hour) {
  const h = Math.floor(hour), m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * 引擎管辖的六个域。每个域回答四问：有什么 / 在哪里 / 怎么动 / 何时发生，
 * 并列出执行器（actuators）——引擎真正能拧的旋钮。
 */
export const DOMAINS = [
  {
    id: "weather", name: "天气", glyph: "气",
    what: "风、雨、雪、雾、云、晴六种天气，连同风力与风向。",
    where: "整幅画境的上空与林间：雨雪粒子铺满 110m 见方，雾自谷底漫起，云在天穹。",
    how: "各项参数（云量、降水、气温、雾浓、风力）在约 15 秒内平滑过渡；雨雪互换时先歇后起；风吹斜雨雪、摇动竹竿与芦苇。",
    when: "每 10 分钟换一次，由本地 Glimmer-1.5 依时辰、前两次天气与生态需要选定；同一种天气不得连续三次。",
    actuators: ["weather.kind", "weather.wind", "weather.windDirection", "weather.fog", "weather.precip", "weather.cloud", "snowCover（竹叶积雪）"],
  },
  {
    id: "light", name: "光照", glyph: "光",
    what: "日、月、朝云、晚霞、星；主光、天光、轮廓光三盏灯；水面天色。",
    where: "日月沿东→西的弧线行过画面远空（-Z 方向），东升在右、西落在左。",
    how: "太阳高度决定光色与强度：晨昏低角度暖橙长影，正午明亮短影，入夜换冷月光；云层吃掉直射光；所有不受灯光影响的材质（虎皮、雨雪、水面）同步调色。",
    when: "一昼夜 20 分钟循环（昼 13 分 / 夜 7 分）；日出日落各有约 1.5 分钟的朝云与晚霞。",
    actuators: ["sun.direction", "sun.color", "sun.intensity", "moon", "sky.zenith/horizon/glow", "clouds.tint", "stars", "ambient.tint", "water.skyReflection"],
  },
  {
    id: "flora", name: "草木", glyph: "竹",
    what: "竹（笋 → 幼竹 → 成竹 → 老竹 → 凋零）与芦苇（新芽 → 拔节 → 抽穗 → 枯黄 → 倒伏）。",
    where: "新笋只从成竹的地下鞭 1.2–3.5m 内冒出，离水 2.3m 以上、与邻竹相隔 1m；芦苇只生在宽水两岸。",
    how: "生长速率 = 光照 × 水分：白昼快、夜间慢，雨后春笋，雪天迟滞；老竹渐黄，大风催其凋零；凋零者叶落竿枯后移除，刚体一并回收。",
    when: "一代生命压缩为 15 分钟；每 60 秒由 Glimmer-1.5 批准出笋数量与方位，规则层裁决配额与落点。",
    actuators: ["bamboo.sprout(n, zone)", "bamboo.growthRate", "bamboo.wither", "bamboo.eatenBy(母亲)", "reed.sprout(n)", "reed.wither", "reed.sway"],
  },
  {
    id: "fauna", name: "鸟鱼", glyph: "鱼",
    what: "溪鱼（开场一对，可生小鱼，上限 8）与锦鸡（可孵雏，上限 6）。",
    where: "鱼只在溪涧水面下，偏爱宽水缓流的潭；锦鸡在林缘雪坡与溪岸，入夜飞上栖处。",
    how: "鱼沿流游弋、绕石、受惊疾窜、雨天跃水；小鱼与雏鸡随龄长大；老去者自然离场；被虎捕获者不再重生。族群被环境容纳量托住：芦苇养鱼、成竹养鸡，资源少了容纳量就降，超出时成体衰老加倍。",
    when: "一代 15 分钟；成体 ≥2 且未到容纳量时，Glimmer-1.5 可批准繁殖；族群断绝时自上游/林外迁入一对。",
    actuators: ["fish.spawnFry", "fish.swim/dart/leap", "fish.immigrate", "pheasant.brood", "pheasant.roost(夜栖)", "pheasant.immigrate", "carryingCapacity K", "population.caps"],
  },
  {
    id: "actors", name: "虎与母", glyph: "虎",
    what: "斑阑（虎）捕锦鸡或溪鱼；母亲啃食竹笋与嫩竹；二者的作息。",
    where: "虎循巡游径，猎物在 30m 内才起意；母亲在家域 8m 内择最近的笋/嫩竹。",
    how: "二者各有一条饱腹需求，随时间消耗、夜里减半。斑阑饿到四成才起意去猎，猎到七成半才歇；猎鸡还是猎鱼由 Glimmer-1.5 定。为保种，成鱼、成鸡各少于 3 时该族不可猎。母亲饿了就行至竹旁啃食 4 秒，一株接一株吃到饱；入夜安歇。",
    when: "需求每帧消耗；食性每 60 秒随决策更新；母亲饿了不等决策，自己去吃。",
    actuators: ["need.tiger（饱腹）", "need.mother（饱腹）", "tiger.prey = pheasant | fish | rest", "mother.eatBamboo(target)", "mother.rest"],
  },
  {
    id: "dialog", name: "对话", glyph: "语",
    what: "母女对话的语境：时辰、天气、身边草木鸟鱼的近况、刚发生的事。",
    where: "二者相距 2m 内开口；献获后立即开口。",
    how: "引擎把此刻世界写成一段语境交给两个角色智能体（同为本地 Glimmer-1.5），台词须联系眼前环境；模型不可用时回落内置台词。",
    when: "每次对话生成时取最新世界快照；天气更替、族群新生、竹被啃食等事件进入「近事」。",
    actuators: ["dialog.worldContext", "dialog.recentEvents", "dialog.afterHunt(tigerView, motherView)"],
  },
];

/** 决策回路五步 */
export const LOOP = [
  { id: "perceive", name: "感知", text: "汇总时辰、天气、各族群阶段计数、角色状态、近事，成一份世界快照。" },
  { id: "decide", name: "决策", text: "快照交本地 Glimmer-1.5（同源 /api/llm/chat → 127.0.0.1:8081），取回一份 JSON 意图。不出本机。" },
  { id: "adjudicate", name: "裁决", text: "规则层逐项校验：配额、族群上限、保种线、落点合法性；不合规的驳回并记原因。" },
  { id: "enact", name: "执行", text: "通过执行器改动世界：换天气、出笋、繁殖、下达食性、更新对话语境。" },
  { id: "feedback", name: "反馈", text: "执行结果与驳回原因写入事件志，进入下一次快照。" },
];

/** 业界做法 → 本引擎的落地（engine.html 展示） */
export const PRACTICES = [
  { name: "双阈值需求（need-based AI）", from: "Game Developer《Designing Need-based AI for Virtual Gorillas》", idea: "需求变量低于下阈值才触发行为，一直做到高于上阈值才停；单阈值会让角色吃一口就走、反复横跳。", here: "斑阑与母亲各有饱腹需求：饿到四成起意，吃到七成半／八成半才罢手。母亲因此会一株接一株把竹吃饱。" },
  { name: "效用评分（utility AI）", from: "Rain World 的 utility modules；The Sims 的分桶评分", idea: "每个候选行为按当下处境算一个紧迫度，分高者得控制权，而不是写死优先级。", here: "出笋、生苇、繁殖、猎鸡、猎鱼、啃竹各有 0–1 评分，写进交给 Glimmer-1.5 的快照，也显示在本页。" },
  { name: "环境容纳量 K（logistic）", from: "Lotka–Volterra / logistic 模型；Purdue《Prey-Predator Models for Simulation Games》", idea: "族群由资源托住而非写死上限；接近 K 时出生率下降，超过 K 时死亡率上升。", here: "鱼的 K 随芦苇丛数与雨水变，锦鸡的 K 随成竹数变；到 K 不再繁殖，超 K 成体衰老加倍。" },
  { name: "个体为本（individual-based model）", from: "生态学 IBM / DEB-IBM；《Ecosystem》开发日志", idea: "每个个体有自己的年龄、阶段与位置，种群行为是个体累加的结果；纯方程模型容易冲过头再灭绝。", here: "每株竹、每丛苇、每尾鱼、每只鸡都有各自寿命与阶段；另设保林线与迁入规则防止冲过头后绝种。" },
  { name: "画外照常运转（persistent world）", from: "Rain World：生物为自己活着，不为玩家存在", idea: "生灵有自己的作息与去处，不在镜头里时也照常觅食、归巢。", here: "引擎不看镜头：夜栖、觅食、生长、凋零按世界时钟走，与视角无关。" },
];
