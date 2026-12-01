/**
 * r62-layers.js — 第 62 批显示层工厂（主线程）。
 *   animrig   岸边对打位：守军（剑盾）与来袭者（斧 / 弓轮换）按 keyframe-rig 片段表循环出招，
 *             小人用 badnorth/rig-figure.js（与主战斗实例批同几何、同 rigMatrices）。
 */
import * as THREE from 'three';
import { duelSites } from './r58-nav.js';
import { top } from './ops.js';
import { sampleAnim, ANIM_CLIPS } from '../core/keyframe-rig.js';
import { RigFigure } from '../badnorth/rig-figure.js';

const Lh = (host) => host.levelHeight ?? 0.5;
// 守军 / 来袭者的出招表：[片段, 时长]，两人错开半拍（一人 slash 时对方 block → hit）
const SEQ_A = [['idle', .8], ['slash', .5], ['block', .35], ['idle', .5], ['thrust', .45], ['hit', .3]];
const SEQ_B = [['walk', .8], ['block', .35], ['hit', .3], ['slash', .5], ['idle', .5], ['stun', .9], ['idle', .4]];
const durOf = (n, d) => d || (ANIM_CLIPS[n].loop ? ANIM_CLIPS[n].period ?? .8 : ANIM_CLIPS[n].duration ?? .5);
const seqAt = (seq, t) => {
  const s = seq.filter(([n]) => ANIM_CLIPS[n]), total = s.reduce((a, [n, d]) => a + durOf(n, d), 0);
  let x = t % total;
  for (const [n, d0] of s) { const d = durOf(n, d0); if (x < d) return { clip: n, k: ANIM_CLIPS[n].loop ? x / (ANIM_CLIPS[n].period ?? .8) : x / d }; x -= d; }
  return { clip: 'idle', k: 0 };
};

export const FACTORIES = {
  animrig(host) {
    const g = new THREE.Group(); g.name = 'r62-anim-rig'; host.scene.add(g);
    let figs = [], T = 0;
    const clear = () => { for (const f of figs) { g.remove(f.fig.group); f.fig.dispose(); } figs = []; };
    const base = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const pose = () => {
      for (const f of figs) {
        const { clip, k } = seqAt(f.seq, T + f.offset), ch = sampleAnim(clip, k);
        q.setFromEuler(e.set(0, f.face, 0)); base.compose(p.set(f.x, f.y, f.z), q, s.setScalar(f.scale));
        f.fig.pose(ch, { base }); f.clip = clip;
      }
    };
    return {
      refresh(w) {
        clear(); T = 0;
        const cells = w.grid.cells, L = Lh(host);
        duelSites(w).forEach((d, i) => {
          const a = cells[d.a], b = cells[d.b], y = top(w, d.a) * L;
          const dx = b.cx - a.cx, dz = b.cz - a.cz, len = Math.hypot(dx, dz) || 1, face = Math.atan2(dx, dz);
          const mid = (t) => ({ x: a.cx + dx * t, z: a.cz + dz * t });
          const scale = Math.min(3, len * 2.2);
          const A = mid(.3), B = mid(.7);
          figs.push({ fig: new RigFigure({ weapon: 'sword' }), seq: SEQ_A, offset: i * .37, face, x: A.x, z: A.z, y, scale });
          figs.push({ fig: new RigFigure({ body: '#4a6a8a', head: '#d9cdb4', shield: '#3c4f66', weapon: i % 2 ? 'bow' : 'axe' }), seq: SEQ_B, offset: i * .37, face: face + Math.PI, x: B.x, z: B.z, y, scale });
        });
        for (const f of figs) g.add(f.fig.group);
        pose();
      },
      update(dt = 1 / 60) { T += dt; pose(); },
      dispose: () => { clear(); host.scene.remove(g); },
      get count() { return figs.length; },
      get clips() { return figs.map((f) => f.clip); },
    };
  },
};
