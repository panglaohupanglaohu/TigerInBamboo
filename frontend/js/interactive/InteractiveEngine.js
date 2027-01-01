// Interactive Engine —— 环境与生态的交互决策器。
// 在这幅画的世界里：有什么、在哪里、怎么动、何时发生，都由本引擎说了算。
// 回路：感知（世界快照）→ 决策（本地 Glimmer-1.5）→ 裁决（规则层）→ 执行（执行器）→ 反馈（事件志）。
import * as THREE from "../../assets/vendor/three/three.module.js";
import { IE_NAME, IE_VERSION, IE_CHANNEL, TIMING, WEATHER, WEATHER_KEYS, BAMBOO_STAGES, shichen, phaseOfDay, fmtClock } from "./manifest.js";
import { Atmosphere, hourToCyclePos, cyclePosToHour } from "./atmosphere.js";
import { Flora } from "./flora.js";
import { FishSchool, PheasantFlock } from "./fauna.js";
import { Brain } from "./brain.js";
import { Need, carryingCapacity } from "./needs.js";
import { CAPS } from "./manifest.js";

const PREY_LABEL = { pheasant: "锦鸡", fish: "溪鱼", rest: "歇息" };

export class InteractiveEngine {
  constructor({ scene, env, grove, plants, tiger, rabbit, pheasants, dialog, config, camera }) {
    this.scene = scene; this.env = env; this.tiger = tiger; this.rabbit = rabbit; this.dialog = dialog; this.config = config; this.camera = camera;
    this.t = 0;                         // 世界秒
    this.timeScale = 1;
    this._cycle0 = hourToCyclePos(TIMING.startHour);
    this._dayOffset = 0;
    this.log = [];
    this._logId = 0;
    const logFn = (kind, text, src) => this.record(kind, text, src);

    this.atmo = new Atmosphere(scene, env, config);
    this.flora = new Flora(scene, grove, plants, this.atmo, env, logFn);
    this.fish = new FishSchool(scene, env, logFn);
    this.flock = new PheasantFlock(scene, config, pheasants, logFn);
    this.brain = new Brain(config);

    this.weather = { kind: "snow", since: 0, history: ["snow"], reason: "开场即雪竹" };
    this.policy = { tigerPrey: "pheasant" };
    this.narration = "雪落竹间，溪声未歇。";
    this.lastDecision = null;
    this._nextDecisionAt = 6;           // 开场 6 秒后第一次决策
    this._lastDecisionReal = -99;
    this._real = 0;
    // 需求（双阈值迟滞）：饿到 low 才起意，吃到 high 才罢手
    // 斑阑是还在长身体的年轻虎，代谢与母亲同速：420 秒时捕到一只后要 3 分半才会再饿，
    // 观众看到的就是「捕过一次就再也不捕了」。
    this.needs = {
      tiger: new Need({ value: 0.39, drainSec: 240, low: 0.4, high: 0.75, label: "斑阑饱腹" }),
      mother: new Need({ value: 0.55, drainSec: 240, low: 0.4, high: 0.85, label: "母亲饱腹" }),
    };
    this._kCd = 0; this._mealCd = 0;
    this._prey = []; this._preyCd = 0;
    this._prevHuntStage = null;
    this._statMark = this._statsNow();
    this._bcCd = 0;

    // 对话语境：由引擎供给
    if (dialog) dialog.worldContext = () => this.worldContext();
    // 与能力图谱页互通
    try {
      this.channel = new BroadcastChannel(IE_CHANNEL);
      this.channel.onmessage = (e) => {
        const m = e.data;
        if (m?.type === "hello") this._broadcast();
        else if (m?.type === "cmd") this.command(m.cmd);
      };
    } catch { this.channel = null; }
    this.record("engine", `${IE_NAME} v${IE_VERSION} 启动：算力 = 本机 Glimmer-1.5（${this.brain.endpoint}）`, "engine");
  }

  // ---------------- 时钟 ----------------
  get hour() { return cyclePosToHour(this._cycle0 + this.t + this._dayOffset); }
  get weatherLeft() { return Math.max(0, this.weather.since + TIMING.weatherPeriod - this.t); }

  record(kind, text, src = "rule") {
    this.log.push({ id: ++this._logId, t: Math.round(this.t), clock: fmtClock(this.hour), kind, text, src });
    if (this.log.length > 80) this.log.shift();
  }

