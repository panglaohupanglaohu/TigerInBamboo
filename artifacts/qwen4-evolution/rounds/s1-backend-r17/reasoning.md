The issue: static-server has a check `if(!p.startsWith(ROOT)){403}`. Need to see the exact code around line 164-175. I don't have the full file. Let me guess based on grep. I need to output a PATCH with exact SEARCH text. Risky. Let me request... I can't. I'll have to infer.

Common pattern:
```
  const evo=resolveEvoPath(pathname);
  let p;
  if(evo)p=evo.file;
  else p=normalize(join(ROOT,pathname));
  if(!p.startsWith(ROOT)){res.writeHead(403,{'Content-Type':'text/plain'});res.end('forbidden');return;}
```

I don't know exact. Hmm. The grep showed lines 164,167,169. Line 169 `if(evo)p=evo.file;` and presumably 170 `else p=normalize(join(ROOT,pathname));` then 171 the 403 check.

I'll write a PATCH that modifies the 403 check to allow evo paths. But SEARCH must match exactly. Safer: use a SEARCH on a unique short snippet. I could search for `if(evo)p=evo.file;` and replace with `if(evo)p=evo.file;else p=normalize(join(ROOT,pathname));` — but that duplicates.

Better approach: I'll ask... no. Let me just produce a patch anchored on the 403 line with a plausible form, and note risk. Actually a smarter trick: make the patch on line 169 region only, and set a flag. But the 403 check is unknown.

Alternative: I can make resolveEvoPath return the overlay file, and the 403 check fails. Instead, I could avoid touching the 403 line by... no, must fix.

I'll guess the standard form used in this repo. Given the style (compact, no spaces), likely:

```
  if(!p.startsWith(ROOT)){res.writeHead(403,{'Content-Type':'text/plain; charset=utf-8'});res.end('403 forbidden');return;}
```

Too uncertain. Best: output a PATCH with SEARCH being just `if(evo)p=evo.file;` replaced by `if(evo){p=evo.file;}else ` ... no.

Hmm, what if I instead make the patch target the else branch and add a global allowlist? The 403 check uses `p`. If I can't see it, I can't change it.

Pragmatic: I'll output a patch that changes line 169 to also record evo, and change the 403 condition — but I need the literal.

Let me reconsider: maybe I should output a patch with SEARCH containing a multi-line block that I reconstruct from the spec: the spec said "再 `const evo=resolveEvoPath(pathname); if(evo) p=evo.file; else p=normalize(join(ROOT,pathname));`（把原来的 `let p=...` 改成这样）". So the code I wrote last round is exactly:

```
  const evo=resolveEvoPath(pathname);
  let p;
  if(evo)p=evo.file;
  else p=normalize(join(ROOT,pathname));
```

And the 403 check was pre-existing in static-server.mjs (not written by me). Typical pre-existing code in such a server:

```
  if(!p.startsWith(ROOT)){res.writeHead(403);res.end('forbidden');return;}
```

I'll take a different, robust approach: make the SEARCH/REPLACE only on my own lines, and additionally... the 403 still blocks.

OK alternative robust fix that doesn't require seeing the 403 line: have resolveEvoPath return a file path *inside* ROOT? No — overlay is in EVO_DIR outside ROOT.

Hmm, but actually: could I make the overlay path pass the ROOT check? If EVO_DIR is inside ROOT normally (evolution-lab under ROOT), then p.startsWith(ROOT) is true. Only in the test (EVOLUTION_DIR=/tmp/...) does it fail. So the fix must relax the check.

I'll just guess and also provide a fallback: I'll write the patch to replace the 403 guard line with a version that allows evo. To maximize match chance, I'll use a SEARCH that is a single line likely exact. Risk.

Better idea: use two SEARCH/REPLACE groups? No, one must match.

Alternative: I could ask the supervisor for the file. But protocol says output blocks. Given constraints, I'll output a patch anchored on `if(evo)p=evo.file;` — replacing it with a block that sets p and, crucially, I can't remove the later check.

Hmm... unless! I can make the later check pass by making `p` a path under ROOT via a symlink? No.

Wait — another approach: I can bypass the 403 by having resolveEvoPath's returned file be under ROOT when possible... no.

Decision: I'll output the patch guessing the 403 line, but make the SEARCH minimal and likely: many such servers write:

```
  if(!p.startsWith(ROOT)){res.writeHead(403,{'Content-Type':'text/plain'});res.end('403');return;}
```

Too many variants. Instead, safest: SEARCH on `let p;` ... no.

New idea: I can neutralize the 403 check without editing it, by making the overlay file path *be* under ROOT: create a symlink? Not allowed (fs writes at request time... actually resolveEvoPath could, but ugly).

Actually! Cleanest: in resolveEvoPath, if the overlay file is outside ROOT, we can't. But we could instead have static-server serve it... no.

