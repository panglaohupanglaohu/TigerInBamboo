// 1482346496460828674 对比纹理：片内调试小图给的是「随机初值 → 松弛后」两档三角着色。
// 本测把 color-lab.html 的三角视图切到这两档并核对数值：同特征边趋同、对比边拉开、色相梯度形成。
const { chromium } = require('playwright'), fs = require('fs'), assert = require('node:assert/strict');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 950 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto('http://localhost:8769/color-lab.html');
    await p.waitForFunction(() => window.colorLab?.colors?.mesh?.tris?.length > 0, null, { timeout: 40000 });

    const m = await p.evaluate(() => {
      const c = window.colorLab.colors;
      return { tris: c.mesh.tris.length, edges: c.mesh.edges.length, init: c.initMeasure, before: c.relaxed.before, after: c.relaxed.after };
    });

    const shot = async (stage, path) => {
      await p.selectOption('#stage', stage);
      await p.waitForTimeout(350);
      await (await p.$('#graph')).screenshot({ path });
    };
    await shot('initial', 'artifacts/coverage/contrast-colors-initial-r282.png');
    await shot('relaxed', 'artifacts/coverage/contrast-colors-relaxed-r282.png');

    // 两档画布必须真的不同（不是同一张图换标签）
    const urls = await p.evaluate(() => {
      const g = document.querySelector('#graph');
      const draw = (stage) => {
        const sel = document.querySelector('#stage'); sel.value = stage;
        sel.dispatchEvent(new Event('change'));
        return g.toDataURL('image/png');
      };
      const a = draw('initial'); const c = draw('relaxed'); return [a, c];
    });
    const diffPixels = await p.evaluate(async ([ua, uc]) => {
      const load = (u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = u; });
      const [a, c] = await Promise.all([load(ua), load(uc)]);
      const cv = document.createElement('canvas'); cv.width = a.width; cv.height = a.height;
      const x = cv.getContext('2d');
      x.drawImage(a, 0, 0); const da = x.getImageData(0, 0, cv.width, cv.height).data;
      x.clearRect(0, 0, cv.width, cv.height); x.drawImage(c, 0, 0); const db = x.getImageData(0, 0, cv.width, cv.height).data;
      let n = 0;
      for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 24) n++;
      return n;
    }, urls);

    assert.deepEqual(errors, []);
    assert.ok(m.tris > 1000 && m.edges > m.tris, 'triangle graph too small: ' + JSON.stringify(m));
    assert.ok(m.init.sameDE > 8, 'random start should be dissimilar on same-feature edges: ' + m.init.sameDE.toFixed(3));
    assert.ok(m.after.sameDE < 1, 'same-feature edges did not converge: ' + m.after.sameDE.toFixed(3));
    assert.ok(m.after.contrastDE > m.init.contrastDE, 'contrasted edges did not separate: ' + m.init.contrastDE.toFixed(3) + ' -> ' + m.after.contrastDE.toFixed(3));
    assert.ok(m.after.minContrastDE > 10, 'a contrasted edge stayed close: ' + m.after.minContrastDE.toFixed(3));
    assert.ok(m.after.withinFeatureSpread < m.init.withinFeatureSpread / 3, 'gradient spread did not collapse: ' + m.init.withinFeatureSpread.toFixed(3) + ' -> ' + m.after.withinFeatureSpread.toFixed(3));
    assert.ok(diffPixels > 5000, 'two stages render the same canvas: ' + diffPixels);

    fs.writeFileSync('artifacts/coverage/contrast-colors-r282.json', JSON.stringify({ m, diffPixels, errors,
      files: ['artifacts/coverage/contrast-colors-initial-r282.png', 'artifacts/coverage/contrast-colors-relaxed-r282.png'] }, null, 2));
    console.log(`PASS contrast colours: ${m.tris} tris / ${m.edges} edges, sameDE ${m.init.sameDE.toFixed(2)}→${m.after.sameDE.toFixed(2)}, contrastDE ${m.init.contrastDE.toFixed(2)}→${m.after.contrastDE.toFixed(2)} (min ${m.after.minContrastDE.toFixed(2)}), spread ${m.init.withinFeatureSpread.toFixed(2)}→${m.after.withinFeatureSpread.toFixed(2)}, stageDiff ${diffPixels}px`);
  } finally { await b.close(); }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
