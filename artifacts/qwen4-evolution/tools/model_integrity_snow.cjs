/** Supervisor-only: snow weather + topdown + cub closeups for model integrity gate. */
const { chromium } = require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const url = process.argv[2] || 'http://localhost:8931/frontend/tiger.html';
const tag = process.argv[3] || 'live';
const OUT = path.join(__dirname, '../shots/model-integrity');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.message || e)));
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__dbg?.tiger, { timeout: 120000 });
  await p.waitForTimeout(3000);
  // Force snow weather if engine exposes it
  await p.evaluate(() => {
    const eng = window.__dbg?.engine;
    if (eng && typeof eng._setWeather === 'function') eng._setWeather('snow', {}, 'supervisor');
  });
  await p.waitForTimeout(2000);

  async function place(mode, focus) {
    await p.evaluate(({ mode, focus }) => {
      const d = window.__dbg;
      const t = focus === 'cub' && d.cub ? d.cub : d.tiger;
      const g = t.group;
      const px = g.position.x, py = g.position.y, pz = g.position.z;
      const q = g.quaternion;
      const fx = 2 * (q.x * q.z + q.w * q.y);
      const fz = 1 - 2 * (q.x * q.x + q.y * q.y);
      const rx = 1 - 2 * (q.y * q.y + q.z * q.z);
      const rz = 2 * (q.x * q.z - q.w * q.y);
      const fl = Math.hypot(fx, 0, fz) || 1;
      const rl = Math.hypot(rx, 0, rz) || 1;
      const fX = fx / fl, fZ = fz / fl, rX = rx / rl, rZ = rz / rl;
      let ex, ey, ez;
      if (mode === 'side') { ex = px + rX * 7; ey = py + 2.8; ez = pz + rZ * 7; }
      else if (mode === 'oblique') { ex = px + rX * 5 - fX * 4; ey = py + 3.5; ez = pz + rZ * 5 - fZ * 4; }
      else if (mode === 'top') { ex = px; ey = py + 14; ez = pz + 0.01; }
      else if (mode === 'front') { ex = px + fX * 8; ey = py + 2.6; ez = pz + fZ * 8; }
      else { ex = px - fX * 7; ey = py + 3; ez = pz - fZ * 7; }
      if (d.director) d.director.preset = 'panorama';
      d.controls.enabled = false;
      d.camera.position.set(ex, ey, ez);
      d.controls.target.set(px, py + 0.8, pz);
      d.camera.lookAt(d.controls.target);
    }, { mode, focus });
    await p.waitForTimeout(700);
  }
  async function force(kind) {
    await p.evaluate((kind) => {
      const t = window.__dbg.tiger;
      const g = t.group;
      const q = g.quaternion;
      const fx = 2 * (q.x * q.z + q.w * q.y);
      const fz = 1 - 2 * (q.x * q.x + q.y * q.y);
      const fl = Math.hypot(fx, 0, fz) || 1;
      const fX = fx / fl, fZ = fz / fl;
      if (kind === 'walk') { t.state = '巡游'; t._hunt = null; t.speedCur = 1.3; t.targetSpeed = 1.5; }
      else if (kind === 'crouch') {
        t.state = '思量';
        t._hunt = { stage: 'ponder', prey: null, t: 0, dir: g.position.clone() };
      } else if (kind === 'pounce') {
        const From = g.position.clone();
        const Leap = g.position.clone(); Leap.x += fX * 10; Leap.z += fZ * 10;
        t._hunt = { stage: 'pounce', from: From, leapTo: Leap, t0: performance.now() / 1000, dur: 0.85, caught: false, prey: { state: '奔逃' } };
        t.state = '飞扑';
      } else if (kind === 'land') {
        if (t._hunt) t._hunt.t0 = performance.now() / 1000 - (t._hunt.dur || 0.85) * 0.9;
      }
    }, kind);
    await p.waitForTimeout(kind === 'pounce' ? 450 : 900);
  }
  async function shot(name) {
    const file = path.join(OUT, `${tag}-${name}.png`);
    await p.screenshot({ path: file });
    return name;
  }
  const shots = [];
  await force('walk');
  for (const m of ['side', 'oblique', 'top', 'front']) { await place(m, 'tiger'); shots.push(await shot(`snow-walk-${m}`)); }
  await place('side', 'cub'); shots.push(await shot('snow-walk-cub-side'));
  await place('top', 'cub'); shots.push(await shot('snow-walk-cub-top'));
  await force('crouch');
  await place('side', 'tiger'); shots.push(await shot('snow-crouch-side'));
  await place('top', 'tiger'); shots.push(await shot('snow-crouch-top'));
  await force('pounce');
  await place('side', 'tiger'); shots.push(await shot('snow-pounce-side'));
  await place('top', 'tiger'); shots.push(await shot('snow-pounce-top'));
  await place('oblique', 'tiger'); shots.push(await shot('snow-pounce-oblique'));
  await force('land');
  await place('side', 'tiger'); shots.push(await shot('snow-land-side'));
  await place('top', 'tiger'); shots.push(await shot('snow-land-top'));
  const metrics = await p.evaluate(() => {
    const d=window.__dbg;
    function simpleBox(obj){
      // use Object3D built-in Box3 via temporary if available on mesh
      let minY=Infinity,maxY=-Infinity,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,n=0;
      const tmp = {x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}, applyMatrix4(){return this;}};
      // Prefer geometry boundingSphere center/radius in world as coarse size
      let maxR=0, cy=null;
      obj.updateWorldMatrix(true,true);
      obj.traverse(o=>{
        if(!o.isMesh||!o.visible||o.userData?.isOutline) return;
        if(!o.geometry?.boundingSphere) o.geometry?.computeBoundingSphere?.();
        const bs=o.geometry?.boundingSphere; if(!bs) return;
        const sx=o.getWorldScale({x:1,y:1,z:1});
        // getWorldScale needs Vector3 - use scale from matrix
        const e=o.matrixWorld.elements;
        const scx=Math.hypot(e[0],e[1],e[2]);
        const scy=Math.hypot(e[4],e[5],e[6]);
        const scz=Math.hypot(e[8],e[9],e[10]);
        maxR=Math.max(maxR, bs.radius*Math.max(scx,scy,scz));
        const cx=e[12], cyy=e[13], cz=e[14];
        minX=Math.min(minX,cx); maxX=Math.max(maxX,cx);
        minY=Math.min(minY,cyy); maxY=Math.max(maxY,cyy);
        minZ=Math.min(minZ,cz); maxZ=Math.max(maxZ,cz);
        n++;
      });
      if(!n) return {scale:obj.scale.x, maxR:null};
      return {scale:+obj.scale.x.toFixed(3), maxR:+maxR.toFixed(3), spanX:+(maxX-minX).toFixed(3), spanY:+(maxY-minY).toFixed(3), spanZ:+(maxZ-minZ).toFixed(3)};
    }
    return {
      weather: d.engine?.weather?.kind || null,
      mother: simpleBox(d.tiger.group),
      cub: d.cub ? simpleBox(d.cub.group) : null,
      dist: d.cub ? +d.cub.group.position.distanceTo(d.tiger.group.position).toFixed(2) : null,
      motherState: d.tiger.state,
    };
  });
  const report={tag,url,at:new Date().toISOString(),shots,metrics,errors:errs.filter(e=>!/404/.test(e)).slice(0,8)};
  fs.writeFileSync(path.join(OUT,`${tag}-snow-report.json`), JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  await b.close();
})().catch(e=>{console.error(String(e&&e.stack||e)); process.exit(1);});
