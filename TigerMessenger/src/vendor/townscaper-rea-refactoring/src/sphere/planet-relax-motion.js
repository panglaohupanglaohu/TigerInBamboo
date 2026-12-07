// r56 C08 · 1769641473895432220 防蘑菇化松弛回放的动层（r65 先静后动拆分，自 planet-relax-c08.js）。
// 只读静层（planet-relax-still.js 的 buildRelaxStill 冻结快照表）：播放头 t 每秒走 1/5、过 1.25 回卷，
// 换帧时把静层给的陆地网格 / 顶环线框换进真实 View；?relaxT=0..1 定格。
import { relaxFrameMesh } from './planet-relax-still.js';

/** planet.html?relaxanim=1 的挂件：真实 View 里逐帧替换陆地几何 + 顶环线框；?relaxT=0..1 定格 */
export function installRelaxMotion({ THREE, demo, Q }, still) {
  const frames = still.frames;
  const outline = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .95, depthTest: true }));
  const label = document.createElement('div');
  label.style.cssText = 'position:fixed;right:16px;top:16px;background:rgba(255,255,255,.92);color:#1d2f36;border-radius:10px;padding:8px 12px;font:12.5px/1.5 system-ui,sans-serif;max-width:340px';
  document.body.appendChild(label);
  let idx = -1, t = Q.has('relaxT') ? Math.max(0, Math.min(1, Number(Q.get('relaxT')) || 0)) : 0, playing = !Q.has('relaxT');
  const setFrame = (i) => {
    i = Math.max(0, Math.min(frames.length - 1, i)); if (i === idx) return; idx = i;
    const { frame: f, mesh: m, outline: o } = relaxFrameMesh(still, i), land = demo.land;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(m.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(m.color, 3));
    if (land) { land.geometry.dispose(); land.geometry = g; }
    outline.geometry.dispose(); outline.geometry = new THREE.BufferGeometry();
    outline.geometry.setAttribute('position', new THREE.Float32BufferAttribute(o.position, 3));
    outline.geometry.setAttribute('color', new THREE.Float32BufferAttribute(o.color, 3));
    api.current = { i, iters: f.iters, solver: f.solver, ratio: f.ratio, minArea: f.report.minAreaRatio, maxArea: f.report.maxAreaRatio, counts: o.counts };
    label.innerHTML = `<b>防蘑菇化松弛过程</b>（1769641473895432220）<br>帧 ${i + 1}/${frames.length} · ${f.solver === 'radial' ? '纯径向（未松弛）' : f.solver === 'shape' ? '整片相似收缩（r55 末帧）' : `弹簧迭代 ${f.iters} 次`}<br>` +
      `高台面积比 <b>${f.ratio.toFixed(2)}</b> · 顶环：<span style="color:#c33">红 ${o.counts.red}</span> / <span style="color:#a80">黄 ${o.counts.yellow}</span> / <span style="color:#178">青 ${o.counts.cyan}</span>（红=仍蘑菇化，青=已到期望大小）`;
  };
  const api = { frames, setFrame, get playing() { return playing; }, set playing(v) { playing = !!v; }, current: null };
  window.planetRelaxAnim = api;
  setFrame(Math.round(t * (frames.length - 1)));
  let last = performance.now();
  const tick = () => {
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
    if (playing) { t += dt / 5; if (t > 1.25) t = 0; setFrame(Math.round(Math.min(1, t) * (frames.length - 1))); }
    if (outline.parent !== demo.world) demo.world.add(outline);   // show() clears the group on every UI event
    requestAnimationFrame(tick);
  };
  tick();
  return api;
}
