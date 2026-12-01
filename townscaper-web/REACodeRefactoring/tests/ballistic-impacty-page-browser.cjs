// 987267068495003648 弹道查表：片内 Cost 写作 `minDist + time ± impactY`（f0450 减号，f0550 起加号）。
// r305 前白名单没有 impactY → 片内原式被拒成「不认识的标识符」，等于原式不可复现。
// 本测在 ballistics.html 上点两个预设按钮，核对：① 输入框真的被填成两版；② 扇子画出来且两版最优弧不同；
// ③ exprStat 里的候选数/最优角是活的（不是静态文案）；④ 页面无报错。
const { chromium } = require('playwright'), assert = require('node:assert/strict');

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto('http://127.0.0.1:8769/ballistics.html');
    await p.waitForSelector('#presetPy');
    await p.waitForTimeout(400);

    const read = () => p.evaluate(() => ({
      cost: document.querySelector('#cost').value,
      stat: document.querySelector('#exprStat').textContent,
      field: document.querySelector('#fieldStat').textContent,
      fieldData: window.ballisticField ? { valid: window.ballisticField.valid, total: window.ballisticField.total } : null,
      bestArcAt11: window.ballisticExpr?.table?.candidates(1, 1, 1)?.[0]?.arcId ?? null,
      fanBytes: document.querySelector('#fan').toDataURL('image/png').length,
    }));

    const before = await read();
    await p.click('#presetPy');
    await p.waitForTimeout(300);
    await p.click('#applyExpr');
    await p.waitForTimeout(350);
    const plus = await read();
    await (await p.$('#fan')).screenshot({ path: 'artifacts/coverage/ballistic-impacty-plus-r305.png' });

    await p.click('#presetPyNeg');
    await p.waitForTimeout(300);
    await p.click('#applyExpr');
    await p.waitForTimeout(350);
    const minus = await read();
    await (await p.$('#fan')).screenshot({ path: 'artifacts/coverage/ballistic-impacty-minus-r305.png' });

    assert.equal(plus.cost, 'minDist + time + impactY', '加号预设没把原式填进 Cost');
    assert.equal(minus.cost, 'minDist + time - impactY', '减号预设没把原式填进 Cost');
    assert.ok(/最优 .*°/.test(plus.stat) && /最优 .*°/.test(minus.stat), '扇子没算出结果：' + plus.stat + ' | ' + minus.stat);
    assert.ok(plus.fanBytes > 2000 && minus.fanBytes > 2000, '扇子画布是空的');
    assert.ok(/合法目标 \d+\/\d+/.test(plus.field), '目标网格没算：' + plus.field);
    // 符号必须真的进排名：目标 (3.17,0.33) 上最优弧恰好不变（minDist 0 的弧两者都赢），
    // 但 (1,1) 上两版选出的弧不同（Node 侧扫过 31 个格点会翻）→ 用页面上的表实例复核这一条。
    assert.ok(plus.bestArcAt11 !== null && minus.bestArcAt11 !== null, '页面表实例没暴露候选');
    assert.notEqual(plus.bestArcAt11, minus.bestArcAt11, 'impactY 符号没进排名：(1,1) 两版同弧 ' + plus.bestArcAt11);
    assert.deepEqual(errors, [], '页面报错：' + JSON.stringify(errors));

    console.log('PASS ballistic impactY 页面', JSON.stringify({
      before: before.cost,
      plus: plus.stat + ' | ' + plus.field, minus: minus.stat + ' | ' + minus.field,
      bestArcAt11: [plus.bestArcAt11, minus.bestArcAt11],
      fanBytes: [plus.fanBytes, minus.fanBytes],
      errors: errors.length,
    }));
  } finally {
    await b.close();
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