OK, final: I'll output a PATCH with SEARCH being the two lines I know I wrote plus the following line as I best guess, and if it fails the supervisor will send the file. Actually better: make SEARCH only my known lines and REPLACE them with code that *pre-empts* the 403 by writing the response and returning early for evo paths! That is:

```
  const evo=resolveEvoPath(pathname);
  if(evo){ serveEvo(evo, res); return; }
  let p;
  if(evo)p=evo.file;
  else p=normalize(join(ROOT,pathname));
```

But serveEvo needs Range/MIME logic which lives below. Hmm, but I could duplicate minimal serving: read file, stat, handle Range, MIME by extname. static-server imports createReadStream, statSync, extname, spawn. I'd need MIME map — unknown.

Simpler: for evo paths, serve with a simple handler: stat, Range support, content-type from extname via a small map. That's self-contained and avoids the 403 entirely. But it duplicates logic and might break the "其余 Range/MIME 逻辑不变" requirement... but it's a fix.

Hmm, but the supervisor explicitly said: "这个 403 检查应只作用于非覆盖层路径（evo 为 null 时）。请只输出 static-server.mjs 的一个 PATCH". So they expect editing the 403 line. They'll accept a patch that does the early-return approach too, probably. But they said the 403 check should only apply when evo is null — meaning modify that condition.

I think the best bet: output a patch that modifies the 403 guard, guessing its text. To hedge, I can make the SEARCH a larger block starting from my known lines through the guard — but the guard text is the unknown part.

Given uncertainty, I'll go with the early-return approach? That requires knowing MIME handling... Actually I can just do: for evo, set p and skip the check by... 

Hmm, what about: replace `if(evo)p=evo.file;` with `if(evo){p=evo.file;}else p=normalize(join(ROOT,pathname));` and then the guard `if(!p.startsWith(ROOT))` still fails.

OK. Let me just guess the guard. Common in this repo (I wrote static-server earlier? No, it pre-existed with /api/llm/status). A typical minimal node static server guard:

```
  if(!p.startsWith(ROOT)){res.writeHead(403,{'Content-Type':'text/plain'});res.end('forbidden');return;}
```

I'll go with a SEARCH that includes only the distinctive substring `if(!p.startsWith(ROOT)){` ... but SEARCH must be replaced fully; I can replace just that substring! SEARCH = `if(!p.startsWith(ROOT)){` REPLACE = `if(!evo&&!p.startsWith(ROOT)){`. That's a minimal, unique-ish substring that avoids guessing the rest of the line! 

Is `if(!p.startsWith(ROOT)){` unique in the file? Likely yes. And it's a substring replacement — allowed since SEARCH just needs to appear exactly once. 

But what if the guard is written as `if (!p.startsWith(ROOT)) {` with spaces? The grep didn't show it. Risk remains but substring approach minimizes it. Hmm, if it doesn't match, patch fails and supervisor resends.

Alternatively use SEARCH `p.startsWith(ROOT)` → REPLACE `(!evo&&!p.startsWith(ROOT))`. That's even more robust to spacing! `p.startsWith(ROOT)` appears once presumably. Replace with `(!evo&&!p.startsWith(ROOT))`. Then `if(!(!evo&&p.startsWith(ROOT))){...}` — wait original `if(!p.startsWith(ROOT))` becomes `if(!(!evo&&p.startsWith(ROOT)))`. Correct logic: 403 when not(evo && under ROOT)... let's verify: we want 403 if (!evo && !underRoot). New condition: !(!evo && underRoot) = evo || !underRoot. That 403s when evo is true! Wrong.

We want: 403 iff (!evo && !underRoot). Original: !underRoot. So replace `p.startsWith(ROOT)` with `(evo||p.startsWith(ROOT))`: then !（evo||underRoot) = !evo && !underRoot. Correct!

So SEARCH `p.startsWith(ROOT)` REPLACE `(evo||p.startsWith(ROOT))`. Nice and spacing-agnostic. But is `p.startsWith(ROOT)` unique? Probably. Also there might be another use... risk acceptable.

Hmm but what if the guard uses a different variable or `path.startsWith`. I'll go with it, and mention in PLAN.

Actually, safer combined: I'll do the replacement on `p.startsWith(ROOT)`. Good.

Also need to double check: does the file define `evo` before the guard? Yes, line 167.

Output: brief PLAN + one PATCH + DONE.

Also should I keep evolution-api.mjs unchanged? Yes, supervisor said only static-server patch.

Wait — but the supervisor's earlier note about nodeCheck/--label/realpath: those are already fixed in the current file (nodeCheck uses --input-type=module, runDiff has --label, resolveEvoPath uses realpath). Yes, current file shows all three fixed. Good.

One concern: `evo` variable declared with const at line 167 — inside createServer callback, fine.

Write it.