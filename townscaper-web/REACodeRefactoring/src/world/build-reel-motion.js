/**
 * build-reel-motion.js — 第 56 批 C09-D 线框构建 → 着色 → 换岛的动层（r65 先静后动拆分，自 build-reel-c09.js）。
 * 只读静层（build-reel-still.js 的冻结计划 + 每轮冻结笔画）：笔画逐笔揭示（stroke-reveal-c09 错峰 + 弧长裁剪）、
 * 阶段切换时的可见性 / 背景、着色段转镜、rAF 播放。只往 view.scene 里加一个 Group，退出时还原。
 */
import * as THREE from 'three';
import { createStrokeReveal3D } from '../core/stroke-reveal-c09.js';

/** plan = reelPlan(...)；buildRound(r) = 静层第 r 轮（assembleReelRound）。 */
export function attachReelMotion(view, plan, buildRound) {
  const { P, phases, roundLen } = plan;
  const group = new THREE.Group();
  group.name = 'build-reel-c09';
  const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(P.line), transparent: true, opacity: 0.95, depthTest: false });
  const geo = new THREE.BufferGeometry();
  const lines = new THREE.LineSegments(geo, mat);
  lines.renderOrder = 999;
  lines.frustumCulled = false;
  group.add(lines);
  view.scene.add(group);

  const saved = { bg: view.scene.background?.clone?.() ?? null, vis: new Map(), yaw: view.yaw, pitch: view.pitch };
  for (const o of view.scene.children) if (o !== group) saved.vis.set(o, o.visible);

  let round = -1, reveal = null, strokes = [], buf = null, segCount = 0, seed = P.seeds[0], lastPhase = null;

  function regenerate(r) {
    const still = buildRound(r);
    seed = still.seed;
    strokes = still.strokes;
    reveal = createStrokeReveal3D({ strokes, duration: P.wire, stagger: 0.7, order: 'random', seed, ease: 'smooth' });
    segCount = still.segCount;
    buf = new Float32Array(segCount * 6);
    geo.setAttribute('position', new THREE.BufferAttribute(buf, 3));
    round = r;
  }

  function fill(t) {
    let n = 0;
    for (const s of reveal.sampleAt(t)) {
      const p = s.points;
      for (let i = 1; i < p.length && n < segCount; i++, n++) {
        buf.set(p[i - 1], n * 6); buf.set(p[i], n * 6 + 3);
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.setDrawRange(0, n * 2);
    return n;
  }

  function showWorld(on) {
    for (const [o, v] of saved.vis) o.visible = on ? v : false;
    if (view.scene.background) view.scene.background.set(on ? (saved.bg ?? P.bg) : P.bg);
  }

  let time = 0, info = {};
  function seek(t) {
    time = Math.max(0, t);
    const r = Math.floor(time / roundLen);
    if (r !== round) regenerate(r);
    let lt = time - r * roundLen, phase = phases[phases.length - 1][0], local = 0, dur = 1;
    for (const [name, d] of phases) { if (lt < d) { phase = name; local = lt; dur = d; break; } lt -= d; }
    let drawn = 0;
    if (phase === 'wire') { showWorld(false); lines.visible = true; mat.opacity = 0.95; drawn = fill(local); }
    else if (phase === 'hold') { showWorld(false); lines.visible = true; mat.opacity = 0.95; drawn = fill(P.wire); }
    else {
      showWorld(true);
      // 着色后笼线还叠一会（cage），然后淡出
      const fade = P.overlay > 0 ? Math.max(0, 1 - Math.max(0, local - P.overlay * 0.7) / (P.overlay * 0.3)) : 0;
      lines.visible = fade > 0.01; mat.opacity = 0.55 * fade;
      if (lines.visible) drawn = fill(P.wire);
      if (P.orbit) { view.yaw = saved.yaw + local * P.orbit; if (P.pitchTo) view.pitch = saved.pitch + (P.pitchTo - saved.pitch) * Math.min(1, local / dur) * (r % 2 ? 1 : 0); view.updateCamera(); }
    }
    if (phase !== lastPhase && phase !== 'color') { view.yaw = saved.yaw; view.pitch = saved.pitch; view.updateCamera(); }
    lastPhase = phase;
    const st = phase === 'color' ? null : reveal.statsAt(phase === 'wire' ? local : P.wire);
    info = { time, round, seed, phase, local, strokes: strokes.length, segments: segCount, drawnSegments: drawn, ratio: st ? st.ratio : 1, started: st?.started ?? strokes.length, worldVisible: phase === 'color', overlay: lines.visible && phase === 'color' };
    return info;
  }

  let raf = 0, playing = false, last = 0;
  function loop(ts) {
    if (!playing) return;
    const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0;
    last = ts;
    seek(time + dt);
    raf = requestAnimationFrame(loop);
  }
  function play() { playing = true; last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
  function pause() { playing = false; cancelAnimationFrame(raf); }
  function dispose() {
    pause(); view.scene.remove(group); geo.dispose(); mat.dispose(); showWorld(true);
    view.yaw = saved.yaw; view.pitch = saved.pitch; view.updateCamera();
  }
  /** 第 r 轮某阶段某进度的时刻（截图定格用）。 */
  function timeOf(r, phase, norm = 1) {
    let t = r * roundLen;
    for (const [name, d] of phases) { if (name === phase) return t + d * Math.max(0, Math.min(0.999, norm)); t += d; }
    throw new RangeError('unknown phase ' + phase);
  }
  seek(0);
  return { preset: P, phases, roundLen, seek, play, pause, dispose, timeOf, get info() { return info; }, get strokes() { return strokes; }, group };
}
