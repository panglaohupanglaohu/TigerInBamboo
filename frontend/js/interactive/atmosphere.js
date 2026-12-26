// Interactive Engine · 天象执行器：昼夜光照（日/月/朝云/晚霞/星）+ 六种天气的平滑过渡。
// 只做「怎么动」；「何时换、换成什么」由 InteractiveEngine 决定后调用 setWeather()。
import * as THREE from "../../assets/vendor/three/three.module.js";
import { WEATHER, TIMING } from "./manifest.js";

const DAY_SPAN = 780;                           // 昼（06→18 时）占 13 分钟
const NIGHT_SPAN = TIMING.dayLength - DAY_SPAN; // 夜占 7 分钟
const C = (hex) => new THREE.Color(hex);
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** 时辰 ⇄ 昼夜循环内的位置（昼慢夜快） */
export function hourToCyclePos(h) {
  h = ((h % 24) + 24) % 24;
  return h >= 6 && h < 18 ? ((h - 6) / 12) * DAY_SPAN : DAY_SPAN + ((((h - 18) + 24) % 24) / 12) * NIGHT_SPAN;
}
export function cyclePosToHour(pos) {
  pos = ((pos % TIMING.dayLength) + TIMING.dayLength) % TIMING.dayLength;
  return pos < DAY_SPAN ? 6 + (pos / DAY_SPAN) * 12 : (18 + ((pos - DAY_SPAN) / NIGHT_SPAN) * 12) % 24;
}

const PAL = {
  nightZenith: C(0x0a1024), nightHorizon: C(0x1d2a44),
  dayZenith: C(0xc9d6d8), dayHorizon: C(0xe7d9b4),   // 白昼仍是金笺纸色
  dawnZenith: C(0x6c7fa8), dawnHorizon: C(0xf3c092), dawnGlow: C(0xff9d6b), dawnCloud: C(0xf6a5a0),
  duskZenith: C(0x4d4a7c), duskHorizon: C(0xe9955f), duskGlow: C(0xff5f2e), duskCloud: C(0xf0703c),
  overcast: C(0xa9b0b1),
  sunHigh: C(0xffe8c4), sunLow: C(0xff9a58), moon: C(0x9fb6dc),
  hemiSkyDay: C(0xdde6ea), hemiGroundDay: C(0xb9a98a), hemiSkyNight: C(0x34466e), hemiGroundNight: C(0x1b2030),
  tintNight: C(0x5e6c98), tintWarm: C(0xffd9b8),
  cloudDay: C(0xf6f3ea), cloudNight: C(0x2a3350), cloudShadeDay: C(0xb9bcc0),
};

