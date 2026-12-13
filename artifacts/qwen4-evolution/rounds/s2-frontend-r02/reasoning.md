The only missing file is stageLink.js. Also need to patch tiger.html. Let me check tiger.html line 87 context — I only have grep. I need a SEARCH block matching exactly. I have line 87: `   <script type="module" src="js/main.js"></script>` and line 88 ` </body>`. Indentation: grep shows "87:   <script..." — the grep output format is "87:" then content. Content appears to be `   <script type="module" src="js/main.js"></script>` (3 spaces?) and ` </body>` (1 space). Risky. Safer: use SEARCH with just `<script type="module" src="js/main.js"></script>` which is unique and doesn't depend on leading whitespace... but SEARCH must match verbatim substring — it is a substring, so it works regardless of indentation. Replace with same plus newline and the new script tag with matching indentation.

So:
<<<SEARCH>>>
<script type="module" src="js/main.js"></script>
<<<REPLACE>>>
<script type="module" src="js/main.js"></script>
   <script type="module" src="js/evolution/stageLink.js"></script>

Good.

Now stageLink.js: keep short.

Also engine.html already patched, evolution.js exists, css exists. So only two blocks needed.

Write stageLink.js concisely.