  // ---------------- 每帧 ----------------
  update(dtReal, time) {
    const dtWorld = dtReal * this.timeScale;
    this.t += dtWorld; this._real += dtReal;
    const hour = this.hour, atmo = this.atmo;
    atmo.update(dtReal, dtWorld, hour, this.camera);
    this.flora.update(dtWorld, dtReal, time);
    const ctx = { tigerPos: this.tiger.group.position, night: atmo.isNight, rain: atmo.kind === "rain", twilight: atmo.twi > 0.3 };
    this.fish.update(dtWorld, dtReal, time, ctx);
    this.flock.update(dtWorld, dtReal, time, ctx);

    // 需求随时间消耗（夜里代谢慢）
    const metab = atmo.isNight ? 0.45 : 1;
    // 按现实秒消耗：觅食、捕猎的动作本身是实时的，加速世界流速不该把它们饿死
    this.needs.tiger.update(dtReal, metab);
    this.needs.mother.update(dtReal, metab);
    // 环境容纳量：资源托住族群
    this._kCd -= dtReal;
    if (this._kCd <= 0) {
      this._kCd = 1;
      const fl = this.flora.census();
      const K = carryingCapacity({ reedClumps: fl.reedTotal, matureBamboo: fl.bamboo.mature + fl.bamboo.old, rain: atmo.kind === "rain" }, CAPS);
      this.fish.K = K.fish; this.flock.K = K.pheasant;
    }
    // 母亲作息与啃竹：饿了就一株接一株吃到饱（不必等下一次决策）
    this.rabbit.resting = atmo.isNight;
    this._mealCd -= dtReal;
    if (this._mealCd <= 0 && this.needs.mother.active && !atmo.isNight && !this.rabbit._forage) {
      this._mealCd = 4;
      this._sendMotherToEat();
    }

    // 虎的猎获 → 事件志
    const hs = this.tiger._hunt?.stage ?? null;
    if (hs === "carry" && this._prevHuntStage !== "carry") {
      const prey = this.tiger._hunt.prey;
      this.record("actors", `斑阑捕到一${prey.kind === "fish" ? "尾溪鱼" : "只锦鸡"}，叼去献给母亲`, "world");
      this.needs.tiger.feed(prey.kind === "fish" ? 0.45 : 0.6);
    }
    this._prevHuntStage = hs;

    // 可猎名单（每 0.5 秒重算；虎口中的猎物始终保留，免得断了献获）
    this._preyCd -= dtReal;
    if (this._preyCd <= 0) { this._preyCd = 0.5; this._refreshPrey(); }

    // 决策调度
    const weatherDue = this.weatherLeft <= 0;
    if ((this.t >= this._nextDecisionAt || weatherDue) && !this.brain.status.pending && this._real - this._lastDecisionReal > 3) {
      this._lastDecisionReal = this._real;
      this._nextDecisionAt = this.t + TIMING.decisionPeriod;
      this._decide(weatherDue);
    }

    this._bcCd -= dtReal;
    if (this._bcCd <= 0) { this._bcCd = 1; this._broadcast(); }
  }

  _refreshPrey() {
    // Hunger and population can change between model decisions. Do not
    // wait for the next minute or a pending request before picking live prey.
    const birds=this.flock.huntable(), fish=this.fish.huntable();
    let kind=this.policy.tigerPrey;
    if(!this.needs.tiger.active || this.config.hunt?.enabled===false)kind="rest";
    else if((kind==="pheasant"&&!birds.length)||(kind==="fish"&&!fish.length)||
            (kind==="rest"&&!this.atmo.isNight&&this.atmo.kind!=="fog")){
      kind=birds.length?"pheasant":fish.length?"fish":"rest";
    }
    this.policy.tigerPrey=kind;
    let list=kind==="pheasant"?birds:kind==="fish"?fish:[];
    const hunt=this.tiger._hunt;
    const held=hunt?.prey;
    if (held && !list.includes(held) && (["carry","cache","feed","ponder"].includes(hunt.stage) ||
        hunt.caught || birds.includes(held) || fish.includes(held))) list = [...list, held];
    this._prey = list;
  }
  /** main.js 每帧取：虎此刻可猎之物 */
  preyList() { return this._prey; }

  // ---------------- 感知 ----------------
  _statsNow() { return { ...this.flora.stats, fishBorn: this.fish.stats.born, fishDied: this.fish.stats.died, birdBorn: this.flock.stats.born, birdDied: this.flock.stats.died }; }

