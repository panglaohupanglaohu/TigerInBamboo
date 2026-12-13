Two failure classes:

1. Overlay base fallback 404: `/frontend/evo/base/js/tiger.js` → 404 with path `/private/tmp/tib-evo-test/js/tiger.js`. So resolveEvoPath returned the repo file but the file doesn't exist? Actually the test root is /private/tmp/tib-evo-test — the test fixture probably has frontend/js/tiger.js but not js/tiger.js. Hmm. The 404 message shows path `/private/tmp/tib-evo-test/js/tiger.js` — missing `frontend/`. So rel should be `frontend/js/tiger.js`? Wait spec: rel = `frontend/<剩余路径>`. So `/frontend/evo/base/js/tiger.js` → remaining = `js/tiger.js` → rel = `frontend/js/tiger.js`. My code sets rel = m[2] directly, missing the `frontend/` prefix! That's the bug. And for empty remaining → tiger.html → rel = `frontend/tiger.html`.

So fix resolveEvoPath: rel = 'frontend/' + rest.

2. Patch parsing fails: "no patch block parsed". The mock content: `PLAN: 测试补丁\n<<<PATCH frontend/js/tiger.js>>>\n<<<SEARCH>>>\nexport class Tiger {\n<<<REPLACE>>>\nexport class Tiger { // evo-mock-ok\n<<<END>>>\nDONE`.

My regex requires `<<<SEARCH>>>\r?\n([\s\S]*?)\r?\n<<<REPLACE>>>` — requires a newline between SEARCH content and REPLACE. Here content is `export class Tiger {` followed by `\n` then `<<<REPLACE>>>`. That should match... Let's check: after `<<<SEARCH>>>` we have `\n`, then `([\s\S]*?)` lazy, then `\r?\n`, then `<<<REPLACE>>>`. The text after `<<<SEARCH>>>` is `\nexport class Tiger {\n<<<REPLACE>>>`. So `\r?\n` matches the first `\n`, then lazy group must match at least... it can match empty, then `\r?\n` needs a newline — next char is 'e'. So group expands to `export class Tiger {`, then `\n`, then `<<<REPLACE>>>`. Should match.

Then `<<<REPLACE>>>\r?\n([\s\S]*?)\r?\n<<<END>>>`: after REPLACE: `\nexport class Tiger { // evo-mock-ok\n<<<END>>>`. Group = `export class Tiger { // evo-mock-ok`, then `\n`, then END. Matches.

Hmm so why no block? Maybe the issue is the regex construction: `escRe(MK('PATCH'))` — MK('PATCH') = `<<<PATCH>>>`. escRe escapes `<`? No, `<` isn't in the char class. Fine.

Wait — the issue: `RE_ANY_BLOCK` is a global regex used with exec, and `RE_BLOCK` global. Both fine.

Hmm, maybe the problem is that the mock server returns content but... Actually attempts show `applied: []` and `blocks` field not shown in summary (genSummary strips blocks). The stage log says "no patch block parsed" meaning blocks.length===0.

Possible cause: the file content read... no, parse is on assistantText.

Let me reconsider: maybe the mock returns content with `\n` literal? The supervisor said "为换行" (i.e., \n is newline). OK.

Hmm, maybe the issue is that the regex is defined at module top-level and `RE_BLOCK.lastIndex` — I set lastIndex=0 before exec. Fine.

Wait — maybe the real issue: the file was truncated in previous rounds? No, the file is syntactically valid presumably (server ran).

Let me look more carefully at the regex string concatenation:

```
const RE_BLOCK=new RegExp(
  escRe(MK('PATCH'))+'[ \\t]*([^\\r\\n]+)\\r?\\n'+
  ...
```
In the source, `'[^\\r\\n]+'` in a JS string literal → regex `[^\\r\\n]+`? No: `'[^\\r\\n]+'` is the string `[^\\r\\n]+`... wait `\\r` in a string literal is backslash + r. So the regex source is `[^\\r\\n]+` which as regex means "not backslash, not r, not n". Hmm! That's a bug: `[^\\r\\n]` in regex = character class excluding `\`, `r`, `n`. So the path capture `([^\\r\\n]+)` would not match... path is `frontend/js/tiger.js` — contains 'r'? No 'r' in "frontend/js/tiger.js"? "tiger" has 'r'! Yes! `tiger.js` contains 'r'. So the path capture stops at 'r'... Actually `[^\\r\n]+` excludes 'r' and 'n'. "frontend/js/ti" then 'g','e','r' — 'r' excluded, so capture = `frontend/js/tige`? then requires `\r?\n` — next char is 'r', not newline. So the whole PATCH part fails to match at that position. Hence no blocks!

Also `\\r?\\n` in string → regex `\r?\n` correct (since `\\r` → `\r` in regex source... wait). Let's be careful: string literal `'\\r?\\n'` produces characters: `\`,`r`,`?`,`\`,`n`. As regex source that's `\r?\n` → CR optional then LF. Correct.

And `'[^\\r\\n]+'` produces `[^`,`\`,`r`,`\`,`n`,`]`,`+` → regex class excluding CR and LF. Correct! I confused myself. `\\r` in string = backslash + r, which in regex is escape for CR. So the class is `[^CR,LF]`. Fine.

Hmm so regex is fine. Then why no match?

Let me re-check `escRe`: `s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')`. For `<<<PATCH>>>` no special chars. OK.

So what else? Maybe the mock server's response format differs — e.g., the mock returns `choices[0].message.content` — yes. But maybe the mock returns content with the markers... The supervisor said the content is exactly that.

Hmm, wait: maybe the issue is `assistantText` — I do `const content=typeof msg.content==='string'?msg.content:''`. Fine.

Unless... the mock server returns `message.content` but also the model streams? No.

Let me reconsider: maybe the failure is that `parsePatches` is fine but `applyBlocks` fails and... no, log says "no patch block parsed".

Hmm, could `RE_BLOCK` be broken because I used `new RegExp` with a string containing `MK('PATCH')` evaluated at module load — MK defined before. Yes.

Wait... maybe the actual issue: the test's fake Qwen4 returns content where `\n` is a literal backslash-n? The supervisor wrote "（JSON 字符串，\n 为换行）" meaning in the JSON string \n is newline. So actual content has real newlines.

Hmm, but maybe the mock server returns the content as a JSON string where the supervisor wrote `\n` inside a template literal in JS: `const ok=\`PLAN: ...\n<<<PATCH ...\`` — that's a JS template literal, so \n = newline. OK.

So why fail? Let me look at the regex once more very carefully, character by character, as it would be constructed:

`escRe(MK('PATCH'))` = `<<<PATCH>>>`
+ `[ \t]*([^\r\n]+)\r?\n`
+ `<<<SEARCH>>>\r?\n([\s\S]*?)\r?\n`
+ `<<<REPLACE>>>\r?\n([\s\S]*?)\r?\n`
+ `<<<END>>>`

Test string: `PLAN: 测试补丁\n<<<PATCH frontend/js/tiger.js>>>\n<<<SEARCH>>>\nexport class Tiger {\n<<<REPLACE>>>\nexport class Tiger { // evo-mock-ok\n<<<END>>>\nDONE`

Match attempt at `<<<PATCH`: `<<<PATCH` then `[ \t]*` matches ` `, then `([^\r\n]+)` greedy matches `frontend/js/tiger.js>>>` then backtracks to `frontend/js/tiger.js`, then `\r?\n` matches `\n`, then `<<<SEARCH>>>` matches, `\r?\n` matches `\n`, `([\s\S]*?)` lazy... then `\r?\n` then `<<<REPLACE>>>`. Works. Then `\r?\n` then lazy then `\r?\n` then `<<<END>>>`. Works.

So it should match! Unless... the file on disk differs from what's shown? The supervisor says the file content shown is current.

Hmm — maybe the issue is that the test's fake Qwen4 endpoint returns the content but my code checks `if(!content.trim())`. Fine.

