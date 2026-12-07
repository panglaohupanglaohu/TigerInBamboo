/**
 * sphere-stages-motion.js — 星球阶段时间线的动层（r65 先静后动拆分，自 sphere-stages.js）。
 * 只读静层（sphere-stages-still.js 的 STAGES / prepareStages 冻结结果）与球的逐迭代快照，按播放时刻 t 取一帧。
 *
 * Timeline t ∈ [0, 5]:
 *   0–1 random → spaced   spacing iterations (steps.spacingFrames)
 *   1–2 triangulate       faces appear in projection-radius order (rank = latest-inserted corner)
 *   2–3 relax             relax iterations (steps.relaxFrames), faces kept
 *   3–4 Delaunay repair   relax broke the empty-circle property on a few faces (red), Lawson
 *                         flips repair them (green = new edges) — planet-town.js flipToDelaunay
 *   4–5 planet            the page shows the tile planet (cells = dual of the triangles)
 */
import { STAGES } from './sphere-stages-still.js';

/** Frame at time t: { stage, label, progress, points, tris, red, green }. */
export function sphereStageFrame(sphere, prep, t) {
  if (!Number.isFinite(t)) throw new RangeError('Invalid stage time');
  t = Math.max(0, Math.min(5, t));
  const st = sphere.steps, k = Math.min(4, Math.floor(t)), p = t - k;
  const pick = (frames, q) => frames.length ? frames[Math.min(frames.length - 1, Math.floor(q * frames.length))] : null;
  const S = STAGES[k];
  if (k === 0) return { stage: S.id, label: S.label, progress: p, points: p <= 0 ? st.random : pick(st.spacingFrames, p) ?? st.spaced, tris: [], red: [], green: [] };
  if (k === 1) { const m = Math.round(p * prep.reveal.length); return { stage: S.id, label: S.label, progress: p, points: st.triangulated, tris: prep.reveal.slice(0, m).map((i) => sphere.tris[i]), red: [], green: [], faces: m }; }
  if (k === 2) return { stage: S.id, label: S.label, progress: p, points: pick(st.relaxFrames, p) ?? st.relaxed, tris: sphere.tris, red: [], green: [] };
  if (k === 3) return p < .5
    ? { stage: S.id, label: S.label + `：${prep.bad.length} 个面违例`, progress: p, points: st.relaxed, tris: sphere.tris, red: prep.badEdges, green: [] }
    : { stage: S.id, label: S.label + `：翻 ${prep.fixed.flips} 条边`, progress: p, points: st.relaxed, tris: prep.fixed.tris, red: [], green: prep.newEdges };
  return { stage: S.id, label: S.label, progress: p, points: st.relaxed, tris: prep.fixed.tris, red: [], green: [] };
}