  facts(weatherDue) {
    const fl = this.flora.census(), fi = this.fish.census(), ph = this.flock.census();
    const mother = this.rabbit.group.position;
    return {
      hour: this.hour, shichen: shichen(this.hour), phase: phaseOfDay(this.hour), night: this.atmo.isNight,
      weather: this.weather.kind, weatherHistory: this.weather.history, weatherDue,
      sproutQuota: this.flora.sproutQuota(), reedQuota: this.flora.reedQuota(),
      fishCanBreed: !this.fish.canBreed(), fishWhy: this.fish.canBreed(),
      pheasantCanBrood: !this.flock.canBrood(), pheasantWhy: this.flock.canBrood(),
      fishHuntable: this.fish.huntable().length > 0, pheasantHuntable: this.flock.huntable().length > 0,
      hasEdible: !!this.flora.edibleNear(this.rabbit.home ?? mother, 8),
      tigerHungry: this.needs.tiger.active, motherHungry: this.needs.mother.active,
      fl, fi, ph,
    };
  }

  _brief(f) {
    const b = f.fl.bamboo, r = f.fl.reed, w = WEATHER[f.weather];
    const recent = this.log.filter((e) => e.kind !== "engine" && e.kind !== "brain").slice(-5).map((e) => e.text).join("；") || "无";
    return [
      `【时辰】${f.shichen} ${fmtClock(f.hour)}（${f.phase}）。${this.atmo.describeSky()}。`,
      `【天气】当前：${w.label}（${w.desc}），已持续 ${Math.round((this.t - this.weather.since) / 60)} 分钟；最近几次：${f.weatherHistory.slice(-3).map((k) => WEATHER[k].label).join("→")}。需换天气：${f.weatherDue ? "是" : "否"}。`,
      `【竹】笋 ${b.shoot}，幼竹 ${b.young}，成竹 ${b.mature}，老竹 ${b.old}，凋零中 ${b.wither}；共 ${f.fl.bambooTotal}/上限 ${f.fl.bambooCap}。出笋配额 ≤ ${f.sproutQuota}。`,
      `【芦苇】共 ${f.fl.reedTotal} 丛/上限 ${f.fl.reedCap}（新芽 ${r.sprout}，枯黄倒伏 ${r.wither + r.fall}）。出芽配额 ≤ ${f.reedQuota}。`,
      `【溪鱼】成鱼 ${f.fi.adult}，小鱼 ${f.fi.fry}，上限 ${f.fi.cap}。繁殖：${f.fishCanBreed ? "可" : "否（" + f.fishWhy + "）"}。${f.fishHuntable ? "可猎" : "不可猎（须留一对保种）"}。`,
      `【锦鸡】成鸡 ${f.ph.adult}，雏 ${f.ph.chick}，上限 ${f.ph.cap}。孵雏：${f.pheasantCanBrood ? "可" : "否（" + f.pheasantWhy + "）"}。${f.pheasantHuntable ? "可猎" : "不可猎（须留一对保种）"}。`,
      `【角色】斑阑（虎）：${this.tiger.state ?? "巡游"}；母亲（雪兔）：${this.rabbit.stateLabel}。母亲附近${f.hasEdible ? "有" : "没有"}可啃的笋或嫩竹。`,
      `【需求】斑阑：${this.needs.tiger.describe()}（饱腹 ${Math.round(this.needs.tiger.value * 100)}%）；母亲：${this.needs.mother.describe()}（饱腹 ${Math.round(this.needs.mother.value * 100)}%）。`,
      `【容纳量】溪里按现有芦苇可养 ${f.fi.K} 尾鱼，林中按现有成竹可养 ${f.ph.K} 只锦鸡。`,
      `【效用评分】${this.utilities(f).map((u) => `${u.label} ${u.score.toFixed(2)}`).join("，")}。`,
      `【近事】${recent}`,
    ].join("\n");
  }

  // ---------------- 决策 → 裁决 → 执行 ----------------
  async _decide(weatherDue) {
    const f = this.facts(weatherDue);
    const brief = this._brief(f);
    const { decision: d, source, ms } = await this.brain.decide(brief, f);
    this._apply(d, f, source, ms, brief);
  }

