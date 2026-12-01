// 1198957499027795969 · 存档往返的**页面级**运行验收（r266 补：此前三次都只跑 node 逻辑测试，runtimeAccepted 一直 false）
//
// 目标：在真 save-mesh.html 上把「分享串 → 校验导入 → 再编码」走一遍，并证明坏输入被拒时当前岛不被破坏。
//  ① 首屏自动 encode 出串：非空、字符集合法、长度稳定；
//  ② encode → decode → 再 encode 逐字节相同（页面里真的走了一遍位流）；
//  ③ 篡改串（截断 / 换字符 / 去头）必须抛错，且 status 文案 = 「拒绝导入，当前岛保留」，再次 encode 仍等于原串；
//  ④ measure（主体提交数）与 wire（三角线框）能跑出读数 → 页面本身没坏。
const { chromium } = require('playwright'), assert = require('node:assert/strict');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  try {
    await p.goto('http://localhost:8769/save-mesh.html');
    await p.waitForFunction(() => window.saveMesh && window.saveMesh.api?.world?.cells?.length > 0, null, { timeout: 90000 });
    await p.waitForTimeout(500);

    const r = await p.evaluate(async () => {
      const sm = window.saveMesh;
      const code = document.querySelector('#code'), status = document.querySelector('#status');
      const s1 = sm.encode();
      const v0 = sm.api.world.version;
      const cells0 = sm.api.world.cells.filter((c) => sm.api.world.top(c)).length;

      // ② 往返：导入自己刚编的串 → 再编码必须逐字节相同
      const scene = sm.decode();
      const s2 = sm.encode();

      // ③ 三种坏输入
      const bad = [];
      const trial = (label, str) => {
        code.value = str;
        try { sm.decode(); bad.push({ label, threw: false }); }
        catch (e) { bad.push({ label, threw: true, msg: e.message, status: status.textContent }); }
      };
      trial('截断一半', s1.slice(0, Math.floor(s1.length / 2)));
      trial('换掉中间一字符', s1.slice(0, 8) + (s1[8] === 'A' ? 'B' : 'A') + s1.slice(9));
      // 首 2 字符 = 头 12 位（版本 3b + 场景 2b + 半径 6b 的一部分）→ 必须被版本/半径校验挡住
      trial('去掉首两个字符', s1.slice(2));
      const s3 = sm.encode();                      // 坏输入被拒后，当前岛必须还在

      // ④ 页面自带两个读数
      const m = await sm.measure();
      const w = await sm.wire(true);
      await sm.wire(false);

      return {
        s1, s2, s3, len: s1.length,
        charsetOk: /^[0-9A-Za-z_-]+$/.test(s1),
        v0, vAfter: sm.api.world.version, cells0,
        bad, measure: m, wire: w,
        statusAfter: status.textContent,
        apiKeys: Object.keys(sm),
      };
    });

    assert.ok(r.len > 20, '分享串太短 ' + r.len);
    assert.ok(r.charsetOk, '分享串出现非法字符：' + r.s1.slice(0, 40));
    assert.equal(r.s1, r.s2, 'encode→decode→encode 必须逐字节相同');
    assert.equal(r.s3, r.s1, '坏输入被拒后当前岛必须保留（再编码 == 原串）');
    assert.equal(r.bad.filter((x) => x.threw).length, r.bad.length, '三种坏输入都必须抛错：' + JSON.stringify(r.bad));
    for (const x of r.bad) assert.ok(/拒绝导入/.test(x.status), x.label + ' 的 status 文案应说明拒绝：' + x.status);
    assert.ok(r.measure.calls > 0 && r.measure.triangles > 1000, 'measure 读数 ' + JSON.stringify(r.measure));
    assert.ok(r.wire.on && r.wire.segments > 0, '三角线框 ' + JSON.stringify(r.wire));
    assert.equal(errors.length, 0, '控制台错误: ' + errors.join(' | '));

    await p.screenshot({ path: 'artifacts/coverage/save-mesh-page-r266.png' });
    console.log('PASS save-mesh page:', JSON.stringify({
      len: r.len, cells: r.cells0, tri: r.measure.triangles, calls: r.measure.calls,
      chunks: r.measure.chunks, wireSeg: r.wire.segments, bad: r.bad.map((x) => x.label), head: r.s1.slice(0, 24),
    }));
  } finally {
    await b.close();
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
