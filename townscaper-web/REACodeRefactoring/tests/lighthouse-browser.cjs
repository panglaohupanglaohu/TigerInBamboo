// 1331905048801144836 · "Townscaper now has lighthouses!"
// 验收：灯室是**方形**（Box，不是圆柱）、屋顶是**四坡**（4 段的锥）、观景台有一圈**立杆**栏杆，
// 且塔身仍是建筑本体（我们只在顶上罩灯室，不改楼身）。最后渲染一张图看外形。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 700, height: 700 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  try {
    await p.goto('http://localhost:8769/index.html');
    await p.waitForFunction(() => !!window.rea, null, { timeout: 60000 });

    const r = await p.evaluate(async () => {
      const T = await import('three');
      const { Lighthouses } = await import('/src/build/lighthouse.js');
      const scene = new T.Scene(); scene.background = new T.Color('#6aa8b0');
      const uTime = { value: 0 }, uNight = { value: 0.2 };
      const lh = new Lighthouses({ scene, levelHeight: 0.5, uTime, uNight });

      // 一格粗、6 层高、六邻全海：满足「海边细塔」规则
      const cell = { id: 42, cx: 0, cz: 0, size: 1.0, n: 6 };
      const world = { cells: [cell], top: () => 6, isRock: () => false, neighbor: () => null };
      const n = lh.refresh(world);
      const g = lh.group.children[0];
      const byName = {};
      g.traverse((o) => { if (o.name) (byName[o.name] ??= []).push(o); });
      const lantern = byName.lantern?.[0], roof = byName.roof?.[0], deck = byName.deck?.[0];
      const postCount = (byName.railpost || []).length;
      // 灯室四角是否真的在同一个方框上（方形容器：x/z 的半宽相同，都是 -r..r）
      const lb = new T.Box3().setFromObject(lantern), ls = new T.Vector3(); lb.getSize(ls);

      // 渲染一张斜视图
      const canvas = document.createElement('canvas'); canvas.width = 520; canvas.height = 620;
      const r2 = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
      r2.outputColorSpace = T.SRGBColorSpace;
      const cam = new T.PerspectiveCamera(28, 520 / 620, 0.1, 100);
      cam.position.set(3.2, 6.4, 4.6); cam.lookAt(0, 2.6, 0);
      const sun = new T.DirectionalLight(0xfff1dc, 2.4); sun.position.set(-4, 9, 5); r2.shadowMap.enabled = false;
      scene.add(sun, new T.AmbientLight(0xfffbf2, 1.2));
      // 塔身（模拟下面的楼体），只为截图好看
      const body = new T.Mesh(new T.BoxGeometry(0.92, 3.0, 0.92), new T.MeshLambertMaterial({ color: '#f2f0e6' }));
      body.position.y = 3.0 - 1.5; scene.add(body);
      const trim = new T.Mesh(new T.BoxGeometry(0.96, 0.5, 0.96), new T.MeshLambertMaterial({ color: '#c2543f' }));
      trim.position.y = 2.75; scene.add(trim);
      r2.render(scene, cam);
      /* r397 · 对照组（口径 252/253）：`postCount >= 20` 是绝对计数，没有「关档」就证不了这 20 根
       * 立杆是 lighthouse 造出来的、而且是「海边细塔」规则筛出来的。这里用同一构造器跑三种
       * 「不该有塔」的世界 + 一次重复读：①矮塔（t<MIN_H）②塔顶是岩（isRock）③内陆（六邻都高于 t-2）
       * ④邻格只低 1 层（不 slim）⑤同世界连刷两次（零差）。 */
      const probe = (world) => { const q = new Lighthouses({ scene: new T.Scene(), levelHeight: 0.5, uTime, uNight }); return { n: q.refresh(world), posts: (() => { let k = 0; q.group.traverse((o) => { if (o.name === 'railpost') k++; }); return k; })() }; };
      const mkWorld = (h, nbrH, rock) => ({
        cells: [{ id: 1, cx: 0, cz: 0, size: 1.0, n: 6, h }],
        top: (c) => c.h,
        isRock: () => !!rock,
        neighbor: (c, i) => (nbrH === null ? null : { id: 10 + i, h: nbrH }),
      });
      const good = mkWorld(6, null, false);
      const neg = {
        short: probe(mkWorld(1, null, false)).n,          // t < MIN_H
        rock: probe(mkWorld(6, null, true)).n,            // 顶上不是建筑
        inland: probe(mkWorld(6, 3, false)).n,            // 六邻都高于 t-2 → 不 slim
        notch: probe(mkWorld(6, 5, false)).n,             // 只低 1 层 → 仍不 slim
        repeat: [probe(good).n, probe(good).n, probe(good).posts],
        goodPosts: probe(good).posts,
      };
      return {
        count: n,
        lanternGeom: lantern?.geometry?.type, lanternSize: { x: +ls.x.toFixed(3), y: +ls.y.toFixed(3), z: +ls.z.toFixed(3) },
        lanternSkew: +Math.abs(ls.x - ls.z).toFixed(4),
        roofGeom: roof?.geometry?.type, roofSegments: roof?.geometry?.parameters?.radialSegments,
        deckGeom: deck?.geometry?.type, postCount,
        postsNamed: Object.keys(byName),
        neg,
        png: canvas.toDataURL('image/png').split(',')[1],
      };
    });

    fs.writeFileSync('artifacts/coverage/lighthouse-1331905048801144836.png', Buffer.from(r.png, 'base64'));

    assert.equal(r.count, 1, `应识别出 1 座灯塔，实际 ${r.count}`);
    assert.equal(r.lanternGeom, 'BoxGeometry', `灯室应是方盒，实际 ${r.lanternGeom}`);
    assert.ok(r.lanternSkew < 1e-3, `灯室底面应是方形（x/z 半宽相同），差 ${r.lanternSkew}`);
    assert.equal(r.roofGeom, 'ConeGeometry');
    assert.equal(r.roofSegments, 4, `屋顶应是四坡（4 段），实际 ${r.roofSegments}`);
    assert.equal(r.deckGeom, 'BoxGeometry', `观景台应是方形，实际 ${r.deckGeom}`);
    assert.ok(r.postCount >= 20, `栏杆立杆应有 20+ 根，实际 ${r.postCount}`);
    // r397 · 对照组：三种「不该有塔」的世界一座都不建，同世界连刷两次零差（界取自实测，见证据 md）
    assert.equal(r.neg.short, 0, `矮塔（t<MIN_H）不该建灯塔，实际 ${r.neg.short}`);
    assert.equal(r.neg.rock, 0, `塔顶是岩不该建灯塔，实际 ${r.neg.rock}`);
    assert.equal(r.neg.inland, 0, `内陆（六邻都高于 t-2）不该建灯塔，实际 ${r.neg.inland}`);
    assert.equal(r.neg.notch, 0, `邻格只低 1 层（不 slim）不该建灯塔，实际 ${r.neg.notch}`);
    assert.equal(r.neg.repeat[0], r.neg.repeat[1], `同世界连刷两次必须零差：${r.neg.repeat[0]} vs ${r.neg.repeat[1]}`);
    assert.ok(r.neg.goodPosts >= 20 && r.neg.goodPosts === r.neg.repeat[2], `孤立好塔应复现同一根数：${r.neg.goodPosts} / ${r.neg.repeat[2]}`);

    console.log(JSON.stringify(r, null, 2).replace(/"png": "[^"]*"/, '"png": "<omitted>"'));
    assert.deepEqual(errors, []);
    console.log('PASS lighthouse');
  } finally {
    await b.close();
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