  _apply(d, f0, source, ms, brief) {
    const f = this.facts(f0.weatherDue); // 决策往返期间世界已变：按最新事实裁决
    const verdicts = [];
    const V = (item, ok, text) => verdicts.push({ item, ok, text });
    const who = source === "glimmer" ? "Glimmer-1.5" : "本能";

    // 天气：到期才换；不得连续三次相同
    if (f.weatherDue) {
      let kind = WEATHER_KEYS.includes(d.weather) ? d.weather : null;
      const h = this.weather.history, twice = h.length >= 2 && h[h.length - 1] === h[h.length - 2];
      if (!kind) { kind = WEATHER_KEYS.filter((k) => k !== this.weather.kind)[(Math.random() * 5) | 0]; V("天气", false, `未给出合法天气，规则代选「${WEATHER[kind].label}」`); }
      else if (kind === this.weather.kind && twice) { const alt = WEATHER_KEYS.filter((k) => k !== kind)[(Math.random() * 5) | 0]; V("天气", false, `「${WEATHER[kind].label}」已连续两次，改为「${WEATHER[alt].label}」`); kind = alt; }
      else V("天气", true, `${WEATHER[this.weather.kind].label} → ${WEATHER[kind].label}`);
      this._setWeather(kind, d, who);
    } else if (d.weather && d.weather !== this.weather.kind && WEATHER_KEYS.includes(d.weather)) {
      V("天气", false, `未到换天时刻（余 ${Math.ceil(this.weatherLeft)} 秒），「${WEATHER[d.weather].label}」驳回`);
    }
    if (!f.weatherDue && Number.isFinite(+d.wind)) this.atmo.setWeather(this.weather.kind, { wind: +d.wind, windDir: +d.windDir });

    // 出笋
    const wantB = Math.max(0, Math.round(+d.bambooSprouts || 0));
    if (wantB > 0) {
      const zone = ["bank", "grove", "north", "south", "any"].includes(d.sproutZone) ? d.sproutZone : "any";
      const got = this.flora.requestSprouts(wantB, zone);
      const zl = { bank: "溪岸", grove: "林深处", north: "北坡", south: "南坡", any: "各处" }[zone];
      V("出笋", got > 0, got >= wantB ? `${zl}冒出 ${got} 株新笋` : got > 0 ? `请求 ${wantB}，配额/落点仅容 ${got} 株（${zl}）` : `请求 ${wantB}，无配额或无合法落点`);
      if (got > 0) this.record("flora", `${zl}冒出 ${got} 株新笋`, source);
    }
    const wantR = Math.max(0, Math.round(+d.reedSprouts || 0));
    if (wantR > 0) {
      const got = this.flora.requestReeds(wantR);
      V("芦苇", got > 0, got > 0 ? `宽水岸边新生 ${got} 丛` : "已达上限或无合法岸位");
      if (got > 0) this.record("flora", `溪岸新生 ${got} 丛芦苇`, source);
    }

    // 保林线 / 保苇线（规则层稳态补位：Glimmer-1.5 给得少时，鞭根自会出笋）
    const floorB = this.flora.floorSprouts();
    if (floorB > 0) {
      const got = this.flora.requestSprouts(floorB, "any");
      if (got > 0) { V("保林补位", true, `竹不足九成，鞭根自发 ${got} 株笋`); this.record("flora", `林中鞭根自发 ${got} 株新笋`, "rule"); }
    }
    const floorR = this.flora.floorReeds();
    if (floorR > 0) {
      const got = this.flora.requestReeds(floorR);
      if (got > 0) { V("保苇补位", true, `芦苇稀疏，宿根萌发 ${got} 丛`); this.record("flora", `溪岸宿根萌发 ${got} 丛芦苇`, "rule"); }
    }

    // 繁殖（族群不足上限一半且条件允许时，规则层代为批准）
    if (!d.fishSpawn && !this.fish.canBreed() && this.fish.alive.length <= this.fish.cap / 2) { d.fishSpawn = true; V("鱼繁殖", true, "族群不足半数，规则代批"); }
    if (!d.pheasantBrood && !this.flock.canBrood() && this.flock.alive.length <= this.flock.cap / 2) { d.pheasantBrood = true; V("锦鸡孵雏", true, "族群不足半数，规则代批"); }
    if (d.fishSpawn) {
      const r = this.fish.breed();
      V("鱼繁殖", r.ok, r.ok ? `潭中添了 ${r.n} 尾小鱼` : `驳回：${r.why}`);
      if (r.ok) this.record("fauna", `潭中添了 ${r.n} 尾小鱼`, source);
    }
    if (d.pheasantBrood) {
      const r = this.flock.brood();
      V("锦鸡孵雏", r.ok, r.ok ? `林缘孵出 ${r.n} 只雏鸡` : `驳回：${r.why}`);
      if (r.ok) this.record("fauna", `林缘孵出 ${r.n} 只雏鸡`, source);
    }
    // 保种：族群断绝则迁入（规则层自行其是）
    const fi = this.fish.immigrateIfNeeded();
    if (fi) { V("鱼迁入", true, `族群将绝，自上游游来 ${fi} 尾`); this.record("fauna", `上游游来 ${fi} 尾溪鱼`, "rule"); }
    const pi = this.flock.immigrateIfNeeded(this.tiger.group.position);
    if (pi) {
      const broke = this.flock.huntable().length - pi < 1;
      V("锦鸡迁入", true, broke ? `可猎的成鸡断了档，林外飞来 ${pi} 只` : `族群将绝，林外飞来 ${pi} 只`);
      this.record("fauna", broke ? `林外飞来 ${pi} 只成年锦鸡，竹林重有可猎之物` : `林外飞来 ${pi} 只锦鸡`, "rule");
    }

    // 母亲啃竹：由需求驱动（饿到阈值自己会去吃）；Glimmer-1.5 的意见只在「尚可」区间起作用
    if (d.motherEats && !this.needs.mother.active) {
      if (this.needs.mother.value >= this.needs.mother.high) V("母亲啃竹", false, "驳回：母亲饱足");
      else if (this.atmo.isNight) V("母亲啃竹", false, "驳回：入夜安歇");
      else if (this.rabbit._forage) V("母亲啃竹", true, "正在觅竹");
      else { const r = this._sendMotherToEat(); V("母亲啃竹", !!r, r ? `去啃 ${r}` : "驳回：家域内无笋或嫩竹"); }
    } else if (this.needs.mother.active) {
      V("母亲啃竹", true, this.atmo.isNight ? "饿了，但入夜安歇，天亮再吃" : `饿了（饱腹 ${Math.round(this.needs.mother.value * 100)}%），自行觅竹，吃饱为止`);
    }

    // 虎的食性：饿了才猎，猎到饱腹过阈值才歇（需求迟滞）；猎哪一族由 Glimmer-1.5 定，保种线由规则定
    let prey = ["pheasant", "fish", "rest"].includes(d.tigerPrey) ? d.tigerPrey : "rest";
    const nt = this.needs.tiger, pct = Math.round(nt.value * 100);
    if (prey === "fish" && !f.fishHuntable) { V("虎食性", false, "猎鱼驳回：成鱼不足 3 尾，须保种"); prey = f.pheasantHuntable ? "pheasant" : "rest"; }
    else if (prey === "pheasant" && !f.pheasantHuntable) { V("虎食性", false, "猎鸡驳回：成鸡不足 3 只，须保种"); prey = f.fishHuntable ? "fish" : "rest"; }
    if (prey !== "rest" && !nt.active) { V("虎食性", false, `${PREY_LABEL[prey]}驳回：斑阑不饿（饱腹 ${pct}%）`); prey = "rest"; }
    else if (prey === "rest" && nt.active && !this.atmo.isNight && (f.pheasantHuntable || f.fishHuntable)) {
      prey = f.pheasantHuntable && (!f.fishHuntable || f.ph.adult >= f.fi.adult) ? "pheasant" : "fish";
      V("虎食性", false, `歇息驳回：斑阑饿了（饱腹 ${pct}%），饥则必猎`);
    }
    if (prey !== this.policy.tigerPrey) this.record("actors", `斑阑的食性改为：${PREY_LABEL[prey]}`, source);
    this.policy.tigerPrey = prey;
    V("虎食性", true, PREY_LABEL[prey]);
    this._refreshPrey();

    if (typeof d.narration === "string" && d.narration.trim()) this.narration = d.narration.trim().slice(0, 48);

    // 这一分钟里规则层自行发生的生灭
    const now = this._statsNow(), m = this._statMark;
    const died = now.died - m.died, rd = now.reedDied - m.reedDied;
    if (died > 0) this.record("flora", `${died} 株老竹凋零`, "rule");
    if (rd > 0) this.record("flora", `${rd} 丛芦苇枯倒`, "rule");
    this._statMark = now;

    this.lastDecision = { at: Math.round(this.t), clock: fmtClock(this.hour), source, ms, raw: d, verdicts, brief };
    this.record("brain", `${who}决策（${ms ? ms + "ms" : "规则"}）：${verdicts.filter((v) => v.ok).length} 项准、${verdicts.filter((v) => !v.ok).length} 项驳`, source);
    this._broadcast();
  }

