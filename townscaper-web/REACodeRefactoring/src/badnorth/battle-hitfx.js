// 第 62 批（自创接线）：hit-fx.js（1092709665199345664 闪红 + 870558914345041921 白尘）→ 主战斗 battle.js。
// 原版 REACode 只有 engine/hitfxlab 的 2D 画布演示，没接 3D 战斗；这里是按原作画面自己设计的接法：
//   · 闪红：命中那一刻「整队」（衣、头盔、盾，连同 g3 骨架的双臂）按 flashTint 推成受击红，flashAmount 包络 0.36s 满值 → 0.79s 归零；
//   · 白尘：drawDustPuff 预烘成 4 张（不同 seed）软边圆瓣贴图，Sprite 挂在命中点胸口高，按 dustDiameter 0.5s 内 27→40（1.48×）长大后消失。
// 不消耗全局 Math.random（种子化战局与关掉时逐位相同）；没有画布（node）时只记状态不建 Sprite。
import * as THREE from 'three';
import { flashAmount, flashTint, dustDiameter, drawDustPuff, DUST } from './hit-fx.js';

let fxSeed = 0x51f3a;
function withPrivateRandom(fn) {
  const g = Math.random; let s = fxSeed; Math.random = () => { s = (Math.imul(s, 48271) + 1) >>> 0; return s / 4294967296; };
  try { return fn(); } finally { fxSeed = s; Math.random = g; }
}

/** 白尘团在世界里的包围盒边长：片子 420² 画幅里 27px ≈ 半个单位身高 → 单位 bodyScale=1 时 0.075。 */
export const PUFF_WORLD = 0.075 / DUST.d0;
const MAX_PUFFS = 48, TEX = 128, BAKE_T = DUST.life * 0.9, BAKE_D = dustDiameter(BAKE_T);

function makeCanvas(n) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(n, n);
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = c.height = n; return c; }
  return null;
}

export class BattleHitFx {
  constructor(group, opts = {}) {
    this.group = group;
    this.enabled = opts.enabled !== false;
    this.textures = null; this.sprites = []; this._toCam = new THREE.Vector3();
    this.reset();
  }

  reset() {
    this.flash = new WeakMap();      // squad（或无队单位）→ 命中时刻
    this.puffs = [];
    this.stats = { flashes: 0, puffs: 0, live: 0, tinted: 0, maxAmt: 0 };
    for (const sp of this.sprites) sp.visible = false;
  }

  /** 命中钩子：只给真掉了血的命中（dmg>0）调用。 */
  onHit(v, t, scale = 1, yOffset = 0) {
    if (!this.enabled) return;
    this.flash.set(v.squad ?? v, t);
    this.stats.flashes++;
    if (this.puffs.length >= MAX_PUFFS) this.puffs.shift();
    this.puffs.push({ x: v.x, y: v.y + yOffset + 0.13 * scale, z: v.z, t0: t, scale, seed: this.stats.puffs & 3 });
    this.stats.puffs++;
  }

  /** 该单位所在队伍当前的闪红量（0 = 不闪）。 */
  amount(u, t) {
    if (!this.enabled) return 0;
    const t0 = this.flash.get(u.squad ?? u);
    return t0 == null ? 0 : flashAmount(t - t0);
  }

  /** 原地把 THREE.Color 推成受击红（flashTint 在 sRGB 0–255 上定义）。 */
  tint(col, amt) {
    if (!(amt > 0)) return col;
    const c = col.getRGB(this._rgb ??= { r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    const [r, g, b] = flashTint(c.r * 255, c.g * 255, c.b * 255, amt);
    this.stats.tinted++; if (amt > this.stats.maxAmt) this.stats.maxAmt = amt;
    return col.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  }

  #bake() {
    if (this.textures !== null) return this.textures;
    this.textures = [];
    for (let seed = 0; seed < 4; seed++) {
      const cv = makeCanvas(TEX); if (!cv) return (this.textures = []);
      const ctx = cv.getContext('2d');
      // 按 d1（最大直径）画满画布：Sprite 缩放 = dustDiameter / d1
      drawDustPuff(ctx, TEX / 2, TEX / 2, BAKE_T, { scale: (TEX * 0.92) / DUST.d1, alpha: 1, seed: seed + 3 });
      const tex = withPrivateRandom(() => new THREE.CanvasTexture(cv));
      tex.colorSpace = THREE.SRGBColorSpace;
      this.textures.push(tex);
    }
    return this.textures;
  }

  /** 每帧：过期的尘团出列，活着的按 dustDiameter 缩放、末 5% 淡出。 */
  update(t, camera = null) {
    this.puffs = this.puffs.filter((p) => t - p.t0 < DUST.life);
    this.stats.live = this.puffs.length;
    const tex = this.puffs.length ? this.#bake() : this.textures;
    let used = 0;
    if (tex?.length) {
      for (const p of this.puffs) {
        const age = t - p.t0, d = dustDiameter(age);
        if (!d) continue;
        let sp = this.sprites[used];
        if (!sp) {
          sp = withPrivateRandom(() => new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false })));
          sp.renderOrder = 30; sp.frustumCulled = false; sp.name = 'hitfx-dust';
          this.group.add(sp); this.sprites.push(sp);
        }
        const map = tex[p.seed % tex.length];
        if (sp.material.map !== map) { sp.material.map = map; sp.material.needsUpdate = true; }
        // 贴图里的尘团包围盒 = TEX·0.92·(BAKE_D/d1) 像素 → Sprite 边长换算成世界包围盒 d·PUFF_WORLD
        const u = age / DUST.life, w = d * PUFF_WORLD * p.scale / (0.92 * BAKE_D / DUST.d1);
        sp.scale.set(w, w, 1);
        sp.position.set(p.x, p.y, p.z);
        // 尘团是盖在人物前面的一层（原片里人物有描边、尘团没有、且不被人物挡）：往相机方向挪出身体
        if (camera) sp.position.addScaledVector(this._toCam.subVectors(camera.position, sp.position).normalize(), 0.08 * p.scale);
        sp.material.opacity = u < 0.95 ? 1 : Math.max(0, 1 - (u - 0.95) / 0.05);
        sp.visible = true; used++;
      }
    }
    for (let i = used; i < this.sprites.length; i++) this.sprites[i].visible = false;
    this.stats.sprites = used;
  }
}
