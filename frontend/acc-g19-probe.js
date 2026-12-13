// Supervisor acceptance probe g19: 200s, errors/fps/bones/pounce. Overlay #acc-out + window.__acc
(() => {
  if (window.__acc) return 'already';
  const A = window.__acc = { t0: performance.now(), errors: [], consoleErrors: [], frames: 0, frameMs: 0, maxFrame: 0, over100: 0, over50: 0,
    stages: [], lastStage: null, samples: [], unit: {}, forced: null, done: false, summary: null };
  addEventListener('error', e => A.errors.push(String(e.message || e.error || e).slice(0, 300)));
  addEventListener('unhandledrejection', e => A.errors.push('unhandled: ' + String(e.reason && e.reason.message || e.reason).slice(0, 300)));
  const ce = console.error.bind(console);
  console.error = (...a) => { A.consoleErrors.push(a.map(x => String(x && x.message || x)).join(' ').slice(0, 300)); ce(...a); };
  const out = document.createElement('pre'); out.id = 'acc-out';
  out.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;background:rgba(0,0,0,.82);color:#9f9;font:11px monospace;padding:8px;max-width:46vw;white-space:pre-wrap';
  document.body.appendChild(out);
  let last = performance.now();
  const raf = now => { const d = now - last; last = now; if (d > 0 && d < 5000) { A.frames++; A.frameMs += d; A.maxFrame = Math.max(A.maxFrame, d); if (d > 100) A.over100++; if (d > 50) A.over50++; } if (!A.done) requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  const dbg = () => window.__dbg || {};
  const boneStats = animal => {
    if (!animal || !animal.entity || !animal.entity.boneMap) return null;
    const v = animal.group.position.clone(); let mnx=1e9,mxx=-1e9,mnz=1e9,mxz=-1e9,mny=1e9,mxy=-1e9,nan=0;
    for (const b of animal.entity.boneMap.values()) { try { b.getWorldPosition(v); } catch(e){ continue; }
      if (!Number.isFinite(v.x+v.y+v.z)) { nan++; continue; }
      mnx=Math.min(mnx,v.x);mxx=Math.max(mxx,v.x);mnz=Math.min(mnz,v.z);mxz=Math.max(mxz,v.z);mny=Math.min(mny,v.y);mxy=Math.max(mxy,v.y); }
    const feet = {}; for (const f of ['FLFoot','FRFoot','BLFoot','BRFoot']) { const b = animal.entity.boneMap.get(f); if (b) { b.getWorldPosition(v); feet[f]=[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(2)]; } }
    const neck = animal.entity.boneMap.get('Neck'), head = animal.entity.boneMap.get('Head');
    return { diag: +Math.hypot(mxx-mnx, mxz-mnz).toFixed(2), dx: +(mxx-mnx).toFixed(2), dz: +(mxz-mnz).toFixed(2), yMin:+mny.toFixed(2), yMax:+mxy.toFixed(2), nan, feet,
      neckY: neck?+neck.rotation.y.toFixed(3):null, headY: head?+head.rotation.y.toFixed(3):null, neckZ: neck?+neck.rotation.z.toFixed(3):null, headZ: head?+head.rotation.z.toFixed(3):null };
  };
  // unit: exact g18 repro - _takeOff leaves _flight null; and no-interface prey
  try { const t = dbg().tiger, gp = t.group.position;
    const mk = extra => Object.assign({ group:{visible:true}, state:'觅食', pos: gp.clone().add({x:6,y:0,z:0}), _flight:null }, extra);
    const r1 = t._beginPounce(mk({ _takeOff(){}, _escapeTarget(){ return gp.clone().add({x:12,y:1,z:0}); } }), gp, {});
    A.unit.nullFlight = r1 ? { ok:true, stage:r1.stage, dur:r1.dur, leapFinite: Number.isFinite(r1.leapTo.x+r1.leapTo.y+r1.leapTo.z) } : { ok:false, ret:null };
    const r2 = t._beginPounce(mk({}), gp, {});
    A.unit.noInterface = r2 ? { ok:true, stage:r2.stage, dur:r2.dur } : { ok:false, ret:null };
    const r3 = t._beginPounce(null, gp, {}); A.unit.nullPrey = { ok: r3 === null };
  } catch (e) { A.unit.error = String(e && e.message || e); }
  const iv = setInterval(() => {
    const el = (performance.now() - A.t0) / 1000, { tiger, cub, pheasants } = dbg();
    if (!tiger) return;
    tiger.huntArmed = true;
    const stage = tiger._hunt ? tiger._hunt.stage : null;
    if (stage !== A.lastStage) { A.stages.push([+el.toFixed(1), stage]); A.lastStage = stage; }
    // force real pounce if none by 110s: place tiger 7m from a live pheasant
    if (el > 110 && !A.forced && !A.stages.some(s => s[1] === 'pounce') && pheasants && pheasants.length) {
      const p = pheasants.find(x => x && x.pos && x.state !== '被获' && x.group && x.group.visible !== false);
      if (p) { tiger.group.position.x = p.pos.x + 7; tiger.group.position.z = p.pos.z; tiger.group.rotation.y = Math.atan2(p.pos.x - tiger.group.position.x, p.pos.z - tiger.group.position.z);
        tiger._hunt = null; tiger._huntCd = 0; A.forced = +el.toFixed(1); }
    }
    if (A.samples.length === 0 || el - A.samples[A.samples.length-1].t >= 1) {
      const ts = boneStats(tiger), cs = boneStats(cub);
      A.samples.push({ t:+el.toFixed(1), state:(document.getElementById('tiger-state')||{}).textContent, stage,
        tp:[+tiger.group.position.x.toFixed(1),+tiger.group.position.y.toFixed(2),+tiger.group.position.z.toFixed(1)],
        cubDist: cub ? +tiger.group.position.distanceTo(cub.group.position).toFixed(1) : null, tiger: ts, cub: cs });
    }
    const fps = A.frames / Math.max(el, 0.1);
    out.textContent = 'ACC g19 t=' + el.toFixed(0) + 's fps=' + fps.toFixed(1) + ' maxFrame=' + A.maxFrame.toFixed(0) + ' over100=' + A.over100 +
      '\nerrors=' + JSON.stringify(A.errors) + ' consoleErrors=' + A.consoleErrors.length +
      '\nstages=' + JSON.stringify(A.stages) + '\nunit=' + JSON.stringify(A.unit) + ' forced=' + A.forced;
    if (el >= 200) { clearInterval(iv); A.done = true;
      const S = A.samples, rng = (arr) => arr.length ? [Math.min(...arr), Math.max(...arr)] : null;
      const footRange = {}; for (const f of ['FLFoot','FRFoot','BLFoot','BRFoot']) { const ys=S.map(s=>s.tiger&&s.tiger.feet[f]&&s.tiger.feet[f][1]).filter(x=>x!=null); footRange[f]=rng(ys); }
      A.summary = { secs:+el.toFixed(1), fps:+(A.frames/el).toFixed(1), maxFrame:+A.maxFrame.toFixed(1), over100:A.over100, over50:A.over50,
        errors:A.errors, consoleErrors:A.consoleErrors.slice(0,10), unit:A.unit, forced:A.forced, stages:A.stages,
        pounceSeen: A.stages.some(s=>s[1]==='pounce'),
        tigerDiag: rng(S.map(s=>s.tiger&&s.tiger.diag).filter(x=>x!=null)), cubDiag: rng(S.map(s=>s.cub&&s.cub.diag).filter(x=>x!=null)),
        tigerDiagLast: S.slice(-10).map(s=>s.tiger&&s.tiger.diag), cubDiagLast: S.slice(-10).map(s=>s.cub&&s.cub.diag),
        cubDist: rng(S.map(s=>s.cubDist).filter(x=>x!=null)),
        neckHeadYawMax: Math.max(...S.map(s=>Math.abs((s.tiger&&s.tiger.neckY||0)+(s.tiger&&s.tiger.headY||0)))),
        neckZ: rng(S.map(s=>s.tiger&&s.tiger.neckZ).filter(x=>x!=null)), headZ: rng(S.map(s=>s.tiger&&s.tiger.headZ).filter(x=>x!=null)),
        footYRange: footRange, tigerY: rng(S.map(s=>s.tp[1])), nanTotal: S.reduce((a,s)=>a+((s.tiger&&s.tiger.nan)||0)+((s.cub&&s.cub.nan)||0),0),
        states: [...new Set(S.map(s=>s.state))] };
      out.textContent = 'ACC_DONE ' + JSON.stringify(A.summary);
      document.title = 'ACC_DONE g19';
    }
  }, 250);
  return 'probe started';
})();