  _setWeather(kind, d = {}, who = "规则") {
    const prev = this.weather.kind;
    this.atmo.setWeather(kind, { wind: Number.isFinite(+d.wind) ? +d.wind : undefined, windDir: Number.isFinite(+d.windDir) ? +d.windDir : undefined });
    this.weather.kind = kind; this.weather.since = this.t;
    this.weather.history.push(kind); if (this.weather.history.length > 8) this.weather.history.shift();
    this.record("weather", `天气：${WEATHER[prev].label} → ${WEATHER[kind].label}（${who}）`, who === "Glimmer-1.5" ? "glimmer" : "rule");
  }

  /** 让母亲去啃最近的笋/嫩竹；返回描述或 null */
  _sendMotherToEat() {
    const rb = this.rabbit, b = this.flora.edibleNear(rb.home ?? rb.group.position, 8);
    if (!b) return null;
    const label = b.life.stage === "shoot" ? "竹笋" : b.life.stage === "young" ? "幼竹" : "嫩竹";
    rb._forage = { b, t: 0, label, done: () => {
      this.flora.consume(b);
      this.needs.mother.feed(label === "竹笋" ? 0.3 : 0.4);
      this.record("actors", `母亲啃掉了一株${label}${this.needs.mother.active ? "，还没吃饱" : "，吃饱了"}`, "world");
    } };
    return `${Math.hypot(b.x - rb.group.position.x, b.z - rb.group.position.z).toFixed(1)}m 外的${label}`;
  }

