// Interactive Engine · 决策脑：只走同源代理 /api/llm/chat → 本机 Qwen4（127.0.0.1:8081），不出本机。
// 本地模型不可用时回落「本能」（纯规则），绝不改用任何外部模型。
import { WEATHER, WEATHER_KEYS } from "./manifest.js";

const SYSTEM =
  "你是 Interactive Engine——古画《竹虎溪涧图》这幅活画的环境与生态决策器。" +
  "画里有雪竹林、溪涧、芦苇、溪鱼、锦鸡、小老虎斑阑和她的雪兔母亲。此刻画中应当发生什么，由你决定。" +
  "你要让这个小世界自洽而有生气：天气有来由，草木依光与水而生，族群不绝也不滥。" +
  "只输出一个 JSON 对象，不要解释，不要代码块标记。";

const GUIDE = [
  "守则：",
  "- 「需换天气」为是时，weather 必须从 clear/cloudy/wind/rain/snow/fog 里选一个，且尽量不同于最近两次；为否时 weather 填 null。",
  "- 黎明前后宜雾或晴（好见朝云），黄昏宜晴或云（好见晚霞）；雨后宜多出笋；雪天草木迟滞。",
  "- bambooSprouts、reedSprouts 不得超过给出的配额；竹少于上限八成时应积极出笋。",
  "- 族群未满且「可」繁殖时，一般应当批准；已注明「否」的不要批准。",
  "- tigerPrey：斑阑「饿了」才猎，只能选标注「可猎」的一族（参考效用评分，雨天鱼跃宜猎鱼）；不饿、深夜、大雾或都不可猎时选 rest。",
  "- motherEats：母亲不饱、白天、且有可啃的笋或嫩竹时为 true。",
  "- 效用评分是规则层算出的参考值（0 到 1，越高越值得做），你可以不照办，但要让世界自洽。",
  "- narration：一句不超过 30 字的中文旁白，写此刻画中景象，要用到当前的时辰与天气。",
].join("\n");

const SCHEMA =
  '{"weather":null,"wind":0.3,"windDir":90,"bambooSprouts":0,"sproutZone":"bank|grove|north|south|any",' +
  '"reedSprouts":0,"fishSpawn":false,"pheasantBrood":false,"motherEats":false,"tigerPrey":"pheasant|fish|rest","narration":""}';

export function parseDecision(text) {
  if (!text) return null;
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  const raw = text.slice(a, b + 1);
  for (const cand of [raw, raw.replace(/,\s*([}\]])/g, "$1").replace(/[“”]/g, '"')]) {
    try { const o = JSON.parse(cand); if (o && typeof o === "object") return o; } catch { /* 再试宽松修复 */ }
  }
  return null;
}

export class Brain {
  constructor(config) {
    const shared = config.agentLlm || {};
    this.endpoint = shared.endpoint || "/api/llm/chat";
    this.model = shared.model || "qwen4-35b-a3b-local";
    this.enabled = shared.enabled !== false;
    this.status = { online: null, calls: 0, fails: 0, lastMs: 0, lastSource: "—", pending: false, model: this.model, endpoint: this.endpoint };
  }

  /** brief：世界快照的文字版；facts：供本能回落用的结构化事实 */
  async decide(brief, facts) {
    const st = this.status;
    if (this.enabled) {
      st.pending = true; st.calls++;
      const t0 = performance.now();
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 25000);
        const res = await fetch(this.endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal,
          body: JSON.stringify({
            model: this.model,
            agent: { id: "interactive-engine", role: "world-director" },
            messages: [
              { role: "system", content: SYSTEM },
              { role: "user", content: `${brief}\n\n${GUIDE}\n\n按此结构输出 JSON：\n${SCHEMA}` },
            ],
            max_tokens: 240, temperature: 0.8,
          }),
        });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const decision = parseDecision(data?.choices?.[0]?.message?.content);
        if (!decision) throw new Error("JSON 解析失败");
        st.online = true; st.lastMs = Math.round(performance.now() - t0); st.lastSource = "qwen4"; st.model = data.model || this.model;
        st.pending = false;
        return { decision, source: "qwen4", ms: st.lastMs };
      } catch (err) {
        st.fails++; st.online = false; st.lastError = String(err?.message || err);
      }
      st.pending = false;
    }
    st.lastSource = "instinct";
    return { decision: instinct(facts), source: "instinct", ms: 0 };
  }
}

/** 本能：本地模型不可用时的纯规则决策（不联网） */
export function instinct(f) {
  const d = { weather: null, wind: undefined, windDir: Math.round(Math.random() * 359) };
  if (f.weatherDue) {
    const recent = f.weatherHistory.slice(-2);
    const prefer = f.hour >= 4.5 && f.hour < 8 ? ["fog", "clear", "cloudy"] : f.hour >= 15.5 && f.hour < 19 ? ["clear", "cloudy", "wind"] : WEATHER_KEYS;
    const pool = prefer.filter((k) => !recent.includes(k));
    const all = WEATHER_KEYS.filter((k) => k !== f.weather);
    d.weather = (pool.length ? pool : all)[(Math.random() * (pool.length ? pool.length : all.length)) | 0];
  }
  d.bambooSprouts = Math.ceil(f.sproutQuota * 0.7);
  d.sproutZone = ["bank", "grove", "north", "south", "any"][(Math.random() * 5) | 0];
  d.reedSprouts = f.reedQuota;
  d.fishSpawn = f.fishCanBreed;
  d.pheasantBrood = f.pheasantCanBrood;
  d.motherEats = !f.night && f.hasEdible && f.motherHungry;
  const opts = [f.pheasantHuntable && "pheasant", f.fishHuntable && "fish"].filter(Boolean);
  d.tigerPrey = !opts.length || !f.tigerHungry || (f.night && Math.random() < 0.6) || f.weather === "fog" ? "rest" : opts[(Math.random() * opts.length) | 0];
  const w = WEATHER[d.weather || f.weather];
  d.narration = `${f.shichen}，${w.desc}。`;
  return d;
}