Wait, maybe the problem: `meta.attempts` entries show `applied: []` and no `blocks` — genSummary doesn't include blocks, so can't tell. But stage log "no patch block parsed" is only reached when `!blocks.length`.

Alternatively... maybe the mock returns content under `choices[0].message.content` but with `reasoning_content` too. Fine.

Hmm, is it possible that the regex `RE_BLOCK` with `g` flag and my loop: `while((m=RE_BLOCK.exec(text))!==null)`. I set `RE_BLOCK.lastIndex=0` first. OK.

Unless `parsePatches` throws? No, it'd be caught.

Let me consider: maybe the actual on-disk file has the markers literally somewhere causing truncation... but the server ran and served.

Hmm, another thought: maybe the test harness's fake Qwen4 returns the content but my `callQwen` uses `fetch` to `${QWEN}/v1/chat/completions`. The test passed evolve 202 and the pipeline ran 3 rounds quickly (16:42:30.970 → .985, 15ms) — that's suspiciously fast for an HTTP call. 3 rounds in 15ms. So the mock responded instantly (local mock, plausible).

But latency_ms isn't shown. Hmm, 15ms for 3 HTTP round trips locally is plausible-ish.

OK so what if the mock returns `{"choices":[{"message":{"content": ok}}]}` where ok contains real newlines — fine.