  /** 效用评分（utility AI）：各候选动作此刻有多值得做，0..1。给 Glimmer-1.5 参考，也给人看。 */
  utilities(f) {
    const cl = (x) => Math.min(1, Math.max(0, x));
    const day = this.atmo.isNight ? 0.25 : 1;
    return [
      { id: "sprout", label: "出笋", score: cl((1 - f.fl.bambooTotal / f.fl.bambooCap) * 1.6 + (this.atmo.kind === "rain" ? 0.3 : 0)) * (f.sproutQuota > 0 ? 1 : 0) },
      { id: "reed", label: "生苇", score: cl(1 - f.fl.reedTotal / f.fl.reedCap) * (f.reedQuota > 0 ? 1 : 0) },
      { id: "fishSpawn", label: "鱼繁殖", score: f.fishCanBreed ? cl(1 - f.fi.total / f.fi.K) : 0 },
      { id: "brood", label: "锦鸡孵雏", score: f.pheasantCanBrood ? cl(1 - f.ph.total / f.ph.K) : 0 },
      { id: "huntPheasant", label: "猎锦鸡", score: f.pheasantHuntable ? this.needs.tiger.urgency * day * cl(f.ph.adult / 4) : 0 },
      { id: "huntFish", label: "猎溪鱼", score: f.fishHuntable ? this.needs.tiger.urgency * day * cl(f.fi.adult / 5) * (this.atmo.kind === "rain" ? 1.2 : 0.9) : 0 },
      { id: "motherEat", label: "母亲啃竹", score: f.hasEdible ? this.needs.mother.urgency * day : 0 },
    ].map((u) => ({ ...u, score: +cl(u.score).toFixed(2) })).sort((a, b) => b.score - a.score);
  }

  // ---------------- 外部指令（HUD / 能力图谱页） ----------------
  command(cmd) {
    if (!cmd) return;
    if (cmd.type === "timeScale") { this.timeScale = THREE.MathUtils.clamp(+cmd.value || 1, 0.25, 60); this.record("engine", `世界流速 ×${this.timeScale}`, "user"); }
    else if (cmd.type === "decide") { this._nextDecisionAt = this.t; }
    else if (cmd.type === "weatherNow") { this.weather.since = this.t - TIMING.weatherPeriod; this.record("engine", "请愿：提前换天，交 Glimmer-1.5 定夺", "user"); }
    else if (cmd.type === "jump" && Number.isFinite(+cmd.hour)) {
      this._dayOffset += ((hourToCyclePos(+cmd.hour) - hourToCyclePos(this.hour)) + TIMING.dayLength) % TIMING.dayLength;
      this.record("engine", `请愿：拨动日晷至 ${fmtClock(+cmd.hour)}`, "user");
    }
    this._broadcast();
  }

