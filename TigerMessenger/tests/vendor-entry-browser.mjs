// Exercise the real import map and both vendor probes. Stop at the heavy game entry.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', {
  paths:[process.cwd(), join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
}));
const origin = 'http://localhost:8931';
const browser = await chromium.launch({channel:'chrome'});
try {
  for (const suffix of ['', '/', '/index.html']) {
    const page = await browser.newPage();
    const requests = new Set();
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      requests.add(url.pathname);
      if (url.pathname === '/TigerMessenger/src/main.js')
        return route.fulfill({contentType:'text/javascript',body:'window.entryLoaded=true'});
      return route.continue();
    });
    const path = '/TigerMessenger' + suffix;
    const params = '?test=vendor#preserve';
    await page.goto(origin+path+params);
    await page.waitForFunction(()=>window.entryLoaded,null,{timeout:10000});
    assert.equal(page.url(),origin+path+(suffix?'':'/')+params);
    for (const module of ['three.module.js','three.core.js','jsm/misc/Timer.js']) {
      assert(requests.has('/TigerMessenger/vendor/'+module));
      assert(!requests.has('/vendor/'+module));
    }
    console.log('PASS', path);
    await page.close();
  }
} finally { await browser.close(); }
