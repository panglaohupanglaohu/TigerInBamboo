// 1198957499027795969 · 左上角分享串叠加层的**页面级**运行验收（第 289 轮 A 类收口）
//
// 片内形制（r278 像素栅格读数 + r289 复核 frame-0300 原尺寸）：
//   字格 8.00px / 左起 x=8 / 每行 62 列 / 第 63 个字符换行 / 浅蓝 (129,167,216) 直接压在场景上 / 只有串本身无前缀。
// 本测断言：
//   ① 叠加层文本 == 当前 World 的 encodeWorld 结果（不是别的什么字符串）；
//   ② 编码往返：encode → decode → encode 逐字节相同（页面里真的走了一遍位流）；
//   ③ 实时性：加建之后文本变长且仍等于新 encode；
//   ④ 形制：pre-wrap + 62ch 行宽 + 字格 ≈ 8px(512 画布) + 左边距 ≈ 一格 + 浅蓝色 + 换行行数 == ceil(len/62)；
//   ⑤ 0 console error。
const { chromium } = require('playwright'), assert = require('node:assert/strict');

(async () => {
  const b = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  // 512×512：与片内画布同宽，字格应正好 8.00px
  const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 2 });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  try {
    await p.goto('http://localhost:8769/index.html?scene=town&gameui=1');
    await p.waitForFunction(() => window.rea?.world && document.querySelector('#gameui-c06 .gsave')?.textContent?.length > 8, null, { timeout: 90000 });

    const style = await p.evaluate(() => {
      const el = document.querySelector('#gameui-c06 .gsave');
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      const col = cs.color.match(/[\d.]+/g).map(Number);
      return {
        text: el.textContent, len: el.textContent.length,
        whiteSpace: cs.whiteSpace, maxWidth: cs.maxWidth, fontSize: parseFloat(cs.fontSize),
        left: r.left, top: r.top, width: r.width, height: r.height,
        lineHeight: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25,
        color: col.slice(0, 3), charsetOk: /^[0-9A-Za-z_-]+$/.test(el.textContent),
        uiText: window.rea.gameUI.state.saveText,
        bareEncode: window.rea.encodeWorld(window.rea.world, window.rea.scene),
        dataset: { ...el.dataset },
      };
    });

    // ① 文本就是 UI 这一路 encode 出来的串（app.js 传进去的 encodeWorld 带 currentSaveMeta，故不能拿裸两参版比）
    assert.equal(style.text, style.uiText, '叠加层文本必须等于 gameUI 编码出的串');
    assert.ok(style.charsetOk, '串必须是 base64url 字符集（不能带「场景 82ch ·」这类前缀）：' + style.text.slice(0, 40));
    assert.ok(style.len > 8, '串太短 ' + style.len);
    assert.equal(style.dataset.len, String(style.len), 'data-len 应随串更新');
    // meta/UI 尾段插在补零尾巴之前，故 UI 串不是裸串的前缀，不做前缀断言；只记长度差（尾段体积）

    // ② 编码往返（真走页面里的 save.js 位流；decode 回填 world.saveMeta，再用同参编码应逐字节相同）
    const rt = await p.evaluate(() => {
      const { rea } = window;
      const s1 = rea.gameUI.state.saveText;
      const snap = rea.world.snapshot();
      const cells0 = rea.world.cells.filter((c) => rea.world.top(c)).length;
      rea.world.reset();
      rea.decodeWorld(s1, rea.world);
      const s2 = rea.encodeWorld(rea.world, rea.scene);   // meta 缺省 = world.saveMeta（decode 回的）
      const cells1 = rea.world.cells.filter((c) => rea.world.top(c)).length;
      rea.world.restore(snap);
      return { s1, s2, cells0, cells1 };
    });
    assert.equal(rt.s1, rt.s2, 'encode→decode→encode 必须逐字节相同');
    assert.equal(rt.cells1, rt.cells0, `往返后格数必须一致 ${rt.cells1} vs ${rt.cells0}`);

    // ③ 实时性 + 长串（跨过 62 列）
    const grew = await p.evaluate(async () => {
      const { rea } = window;
      const el = document.querySelector('#gameui-c06 .gsave');
      const before = el.textContent.length;
      const cells = rea.grid.cells.filter((c) => rea.world.top(c) === 0);
      let n = 0;
      for (const c of cells) {
        rea.world.setSolid(c, 1 + (n % 4), true); n++;
        if (n % 12 === 0) await new Promise((r) => requestAnimationFrame(() => r()));
        if (el.textContent.length > before + 20) break;
      }
      await new Promise((r) => requestAnimationFrame(() => r()));
      await new Promise((r) => setTimeout(r, 120));
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      return {
        before, after: el.textContent.length, added: n,
        equals: el.textContent === rea.gameUI.state.saveText,
        height: r.height, width: r.width, left: r.left, top: r.top,
        lineHeight: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25,
        fontSize: parseFloat(cs.fontSize), len: el.textContent.length,
      };
    });

    assert.ok(grew.after > grew.before, `加建后串应变长 ${grew.before} → ${grew.after}`);
    assert.ok(grew.equals, '加建后叠加层仍必须等于 UI 当前编码出的串（实时性）');

    // ④ 形制：pre-wrap + 62ch + 字格 8px + 左边距一格 + 浅蓝
    assert.equal(style.whiteSpace, 'pre-wrap', '必须换行（片内第 63 字换行），不能 nowrap');
    const mw = parseFloat(style.maxWidth);
    assert.ok(mw > 62 * 7.4 && mw < 62 * 8.3, `行宽应为 62 字格（512 画布 ≈ 466–515px），实为 ${style.maxWidth}`);
    const cell = style.width / 62;
    assert.ok(Math.abs(cell - 8) < 0.6, `字格应 ≈8.00px（512 画布），实为 ${cell.toFixed(2)}`);
    assert.ok(Math.abs(style.left - 8) < 1.2, `左边距应 ≈8px（片内 x=8），实为 ${style.left.toFixed(2)}`);
    assert.ok(style.top < 12, `顶边距应贴顶（片内 y≈8），实为 ${style.top.toFixed(2)}`);
    assert.ok(style.fontSize > 11 && style.fontSize < 15, `字号应 ≈13.2px，实为 ${style.fontSize}`);
    const [cr, cg, cb] = style.color;
    assert.ok(cb > cg && cg > cr && cb > 190, `字色应为浅蓝（片内 129,167,216），实为 rgb(${style.color})`);

    // 长串换行行数 == ceil(len/62)
    const lines = Math.round(grew.height / grew.lineHeight);
    const wantLines = Math.ceil(grew.len / 62);
    assert.equal(lines, wantLines, `${grew.len} 字应折 ${wantLines} 行，实测 ${lines} 行（高 ${grew.height} / 行高 ${grew.lineHeight}）`);

    // ⑤ 截图档：清空成片内规模（11→82 字、1–2 行），复核一次换行行数
    const shot = await p.evaluate(async () => {
      const { rea } = window;
      rea.world.reset();
      const el = document.querySelector('#gameui-c06 .gsave');
      const cells = rea.grid.cells.filter((c) => rea.world.top(c) === 0 && c.cx * c.cx + c.cz * c.cz <= 9);
      let n = 0;
      for (const c of cells) {
        rea.world.setSolid(c, 1 + (n % 3), true); n++;
        await new Promise((r) => requestAnimationFrame(() => r()));
        if (n >= 30) break;
      }
      await new Promise((r) => setTimeout(r, 150));
      // 机位：按片内那种「近景小镇 + 串压在半空」的取景（distance 12 / pitch 0.75）
      rea.view.yaw = 0.7; rea.view.pitch = 0.75; rea.view.distance = 10; rea.view.updateCamera();
      await new Promise((r) => setTimeout(r, 350));
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      return {
        len: el.textContent.length, added: n, text: el.textContent,
        height: r.height, lineHeight: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25,
        equals: el.textContent === rea.gameUI.state.saveText,
      };
    });
    assert.ok(shot.len >= 40, '截图档串太短 ' + shot.len);
    assert.ok(shot.equals, '截图档叠加层必须等于 UI 当前编码');
    const shotLines = Math.round(shot.height / shot.lineHeight);
    assert.equal(shotLines, Math.ceil(shot.len / 62), `截图档 ${shot.len} 字应折 ${Math.ceil(shot.len / 62)} 行，实为 ${shotLines}`);

    await p.screenshot({ path: 'artifacts/coverage/save-share-string-r289.png' });
    // 2× 裁切只看叠加层（页面开发外壳不是游戏 UI，片内也没有它们）
    await p.screenshot({ path: 'artifacts/coverage/save-share-string-r289-crop2x.png', clip: { x: 0, y: 0, width: 512, height: 96 } });
    assert.equal(errors.length, 0, '控制台错误: ' + errors.join(' | '));

    console.log('PASS save share string:', JSON.stringify({
      firstLen: style.len, charset: true, roundtrip: rt.s1 === rt.s2, cells: rt.cells0,
      afterLen: grew.after, added: grew.added, cell: +cell.toFixed(2), left: +style.left.toFixed(2),
      top: +style.top.toFixed(2), fontSize: style.fontSize, color: style.color,
      lines, wantLines, height: grew.height,
      shot: { len: shot.len, added: shot.added, lines: shotLines, head: shot.text.slice(0, 24) },
    }));
  } finally {
    await b.close();
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