  // ---------------- 对话语境 ----------------
  worldContext() {
    const fl = this.flora.census(), fi = this.fish.census(), ph = this.flock.census(), w = WEATHER[this.weather.kind];
    const b = fl.bamboo, hour = this.hour;
    const parts = [
      `此刻是${shichen(hour)}（${phaseOfDay(hour).replace("·", "，")}），${this.atmo.describeSky()}`,
      `天气：${w.label}，${w.desc}${this.atmo.cur.wind > 0.6 ? "，风很大" : ""}`,
      `竹林里${b.shoot + b.young > 0 ? `新冒了${b.shoot}株笋、${b.young}株幼竹` : "暂时没有新笋"}${b.old + b.wither > 0 ? `，有${b.old + b.wither}株老竹在泛黄凋零` : ""}${fl.snowCover > 0.4 ? "，竹叶上积着雪" : ""}`,
      `溪里有${fi.total}尾鱼${fi.fry ? `（其中${fi.fry}尾是小鱼）` : ""}`,
      `林间有${ph.total}只锦鸡${ph.chick ? `（${ph.chick}只是雏鸡）` : ""}${this.atmo.isNight ? "，都上栖处睡了" : ""}`,
    ];
    const recent = this.log.filter((e) => ["weather", "flora", "fauna", "actors"].includes(e.kind)).slice(-3).map((e) => e.text);
    return { text: parts.join("；") + "。", recent, weather: this.weather.kind, weatherLabel: w.label, night: this.atmo.isNight, phase: phaseOfDay(hour) };
  }

  // ---------------- 快照（HUD / 广播） ----------------
  snapshot() {
    const hour = this.hour, a = this.atmo;
    return {
      name: IE_NAME, version: IE_VERSION, t: Math.round(this.t), timeScale: this.timeScale,
      hour: +hour.toFixed(3), clock: fmtClock(hour), shichen: shichen(hour), phase: phaseOfDay(hour),
      dayProgress: ((this._cycle0 + this.t + this._dayOffset) % TIMING.dayLength) / TIMING.dayLength,
      weather: { kind: this.weather.kind, label: WEATHER[this.weather.kind].label, left: Math.ceil(this.weatherLeft), period: TIMING.weatherPeriod,
        history: this.weather.history.slice(-6), wind: +a.cur.wind.toFixed(2), windDir: Math.round(a.cur.windDir), cloud: +a.cur.cloud.toFixed(2), fog: +a.cur.fog.toFixed(4), precip: +a.cur.precip.toFixed(2), temp: this.config.weather.temperature },
      sky: { sunEl: +a.sunEl.toFixed(2), dayF: +a.dayF.toFixed(2), twi: +a.twi.toFixed(2), night: a.isNight, desc: a.describeSky(), light: +a.light.toFixed(2) },
      flora: this.flora.census(), fish: this.fish.census(), pheasant: this.flock.census(),
      actors: { tiger: this.tiger.state ?? "", mother: this.rabbit.stateLabel, tigerPrey: this.policy.tigerPrey, huntable: this._prey.length, motherEating: !!this.rabbit._forage },
      needs: { tiger: { value: +this.needs.tiger.value.toFixed(2), active: this.needs.tiger.active, text: this.needs.tiger.describe() }, mother: { value: +this.needs.mother.value.toFixed(2), active: this.needs.mother.active, text: this.needs.mother.describe() } },
      utilities: this.utilities(this.facts(false)),
      brain: { ...this.brain.status },
      narration: this.narration,
      decision: this.lastDecision && { at: this.lastDecision.at, clock: this.lastDecision.clock, source: this.lastDecision.source, ms: this.lastDecision.ms, raw: this.lastDecision.raw, verdicts: this.lastDecision.verdicts, brief: this.lastDecision.brief },
      nextDecisionIn: Math.max(0, Math.ceil(this._nextDecisionAt - this.t)),
      log: this.log.slice(-14),
      stages: BAMBOO_STAGES.map((s) => s.label),
    };
  }
  _broadcast() { try { this.channel?.postMessage({ type: "state", state: this.snapshot() }); } catch { /* 页面卸载中 */ } }
}