Let me think about `escRe` again... `/[.*+?^${}()|[\]\\]/g` — in a regex literal, `[\]\\]` is a class containing `]` and `\`. Fine.

Hmm, maybe the problem is different: the SEARCH text `export class Tiger {` — applyBlocks would find it. But we never got there.

Could the issue be that `assistantText` is empty because the mock returns content in `message.content` as an array? Unlikely.

Alternatively — maybe the mock server returns the JSON with the content field but my code reads `data.choices[0].message.content`... yes.

Hmm, let me reconsider the possibility that the file on disk is NOT what's shown — e.g., the previous round's FILE block got truncated at a `<<<END>>>` literal... but the shown file has no literal markers (uses MK). The supervisor said "前两轮你的文件就是因为这个被截断" and now shows the current full file which looks complete and ends with resolveEvoPath. So it's complete.

So there must be a real bug. Let me re-examine `MK`: `const MK=(s)=>'<'+'<<'+s+'>>'+'>';` → `<<<PATCH>>>`. Good.

Hmm wait — is `MK` defined before `RE_BLOCK`? Yes, line order: MK, escRe, RE_BLOCK.

OK, alternative theory: the test's fake Qwen4 might return content where the markers are exactly as given, but my regex requires the PATCH line to be `<<<PATCH` followed by `[ \t]*` then path. Given `<<<PATCH frontend/js/tiger.js>>>` — fine.

Unless... the test fixture's `frontend/js/tiger.js` doesn't contain `export class Tiger {`? Then applyBlocks would report SEARCH matched 0 times, not "no patch block parsed".

Hmm, so "no patch block parsed" strongly implies blocks.length===0.

OH WAIT. I see it! In `runPipeline`, I compute `const {blocks,summary}=parsePatches(assistantText);` — but `parsePatches` uses the module-level global regexes `RE_BLOCK` and `RE_ANY_BLOCK`. That's fine single-threaded.

Hmm... unless `RE_BLOCK` is not global-flagged properly... it is.

Let me reconsider: is it possible that the fake Qwen4 returns `content` with `\n` but my `callQwen` throws on `!r.ok`? No, then attempts would show error.

Actually! Look at attempts: `{"applied":[],"check":{"ok":false}}` — no `finish_reason`, no `usage`, no `latency_ms` in the summary output... genSummary maps `n:a.n, latency_ms:a.latency_ms, finish_reason:a.finish_reason, usage:a.usage, applied:a.applied, check:{ok:a.check.ok}`. The supervisor's printed JSON shows only `applied` and `check` keys — meaning n, latency_ms, finish_reason, usage were all `undefined` (JSON.stringify drops undefined)! 

So `resp` was undefined?? No — if callQwen threw, we'd push att with finish_reason:'error' and error field. The att shown has no `error` key either... but genSummary doesn't map `error`. Right, genSummary only maps those keys. So we can't tell.

But `n` is undefined → `n:round` where round is a number... `att={n:round,...}` — n would be 1,2,3. Unless JSON.stringify dropped it? No, 1 is not undefined.

Hmm! Unless the attempts shown are from a different code path... The supervisor printed `attempts` from the job response, which is genSummary output. If `n` were 1, it'd show `"n":1`. It shows only applied and check. So `a.n` is undefined, `a.latency_ms` undefined, `a.finish_reason` undefined, `a.usage` undefined.

That means the attempts array entries were created without those fields... In my code, both push sites set n. Unless... the file on disk differs from shown!

Hmm, OR the supervisor's print is a filtered/abbreviated view. Possibly they printed a mapped subset. Can't rely.

Let me step back and think about what's most likely, given I can't run code.

Actually — big realization: maybe the fake Qwen4 mock returns the content, and my regex works, but... hmm.

Let me reconsider the regex escaping issue once more, but for `MK('SEARCH')` etc. All fine.

New idea: What if the mock's content uses `\n` but the JSON the mock returns has the content with escaped newlines and my parse is fine...

Alternatively, what if the mock returns `{"choices":[{"message":{"content":"..."}}],"usage":{...}}` but with `finish_reason` absent — fine.

Hmm, what if the mock server responds with `Content-Type: text/event-stream`? Doesn't matter, I use r.text().

OK. Let me consider that maybe the problem is in `parsePatches`'s infinite-loop guard: `if(m.index===RE_BLOCK.lastIndex)RE_BLOCK.lastIndex++;` — irrelevant.

Honestly, maybe the real bug: the regex requires `\r?\n` immediately after `<<<SEARCH>>>`, but what if the mock content has `<<<SEARCH>>>\n` — yes it does.

Hmm, hold on. Let me recount the mock string: 

`<<<PATCH frontend/js/tiger.js>>>\n<<<SEARCH>>>\nexport class Tiger {\n<<<REPLACE>>>\nexport class Tiger { // evo-mock-ok\n<<<END>>>`

Yes.

So regex should match. Unless the regex source string got mangled: `'[^\\r\\n]+'` — wait, in the *shown file*, is it `'[^\\r\\n]+'`? Yes: `escRe(MK('PATCH'))+'[ \\t]*([^\\r\\n]+)\\r?\\n'+`.

Hmm, `[ \\t]*` → regex `[ \t]*`. Fine.

I'm stuck on theory. Let me consider a totally different explanation: **the file on disk is truncated/different**. The supervisor said the shown content is the current file. But the test results show `PASS 目录穿越被拒`, `PASS 原静态路由仍工作`, and overlay 404 with path missing `frontend/` — consistent with the shown code (rel = m[2] without frontend prefix). So the shown code IS what ran. Good — that confirms resolveEvoPath bug #1 is real and in the shown code.

So for bug #2, the shown code ran and produced "no patch block parsed". So the regex genuinely failed on that input. Let me test the regex mentally with extreme care about `escRe` on `<<<PATCH>>>`:

`escRe('<<<PATCH>>>')`: the regex `/[.*+?^${}()|[\]\\]/g` — does it match `<`? No. `>`? No. So unchanged.

Hmm... unless `MK` returns something else. `'<'+'<<'+s+'>>'+'>'` = `<` + `<<` + `PATCH` + `>>` + `>` = `<<<PATCH>>>`. Yes, 3 `<` and 3 `>`.

OK so the pattern is `<<<PATCH>>>`... wait!! The pattern is `escRe(MK('PATCH'))` = `<<<PATCH>>>` — but the input has `<<<PATCH frontend/js/tiger.js>>>`. The pattern requires `>>>` immediately after PATCH! Because MK('PATCH') = `<<<PATCH>>>`, but the actual block header is `<<<PATCH path>>>` — i.e., `<<<PATCH` + space + path + `>>>`. My regex expects `<<<PATCH>>>` literally. THAT'S THE BUG!

Yes! The header is `<<<PATCH frontend/js/tiger.js>>>`, not `<<<PATCH>>>`. So the regex must be `<<<PATCH` + `[ \t]*` + path + `>>>`.

Great. Fix: build header regex as `escRe('<'+'<<'+'PATCH')` i.e. `MK('PATCH').slice(0,-3)`? Better: define `const OPEN=(s)=>'<'+'<<'+s;` and `const CLOSE='>>'+'>';`. Then RE_BLOCK uses `escRe(OPEN('PATCH'))+'[ \\t]*([^\\r\\n]+?)\\s*'...` hmm need to consume the trailing `>>>`.

Pattern: `OPEN('PATCH') + '[ \\t]*([^\\r\\n]+?)' + escRe(CLOSE) + '\\r?\\n' + ...`

Where path group is lazy up to `>>>`. Use `([^\\r\\n]+?)` lazy then `escRe('>>>'+'>')`. Careful: path could contain `>`? No.

Also RE_ANY_BLOCK should be `OPEN('PATCH')`.

Also in the self-heal message I use `MK('PATCH')` — that's just text, fine, but better to use OPEN('PATCH')+' 路径'+CLOSE. Minor.

Also the system prompt uses MK('PATCH')+' 路径' → produces `<<<PATCH>>> 路径` which is wrong! Should be `<<<PATCH 路径>>>`. Fix that too.

Now also fix resolveEvoPath rel prefix: rel = 'frontend/' + rest.

Check: `/frontend/evo/base/tiger.html` → rest = `tiger.html` → rel = `frontend/tiger.html`. And `/frontend/evo/base/` → rest empty → `frontend/tiger.html`. And `/frontend/evo/<gen>/js/tiger.js` → `frontend/js/tiger.js`.

Also the test "候选代覆盖层返回改后文件": overlay file at `generations/<gen>/files/frontend/js/tiger.js`. Good.

Also "候选代未改文件回落原文件": e.g. `/frontend/evo/<gen>/frontend/...`? Hmm, they'd request something like `/frontend/evo/<gen>/js/other.js` → rel `frontend/js/other.js` → overlay missing → repo file. Good.

Now, also check the promote/rollback tests failed only because evolve failed. And "generation diff 含补丁" etc.

Another thing: in `runPipeline`, the diff for a file uses `join(ROOT,rel)` as orig — correct now with frontend prefix.

Also `pickIssue` uses `issue.gen` — the diagnosis cards have `roadmap:[{gen,issue,...}]` and issues have ids. genId = `${assetId}-g${gen}-${Date.now().toString(36)}`. Currently I use `issue.gen||(issue.id||'x')` — issue objects may not have `gen`. Better: look up roadmap entry for the issue to get gen. Let me fix: compute `const rm=(asset.roadmap||[]).find(r=>r&&r.issue===issue.id)||{}; const gen=rm.gen||issue.gen||1;` and use that for genId and meta.gen.

Also `meta.gen` similarly.

Now also potential issue: the test "语法闸门触发自修复后成功" — mock returns a syntax-broken patch first then good. Our loop handles.

One more: in the loop, after a successful apply but syntax fail, we `continue` — but we already wrote the broken file to overlay (in checking step we write dst before node --check). That leaves a broken overlay file; next round overwrites. Acceptable, but if all rounds fail we leave broken files in overlay while meta.files may be set... Actually meta.files is only set after syntax OK. But the overlay dir contains the broken file. On failure status, preview would serve broken file. Minor; but let's clean: on failure, remove overlay files not in meta.files? Simpler: in checking, write to a temp path for node --check instead of the overlay. Use `join(outDir, rel)` — hmm, node --check needs a file. Could write to `genDir/.check/<rel>`. Let's do that to avoid polluting overlay. Actually simpler: keep writing to overlay but on final failure, delete overlay files not in meta.files. I'll use a separate check dir — cleaner.

Let me implement: `const checkDir=join(genDir(meta.genId),'.check');` write there and check there.

Also: `within(EVO_DIR,src)` in promote — src is under GEN_ROOT which is under EVO_DIR. Fine.

Also `backupDir` returned as relative(EVO_DIR,backupDir) — rollback uses `m.promoted.backupDir` which is the absolute path stored in meta. Good.

Another potential issue: `sendJson(res,/json/i.test(String(e))||e instanceof SyntaxError?400:500,...)` — weird but harmless. Let me simplify to SyntaxError→400 else 500. Minor, I'll patch.

Also `readJsonBody` JSON.parse errors → SyntaxError → 400. Good.

Now, also the `state` route: `live` uses metas with promoted. Fine.

Let me also double check `resolveEvoPath` for genId 'base': returns repo file. Good.

Also need: `if(genId==='base'||!existsSync(overlay)||!within(ROOT,join(ROOT,rel)))` — `within(ROOT, join(ROOT,rel))` checks rel doesn't escape ROOT. Fine.

Now write the patches.

Patch 1: markers/regex.

SEARCH:
```
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const escRe=(s)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const RE_BLOCK=new RegExp(
  escRe(MK('PATCH'))+'[ \\t]*([^\\r\\n]+)\\r?\\n'+
  escRe(MK('SEARCH'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('REPLACE'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('END')),'g');
const RE_ANY_BLOCK=new RegExp(escRe(MK('PATCH')),'g');
```
REPLACE:
```
const MK=(s)=>'<'+'<<'+s+'>>'+'>';
const OPEN=(s)=>'<'+'<<'+s;
const CLOSE='>>'+'>';
const escRe=(s)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const RE_BLOCK=new RegExp(
  escRe(OPEN('PATCH'))+'[ \\t]*([^\\r\\n]+?)'+escRe(CLOSE)+'\\r?\\n'+
  escRe(MK('SEARCH'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('REPLACE'))+'\\r?\\n([\\s\\S]*?)\\r?\\n'+
  escRe(MK('END')),'g');
const RE_ANY_BLOCK=new RegExp(escRe(OPEN('PATCH')),'g');
```

Wait: SEARCH/REPLACE/END markers are `<<<SEARCH>>>` = MK. Good.

But careful: the path group `([^\r\n]+?)` lazy followed by `>>>` — for `<<<PATCH frontend/js/tiger.js>>>` gives path `frontend/js/tiger.js`. Good. But what if the model writes `<<<PATCH>>>` with no path? Then `[ \t]*` then lazy needs ≥1 char then `>>>` — `>>>` immediately: `[ \t]*` matches empty, then group must match at least one char before `>>>`... the text is `>>>\n` — group would need ≥1 char, next chars are `>`,`>`,`>`; group could match `>` then need `>>>` — fails. So no match; fine (malformed anyway).

Hmm, but also there's a risk: what if the model writes the path with trailing spaces. Fine.

Patch 2: system prompt PATCH line: `MK('PATCH')+' 路径',` → `OPEN('PATCH')+' 路径'+CLOSE,` and `MK('FILE')+' 路径',` → `OPEN('FILE')+' 路径'+CLOSE,`.

Patch 3: self-heal message `MK('PATCH')` → `OPEN('PATCH')+' 路径'+CLOSE`.

Patch 4: resolveEvoPath rel prefix.

Patch 5: genId/gen from roadmap.

Patch 6: check dir.

Let me write them precisely matching the shown file text.

For patch 5, current code:
```
      const genId=assetId+'-g'+(issue.gen||(issue.id||'x'))+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:issue.gen||((asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{}).gen||1,
```
Replace with:
```
      const rm=(asset.roadmap||[]).find((r)=>r&&r.issue===issue.id)||{};
      const genNo=rm.gen||issue.gen||1;
      const genId=assetId+'-g'+genNo+'-'+Date.now().toString(36);
      const meta={
        genId,
        assetId,
        issueId:issue.id,
        gen:genNo,
```

Patch 6: checking block:
```
    for(const rel of changed){
      if(!/\.(js|mjs)$/i.test(rel))continue;
      const dst=join(outDir,rel);
      mkdirSync(dirname(dst),{recursive:true});
      writeFileSync(dst,work[rel]);
      const res=await nodeCheck(dst);
```
→
```
    const checkDir=join(genDir(meta.genId),'.check');
    for(const rel of changed){
      if(!/\.(js|mjs)$/i.test(rel))continue;
      const dst=join(checkDir,rel);
      mkdirSync(dirname(dst),{recursive:true});
      writeFileSync(dst,work[rel]);
      const res=await nodeCheck(dst);
```

Also acceptance lookup: `(asset.roadmap||[]).filter((r)=>r&&r.issue===meta.issueId)` fine.

Also one more: in `runPipeline`, `meta.files` accumulates across rounds; if round 2 applies different files, round 1's files remain. Since we reset work each round and only write changed files on success, and we break on success, it's fine.

Also potential: `okFiles` includes inherited? No, meta.files only changed.

Now static-server patch: the grep shows lines 164-169 already have the evolution hooks. Let me check what's there:

```
164:   if(pathname.startsWith('/api/evolution/')){
167:   const evo=resolveEvoPath(pathname);
169:   if(evo)p=evo.file;
```
I don't have the full text of static-server.mjs. The grep only shows those lines. I need to produce a PATCH with exact SEARCH text — risky. But the tests show static routing works and evolution API works, so static-server is already correctly patched. The supervisor said "只输出需要的块". Since static-server passes all its tests (原静态路由仍工作, /api/llm/status 仍工作, 目录穿越被拒), I should NOT patch it. Good — only patch evolution-api.mjs.

But wait: "目录穿越被拒" passed — with my fix, does traversal still get rejected? `/frontend/evo/base/../../etc/passwd` — the URL pathname may be normalized by the server before. safeRel rejects `../`. Good.

One concern: with rel now prefixed by 'frontend/', a request `/frontend/evo/base/js/tiger.js` maps to `frontend/js/tiger.js`. The test expects the repo file at `<ROOT>/frontend/js/tiger.js`. The 404 message showed `/private/tmp/tib-evo-test/js/tiger.js` — confirming the fixture has `frontend/js/tiger.js` presumably. Good.

Also `resolveEvoPath` should handle rest starting with '/'? The regex `(.*)$` after `evo/<gen>/` — rest won't start with '/' unless double slash. safeRel normalizes.

Let me also make sure `rel` for empty: `if(!rel||rel==='/')rel='tiger.html';` then prefix.

Write final code for resolveEvoPath:

```
export function resolveEvoPath(pathname){
  if(typeof pathname!=='string')return null;
  const m=/^\/frontend\/evo\/([A-Za-z0-9_-]+)\/(.*)$/.exec(pathname);
  if(!m)return null;
  const genId=m[1];
  let rest=m[2]||'';
  if(!rest||rest==='/')rest='tiger.html';
  const rel=safeRel('frontend/'+rest);
  if(!rel)return null;
  const overlay=normalize(join(GEN_ROOT,genId,'files',rel));
  if(!within(GEN_ROOT,overlay))return null;
  const repo=normalize(join(ROOT,rel));
  if(!within(ROOT,repo))return null;
  if(genId==='base'||!existsSync(overlay))return {genId,rel,file:repo};
  return {genId,rel,file:overlay};
}
```

Note: pathname may include query? No, static-server passes pathname.

Now also: does static-server decode URI? Probably. Fine.

Let me write the patches now. Keep them minimal and exact.

Also should I fix the `sendJson` error code line? Minor, skip to reduce risk. Actually it's harmless.

One more consideration on the "no patch block parsed" — also possible the model output has `<<<PATCH frontend/js/tiger.js>>>` — handled.

Let me produce output.