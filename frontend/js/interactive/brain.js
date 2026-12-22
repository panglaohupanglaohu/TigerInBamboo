// Interactive Engine · 决策脑：只走同源代理 /api/llm/chat → 本机 Glimmer-1.5（127.0.0.1:8081），不出本机。
// 本地模型不可用时回落「本能」（纯规则），绝不改用任何外部模型。
import { WEATHER, WEATHER_KEYS } from "./manifest.js";

const SYSTEM =
  "你是 Interactive Engine 的决策器。只输出一个 JSON 对象，不要解释，不要代码块。" +
  "键必须与示例完全一致，不能增删。数值用 JSON 数字，布尔用 true/false，空天气用 null。";

const GUIDE = [
  "字段约束：",
  "- weather：需换天气时取 clear、cloudy、wind、rain、snow、fog 之一，且不同于最近两次；不需换时必须是 null。",
  "- wind：0 到 1。windDir：0 到 359 的整数。",
  "- bambooSprouts、reedSprouts：整数，0 到配额，不得超过配额。",
  "- sproutZone：只能是 bank、grove、north、south、any。",
  "- fishSpawn、pheasantBrood、motherEats：布尔。事实里写明「否」的必须是 false。",
  "- tigerPrey：只能是 pheasant、fish、rest。不饿、深夜、大雾或都不可猎时必须是 rest。",
  "- narration：一句中文，不超过 30 字，带上时辰与天气，不要换行。",
].join("\n");

const SCHEMA =
  '{"weather":null,"wind":0.3,"windDir":90,"bambooSprouts":1,"sproutZone":"bank",' +
  '"reedSprouts":0,"fishSpawn":false,"pheasantBrood":false,"motherEats":false,"tigerPrey":"rest","narration":"午时，薄云笼竹。"}';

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
    this.model = shared.model || "Glimmer-1.5";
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
        const res = await fetch(this.endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(95000),
          body: JSON.stringify({
            model: this.model,
            agent: { id: "interactive-engine", role: "world-director" },
            messages: [
              { role: "system", content: SYSTEM },
              { role: "user", content: `${brief}\n\n${GUIDE}\n\n按此结构输出 JSON：\n${SCHEMA}` },
            ],
            max_tokens: 1200, temperature: 0.15, top_p: 0.7,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if(data.model!==this.model)throw Error("返回模型与配置不符");
        const decision = parseDecision(data?.choices?.[0]?.message?.content);
        if (!decision) throw new Error("JSON 解析失败");
        st.lastError = ""; st.online = true; st.lastMs = Math.round(performance.now() - t0); st.lastSource = "glimmer"; st.model = data.model || this.model;
        st.pending = false;
        return { decision, source: "glimmer", ms: st.lastMs };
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
