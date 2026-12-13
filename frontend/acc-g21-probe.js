// Supervisor acceptance probe g21: 200s head/limbs/tail/lift/fps/errors/pounce
(() => {
  if (window.__acc21) return 'already';
  const A = window.__acc21 = { t0: performance.now(), errors: [], consoleErrors: [], frames: 0, maxFrame: 0, over100: 0, over50: 0,
    stages: [], lastStage: null, samples: [], forced: null, done: false, summary: null };
  addEventListener('error', e => A.errors.push(String(e.message || e.error || e).slice(0, 300)));
  addEventListener('unhandledrejection', e => A.errors.push('unhandled: ' + String(e.reason && e.reason.message || e.reason).slice(0, 300)));
  const ce = console.error.bind(console);
  console.error = (...a) => { A.consoleErrors.push(a.map(x => String(x && x.message || x)).join(' ').slice(0, 300)); ce(...a); };
  const out = document.createElement('pre'); out.id = 'acc-out';
  out.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;background:rgba(0,0,0,.82);color:#9f9;font:11px monospace;padding:8px;max-width:46vw;white-space:pre-wrap';
  document.body.appendChild(out);
  let last = performance.now();
  const raf = now => { const d = now - last; last = now; if (d > 0 && d < 5000) { A.frames++; A.maxFrame = Math.max(A.maxFrame, d); if (d > 100) A.over100++; if (d > 50) A.over50++; } if (!A.done) requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  const dbg = () => window.__dbg || {};
  const stats = animal => {
    if (!animal || !animal.entity || !animal.entity.boneMap) return null;
    const v = animal.group.position.clone(); let mnx=1e9,mxx=-1e9,mnz=1e9,mxz=-1e9,nan=0;
    for (const b of animal.entity.boneMap.values()) { try { b.getWorldPosition(v); } catch(e){ continue; }
      if (!Number.isFinite(v.x+v.y+v.z)) { nan++; continue; }
      mnx=Math.min(mnx,v.x);mxx=Math.max(mxx,v.x);mnz=Math.min(mnz,v.z);mxz=Math.max(mxz,v.z); }
    const gp = animal.group.position, ry = animal.group.rotation.y;
    const feet = {};
    for (const f of ['FLFoot','FRFoot','BLFoot','BRFoot']) { const b = animal.entity.boneMap.get(f);
      if (b) { b.getWorldPosition(v); const dx=v.x-gp.x, dz=v.z-gp.z;
        feet[f] = { fwd: +(dx*Math.sin(ry)+dz*Math.cos(ry)).toFixed(2), y: +v.y.toFixed(2) }; } }
    const head = animal.entity.boneMap.get('Head'), neck = animal.entity.boneMap.get('Neck');
    const tail = [1,2,3,4,5].map(i => { const b = animal.entity.boneMap.get('Tail'+i); return b ? +b.rotation.y.toFixed(3) : null; });
    return { diag: +Math.hypot(mxx-mnx, mxz-mnz).toFixed(2), nan, feet, tail,
      head: head ? [+head.rotation.x.toFixed(3), +head.rotation.y.toFixed(3), +head.rotation.z.toFixed(3)] : null,
      neck: neck ? [+neck.rotation.x.toFixed(3), +neck.rotation.y.toFixed(3), +neck.rotation.z.toFixed(3)] : null,
      neckIsHead: !!(neck && head && neck === head) };
  };
  const iv = setInterval(() => {
    const el = (performance.now() - A.t0) / 1000, { tiger, cub, pheasants } = dbg();
    if (!tiger) return;
    tiger.huntArmed = true;
    const stage = tiger._hunt ? tiger._hunt.stage : null;
    if (stage !== A.lastStage) { A.stages.push([+el.toFixed(1), stage]); A.lastStage = stage; }
    if (el > 110 && !A.forced && !A.stages.some(s => s[1] === 'pounce') && pheasants && pheasants.length) {
      const p = pheasants.find(x => x && x.pos && x.state !== '被获' && x.group && x.group.visible !== false);
      if (p) { tiger.group.position.x = p.pos.x + 7; tiger.group.position.z = p.pos.z;
        tiger.group.rotation.y = Math.atan2(p.pos.x - tiger.group.position.x, p.pos.z - tiger.group.position.z);
        tiger._hunt = null; tiger._huntCd = 0; A.forced = +el.toFixed(1); }
    }
    if (A.samples.length === 0 || el - A.samples[A.samples.length-1].t >= 0.5) {
      A.samples.push({ t:+el.toFixed(1), state:(document.getElementById('tiger-state')||{}).textContent, stage,
        tp:[+tiger.group.position.x.toFixed(1),+tiger.group.position.y.toFixed(3),+tiger.group.position.z.toFixed(1)],
        cubDist: cub ? +tiger.group.position.distanceTo(cub.group.position).toFixed(1) : null,
        tiger: stats(tiger), cub: stats(cub) });
    }
    out.textContent = 'ACC g21 t=' + el.toFixed(0) + 's fps=' + (A.frames/Math.max(el,.1)).toFixed(1) + ' maxFrame=' + A.maxFrame.toFixed(0) + ' over100=' + A.over100 +
      '\nerrors=' + JSON.stringify(A.errors) + ' consoleErrors=' + A.consoleErrors.length +
      '\nstages=' + JSON.stringify(A.stages) + ' forced=' + A.forced +
      '\nhead=' + JSON.stringify(A.samples.length?A.samples[A.samples.length-1].tiger.head:null);
    if (el >= 200) { clearInterval(iv); A.done = true;
      const S = A.samples, rng = a => a.length ? [+Math.min(...a).toFixed(3), +Math.max(...a).toFixed(3)] : null;
      const foot = {}; for (const f of ['FLFoot','FRFoot','BLFoot','BRFoot']) {
        foot[f] = { fwd: rng(S.map(s=>s.tiger&&s.tiger.feet[f]&&s.tiger.feet[f].fwd).filter(x=>x!=null)),
                    y: rng(S.map(s=>s.tiger&&s.tiger.feet[f]&&s.tiger.feet[f].y).filter(x=>x!=null)) }; }
      const tailRng = [0,1,2,3,4].map(i => rng(S.map(s=>s.tiger&&s.tiger.tail[i]).filter(x=>x!=null)));
      const grounded = S.filter(s => s.stage !== 'pounce');
      let maxJump = 0; for (let i=1;i<S.length;i++) maxJump = Math.max(maxJump, Math.abs(S[i].tp[1]-S[i-1].tp[1]));
      A.summary = { secs:+el.toFixed(1), fps:+(A.frames/el).toFixed(1), maxFrame:+A.maxFrame.toFixed(1), over100:A.over100, over50:A.over50,
        errors:A.errors, consoleErrors:A.consoleErrors.slice(0,10), forced:A.forced, stages:A.stages,
        pounceSeen: A.stages.some(s=>s[1]==='pounce'),
        headPitch: rng(S.map(s=>s.tiger&&s.tiger.head&&s.tiger.head[0]).filter(x=>x!=null)),
        headPitchFirst30: rng(S.filter(s=>s.t<=30).map(s=>s.tiger&&s.tiger.head&&s.tiger.head[0]).filter(x=>x!=null)),
        headYaw: rng(S.map(s=>s.tiger&&s.tiger.head&&s.tiger.head[1]).filter(x=>x!=null)),
        headRoll: rng(S.map(s=>s.tiger&&s.tiger.head&&s.tiger.head[2]).filter(x=>x!=null)),
        neck: rng(S.map(s=>s.tiger&&s.tiger.neck&&s.tiger.neck[1]).filter(x=>x!=null)),
        neckIsHead: S.length ? S[S.length-1].tiger.neckIsHead : null,
        foot, tailRng,
        tigerDiag: rng(S.map(s=>s.tiger&&s.tiger.diag).filter(x=>x!=null)),
        cubDiag: rng(S.map(s=>s.cub&&s.cub.diag).filter(x=>x!=null)),
        tigerDiagLast: S.slice(-10).map(s=>s.tiger&&s.tiger.diag), cubDiagLast: S.slice(-10).map(s=>s.cub&&s.cub.diag),
        cubDist: rng(S.map(s=>s.cubDist).filter(x=>x!=null)),
        tigerYGrounded: rng(grounded.map(s=>s.tp[1])), maxYJumpPerSample: +maxJump.toFixed(3),
        nanTotal: S.reduce((a,s)=>a+((s.tiger&&s.tiger.nan)||0)+((s.cub&&s.cub.nan)||0),0),
        states: [...new Set(S.map(s=>s.state))] };
      out.textContent = 'ACC_DONE ' + JSON.stringify(A.summary);
      document.title = 'ACC_DONE g21';
    }
  }, 250);
  return 'probe21 started';
})();
