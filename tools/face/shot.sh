#!/bin/bash
# 用法: shot.sh <tag>   → 输出 /tmp/face-<tag>-front.png /tmp/face-<tag>-34.png /tmp/face-<tag>-side.png
TAG="${1:-cur}"
cat > /tmp/face-iter.mjs <<'MJS'
import { createRequire } from 'module';
const require = createRequire('/Users/panglaohu/Downloads/TigerInBamboo/tools/shot/node_modules/');
const { chromium } = require('playwright-core');
const tag = process.argv[2] || 'cur';
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 700, height: 700 } })).newPage();
p.on('pageerror', e => console.log('ERR', e.message.slice(0, 200)));
for (const [name, qs] of [['front', 'az=0&dist=0.62&ty=0.02&tz=0.12'], ['q34', 'az=38&dist=0.72&ty=0.02&tz=0.1'], ['close', 'az=0&dist=0.42&ty=0.04&tz=0.1']]) {
  await p.goto('http://localhost:8931/frontend/face-lab.html?' + qs, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__lab?.ready, undefined, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.screenshot({ path: `/tmp/face-${tag}-${name}.png` });
}
console.log('shots done', tag);
await b.close();
MJS
/Users/panglaohu/.local/node-v22.11.0-darwin-arm64/bin/node /tmp/face-iter.mjs "$TAG"