const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
  }`;
const SKY_FRAG = /* glsl */`
  precision highp float;
  varying vec3 vDir;
  uniform vec3 uZenith, uHorizon, uGlow, uSunDir, uMoonDir, uCloudLit, uCloudShade;
  uniform float uTime, uCloud, uGlowK, uStars, uSunK, uMoonK, uHaze;
  uniform vec2 uWind;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(h, 0.5));
    // 晨昏霞光：贴地平线、朝向太阳方位
    vec2 sd = normalize(uSunDir.xz + 1e-4), dd = normalize(d.xz + 1e-4);
    float az = max(dot(sd, dd), 0.0);
    col += uGlow * uGlowK * pow(az, 3.0) * exp(-h * 5.5);
    // 星
    if (uStars > 0.01 && d.y > 0.02) {
      vec2 g = d.xz / (d.y + 0.35) * 46.0;
      vec2 cell = floor(g); float r = hash(cell);
      float pt = smoothstep(0.09, 0.0, length(fract(g) - 0.5 - (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.6));
      col += vec3(0.9, 0.93, 1.0) * pt * step(0.86, r) * uStars * (0.55 + 0.45 * sin(uTime * 2.0 + r * 40.0));
    }
    // 日、月
    float sdot = dot(d, normalize(uSunDir));
    col += uSunK * (vec3(1.0, 0.93, 0.78) * smoothstep(0.9990, 0.9996, sdot) * 1.6 + uGlow * pow(max(sdot, 0.0), 60.0) * 0.55);
    float mdot = dot(d, normalize(uMoonDir));
    col += uMoonK * (vec3(0.93, 0.95, 1.0) * smoothstep(0.9993, 0.9997, mdot) * 1.2 + vec3(0.45, 0.55, 0.8) * pow(max(mdot, 0.0), 90.0) * 0.35);
    // 云：平面投影 fbm，随风漂移；向阳一侧染霞
    if (d.y > 0.0) {
      vec2 uv = d.xz / (d.y + 0.16) * 0.55 + uWind;
      float n = fbm(uv * 1.4) * 0.75 + fbm(uv * 3.1 + 5.0) * 0.25;
      float th = mix(0.86, 0.22, uCloud);
      float c = smoothstep(th, th + 0.3, n) * smoothstep(0.015, 0.2, d.y);
      float lit = 0.35 + 0.65 * pow(az, 1.5) * (1.0 - h * 0.6);
      float body = smoothstep(th + 0.05, th + 0.5, n);
      vec3 cc = mix(uCloudLit, uCloudShade, body * 0.75);
      cc = mix(cc, cc + uGlow * 0.55, lit * uGlowK);
      col = mix(col, cc, c * 0.92);
    }
    col = mix(col, uHorizon, uHaze * (1.0 - smoothstep(0.0, 0.55, h))); // 雾霭吞没低空
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Atmosphere {
  constructor(scene, env, config) {
    this.scene = scene; this.env = env; this.config = config;
    this.kind = "snow";
    const w = WEATHER[this.kind];
    // 当前值（逐帧趋近靶值）
    this.cur = { cloud: w.cloud, precip: config.weather.snowfall ?? w.precip, fog: w.fog, dim: w.dim, wind: config.weather.wind ?? w.wind, windDir: config.weather.windDirection ?? 0 };
    this.target = { ...this.cur, windDir: this.cur.windDir };
    this.snowCover = 1;          // 竹叶积雪量（开场即雪竹）
    this.rockSnow = 1;           // 石面积雪残量（开场满雪；升温/暖雨即化，见 update）
    this.sunEl = 0; this.dayF = 0; this.twi = 0; this.hour = 6; this.isNight = false;
    this.tint = new THREE.Color(1, 1, 1);
    this.fogColor = new THREE.Color();
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.moonDir = new THREE.Vector3(0, -1, 0);
    this._basic = new Map();     // 不受灯光影响的材质 → 基色（昼夜调色用）
    this._scanCd = 0; this._time = 0;

    this.uniforms = {
      uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
      uSunDir: { value: this.sunDir }, uMoonDir: { value: this.moonDir },
      uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
      uTime: { value: 0 }, uCloud: { value: 0.5 }, uGlowK: { value: 0 }, uStars: { value: 0 },
      uSunK: { value: 1 }, uMoonK: { value: 0 }, uHaze: { value: 0 }, uWind: { value: new THREE.Vector2(0.004, 0.002) },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(220, 40, 20),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    this.dome.renderOrder = -1000; this.dome.frustumCulled = false; this.dome.name = "ie-sky-dome";
    scene.add(this.dome);
    this._windOffset = new THREE.Vector2();
  }

  /** 换天气：只改靶值，过渡由 update 完成 */
  setWeather(kind, { wind, windDir } = {}) {
    if (!WEATHER[kind]) return false;
    this.kind = kind;
    const w = WEATHER[kind];
    this.target.cloud = w.cloud; this.target.precip = w.precip; this.target.fog = w.fog; this.target.dim = w.dim;
    this.target.wind = THREE.MathUtils.clamp(wind ?? w.wind, Math.max(0, w.wind - 0.25), Math.min(1.2, w.wind + 0.25));
    if (Number.isFinite(windDir)) this.target.windDir = ((windDir % 360) + 360) % 360;
    return true;
  }

  /** dtReal：现实秒（过渡手感）；dtWorld：世界秒（积雪消长）；hour：当前时辰 */
  update(dtReal, dtWorld, hour, camera) {
    this._time += dtReal; this.hour = hour;
    const w = WEATHER[this.kind], cur = this.cur, tg = this.target, wc = this.config.weather;
    const k = Math.min(1, dtReal / 5); // ≈15 秒到位
    for (const key of ["cloud", "fog", "dim", "wind"]) cur[key] += (tg[key] - cur[key]) * k;
    let dd = ((tg.windDir - cur.windDir + 540) % 360) - 180;
    cur.windDir = (cur.windDir + dd * k + 360) % 360;
    // 雨雪互换：气温符号不同须先歇再起
    const wantRain = w.temp > 0, isRain = wc.temperature > 0;
    let precipTarget = tg.precip;
    if (tg.precip > 0.02 && wantRain !== isRain) {
      if (cur.precip > 0.06) precipTarget = 0; else wc.temperature = w.temp;
    } else if (tg.precip <= 0.02 && cur.precip <= 0.03) wc.temperature = w.temp;
    cur.precip += (precipTarget - cur.precip) * Math.min(1, dtReal / 3.5);
    wc.snowfall = cur.precip < 0.02 ? 0 : cur.precip;
    wc.wind = cur.wind; wc.windDirection = cur.windDir;

    // 积雪消长
    const snowing = wc.temperature <= 0 && cur.precip > 0.3;
    const rate = snowing ? 1 / 70 : (wc.temperature > 0 && cur.precip > 0.3) ? -1 / 40 : this.kind === "clear" && !this.isNight ? -1 / 150 : this.kind === "wind" ? -1 / 200 : 0;
    this.snowCover = THREE.MathUtils.clamp(this.snowCover + rate * dtWorld, 0, 1);

    // 石面积雪（主石台 / 石包 / 石顶）：气温 ≤ 0 降雪时积，气温升到 0℃ 以上即开始消融，暖雨冲刷更快。
    // 与竹叶 snowCover 分开记账：石面存雪更久，且只认气温（夜里转暖也照化）。
    {
      const temp = wc.temperature;
      const rockFall = temp <= 0 && cur.precip > 0.12 ? Math.min(1, cur.precip / 1.4) / 55 : 0; // ≈55 秒积满
      let rockMelt = 0;
      if (temp > 0) {
        rockMelt = 1 / 150 + (temp / 3) / 130; // 3℃ 晴 ≈70 秒化尽，1℃ ≈110 秒
        if (cur.precip > 0.3) rockMelt *= 2.2;   // 暖雨冲刷
      }
      this.rockSnow = THREE.MathUtils.clamp(this.rockSnow + (rockFall - rockMelt) * dtWorld, 0, 1);
      if (this.env && this.env.setRockSnow) this.env.setRockSnow(this.rockSnow);
    }

    // —— 日月 ——
    const a = ((hour - 6) / 12) * Math.PI;                // 06 时=0（东地平）→ 18 时=π（西地平）
    this.sunDir.set(Math.cos(a) * 0.86, Math.sin(a), -0.5).normalize();
    this.moonDir.set(Math.cos(a + Math.PI) * 0.8, Math.sin(a + Math.PI) * 0.9, -0.55).normalize();
    const el = this.sunDir.y;
    this.sunEl = el;
    const dayF = this.dayF = smooth(-0.12, 0.3, el);
    const twi = this.twi = (1 - smooth(0.0, 0.42, Math.abs(el))) * smooth(-0.3, -0.02, el + 0.12);
    const morning = hour < 12;
    this.isNight = el < -0.1;
    const clearF = 1 - cur.cloud * 0.85;                   // 云吃掉直射光与霞色
    const glowF = 0.12 + 0.88 * clearF;                   // 阴云下霞色黯淡

    const u = this.uniforms;
    u.uZenith.value.copy(PAL.nightZenith).lerp(PAL.dayZenith, dayF).lerp(morning ? PAL.dawnZenith : PAL.duskZenith, twi * 0.75 * glowF);
    u.uHorizon.value.copy(PAL.nightHorizon).lerp(PAL.dayHorizon, dayF).lerp(morning ? PAL.dawnHorizon : PAL.duskHorizon, twi * glowF * 0.82);
    const grey = _c1.copy(PAL.overcast).multiplyScalar(0.25 + 0.75 * dayF);
    const greyK = Math.max(cur.cloud - 0.35, 0) * 0.85 + Math.min(cur.fog * 9, 0.5);
    u.uZenith.value.lerp(grey, Math.min(greyK, 0.85));
    u.uHorizon.value.lerp(grey, Math.min(greyK * 0.8, 0.8));
    u.uGlow.value.copy(morning ? PAL.dawnGlow : PAL.duskGlow);
    u.uGlowK.value = twi * glowF;
    u.uStars.value = (1 - smooth(-0.25, -0.05, el)) * clearF;
    u.uSunK.value = smooth(-0.06, 0.04, el) * clearF;
    u.uMoonK.value = (1 - smooth(-0.15, 0.0, el)) * (0.3 + 0.7 * clearF);
    u.uCloud.value = Math.max(cur.cloud, twi * 0.42);       // 晨昏必有云可染
    u.uCloudLit.value.copy(PAL.cloudNight).lerp(PAL.cloudDay, dayF).lerp(morning ? PAL.dawnCloud : PAL.duskCloud, twi * 0.8 * glowF);
    u.uCloudShade.value.copy(PAL.cloudNight).multiplyScalar(0.7).lerp(PAL.cloudShadeDay, dayF).lerp(grey, Math.min(cur.cloud, 0.6));
    u.uHaze.value = Math.min(cur.fog * 16, 0.92);
    const dir = (cur.windDir * Math.PI) / 180;
    this._windOffset.x += Math.sin(dir) * (0.004 + cur.wind * 0.02) * dtReal;
    this._windOffset.y += Math.cos(dir) * (0.004 + cur.wind * 0.02) * dtReal;
    u.uWind.value.copy(this._windOffset); // 云位移已按风积分
    u.uTime.value = this._time;           // 仅作星闪相位
    if (camera) this.dome.position.copy(camera.position);

    // 雾色 = 地平色；背景兜底
    this.fogColor.copy(u.uHorizon.value);
    if (this.scene.fog) { this.scene.fog.color.copy(this.fogColor); this.scene.fog.density = cur.fog + (this.isNight ? 0.002 : 0); }
    if (this.scene.background?.isColor) this.scene.background.copy(this.fogColor);

    // —— 三盏灯 ——
    const env = this.env, sun = env.sun;
    if (sun) {
      const sunK = smooth(-0.04, 0.22, el), moonK = (1 - smooth(-0.16, -0.04, el)) * smooth(0.0, 0.25, this.moonDir.y);
      const useSun = sunK >= 0.001 || moonK < 0.001;
      const d = useSun ? this.sunDir : this.moonDir;
      sun.position.set(d.x, Math.max(d.y, 0.08), d.z).multiplyScalar(46);
      if (useSun) {
        sun.color.copy(PAL.sunLow).lerp(PAL.sunHigh, smooth(0.05, 0.5, el));
        sun.intensity = 1.9 * sunK * (0.25 + 0.75 * clearF) * (0.6 + 0.4 * cur.dim);
      } else {
        sun.color.copy(PAL.moon);
        sun.intensity = 0.55 * moonK * (0.3 + 0.7 * clearF);
      }
      env.waterUniforms?.uSunDir.value.copy(d).setY(Math.max(d.y, 0.1)).normalize();
    }
    if (env.skyFill) {
      env.skyFill.color.copy(PAL.hemiSkyNight).lerp(PAL.hemiSkyDay, dayF).lerp(u.uGlow.value, twi * 0.25);
      env.skyFill.groundColor.copy(PAL.hemiGroundNight).lerp(PAL.hemiGroundDay, dayF);
      env.skyFill.intensity = (THREE.MathUtils.lerp(0.3, 0.85, dayF) + twi * 0.18) * (0.75 + 0.25 * cur.dim);
    }
    if (env.rim) env.rim.intensity = THREE.MathUtils.lerp(0.14, 0.5, dayF) * cur.dim;

    // —— 不受灯光影响的材质：统一调色 ——
    this.tint.copy(PAL.tintNight).lerp(_c1.setRGB(1, 1, 1), dayF).lerp(PAL.tintWarm, twi * 0.5 * clearF).multiplyScalar(0.72 + 0.28 * cur.dim);
    env.waterUniforms?.uTint.value.copy(this.tint);
    env.waterUniforms?.uSkyRef.value.copy(u.uHorizon.value).lerp(u.uZenith.value, 0.35);
    this._scanCd -= dtReal;
    if (this._scanCd <= 0) { this._scanCd = 2.5; this._scanBasic(); }
    for (const [mat, base] of this._basic) mat.color.copy(base).multiply(this.tint);
  }

  _scanBasic() {
    this.scene.traverse((o) => {
      const m = o.material;
      if (!m || Array.isArray(m) || o === this.dome) return;
      if ((m.isMeshBasicMaterial || m.isPointsMaterial || m.isLineBasicMaterial) && !this._basic.has(m)) this._basic.set(m, m.color.clone());
    });
  }

  /** 生长用环境因子 */
  get light() { return THREE.MathUtils.lerp(0.3, 1, this.dayF) * (0.6 + 0.4 * this.cur.dim); }
  get moisture() { return WEATHER[this.kind].moisture; }
  describeSky() {
    if (this.twi > 0.35 && this.cur.cloud < 0.8) return this.hour < 12 ? "朝云染红了东边的天" : "晚霞烧红了西边的天";
    if (this.isNight) return this.cur.cloud < 0.5 ? "夜色深沉，月光清冷，星子满天" : "夜色深沉，云遮了月";
    if (this.sunEl < 0.02) return this.hour < 12 ? "天色将明" : "暮色四合";
    return this.sunEl > 0.75 ? "日头正高" : this.hour < 12 ? "晨光斜照" : "日影西斜";
  }
}
const _c1 = new THREE.Color();
