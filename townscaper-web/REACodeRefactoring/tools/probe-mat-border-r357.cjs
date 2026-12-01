/**
 * r357 只读探针：hierarchy.html 的「材质边界近景」为什么在 r167 判据下变成 0 蓝像素。
 * 只读，不改任何 src / 页面。
 *  1) 蓝段在哪个切面、几段；
 *  2) focusMat 把相机推到第一个 material 顶点后，蓝段的 6 个端点各落在屏幕的哪里（NDC）；
 *  3) 蓝段中点与相机 target 的距离 / 是否在视锥内 / 视野内像素位置。
 */
const { chromium } = require('playwright');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  p.on('pageerror', (e) => console.error('PAGEERROR', e.message));
  await p.goto('http://127.0.0.1:8769/hierarchy.html');
  await p.waitForFunction(() => !!window.hierarchyClasses && window.hierarchyClasses.segments().length > 0, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const info = await p.evaluate(() => {
    const { api, shape } = { api: window.hierarchyModes.api(), shape: window.hierarchyClasses.shape() };
    const grp = api.view.scene.children.find((o) => o.name === 'edge-classes');
    const mat = grp?.children.find((o) => o.name === 'edge-class-material');
    const out = { counts: window.hierarchyClasses.counts(), slice: window.hierarchyClasses.slice(), table: window.hierarchyClasses.table(),
      segNames: grp?.children.map((o) => `${o.name}:${o.geometry.getAttribute('position').count / 2}`) ?? [],
      matVerts: [] };
    if (mat) {
      const pos = mat.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) out.matVerts.push([+pos.getX(i).toFixed(3), +pos.getY(i).toFixed(3), +pos.getZ(i).toFixed(3)]);
    }
    // 第一个 material 顶点（focusMat 的选点口径）
    let best = null;
    for (let s = 1; s < shape.slices && !best; s++) for (const v of api.grid.verts) if (shape.rank(v.id, s) === 'material') { best = { id: v.id, s, v }; break; }
    out.focusPick = best ? { id: best.id, s: best.s, x: +best.v.x.toFixed(3), z: +best.v.z.toFixed(3) } : null;
    // 所有 material 顶点（按切面）清单
    const mats = [];
    for (let s = 1; s < shape.slices; s++) for (const v of api.grid.verts) if (shape.rank(v.id, s) === 'material') mats.push({ s, id: v.id, x: +v.x.toFixed(2), z: +v.z.toFixed(2) });
    out.matVertList = mats;
    return out;
  });

  // 点近景按钮，量投影
  await p.evaluate(() => document.querySelector('#focusMat').click());
  await p.waitForTimeout(600);
  const proj = await p.evaluate(() => {
    const api = window.hierarchyModes.api();
    const v = api.view;
    const cam = v.camera || v.cam;
    const grp = v.scene.children.find((o) => o.name === 'edge-classes');
    const mat = grp?.children.find((o) => o.name === 'edge-class-material');
    const out = { hasCamera: !!cam, target: v.target ? [v.target.x, v.target.y, v.target.z] : null, distance: v.distance, pitch: v.pitch };
    if (!mat || !cam) return out;
    const pos = mat.geometry.getAttribute('position');
    const pts = [];
    const THREEv = cam.constructor;
    for (let i = 0; i < pos.count; i++) {
      const q = new (cam.position.constructor)(pos.getX(i), pos.getY(i), pos.getZ(i));
      const n = q.clone().project(cam);
      pts.push({ i, ndc: [+n.x.toFixed(2), +n.y.toFixed(2), +n.z.toFixed(2)], inView: Math.abs(n.x) <= 1 && Math.abs(n.y) <= 1 && n.z >= -1 && n.z <= 1 });
    }
    out.pts = pts;
    out.inViewCount = pts.filter((q) => q.inView).length;
    // 相机位置
    out.camPos = [cam.position.x, cam.position.y, cam.position.z].map((x) => +x.toFixed(2));
    out.fov = cam.fov;
    return out;
  });

  console.log(JSON.stringify({ info, proj }, null, 1));
  await p.screenshot({ path: 'artifacts/coverage/probe-mat-r357.png' });
  await b.close();
})();
