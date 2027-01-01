from pathlib import Path
def edit(file,*pairs):
 p=Path(file); s=p.read_text()
 for a,b in pairs:
  assert s.count(a)==1,a
  s=s.replace(a,b)
 p.write_text(s)
edit('index.html',('#quest-war{margin', '''#quest-war[hidden]{display:none}
#quest-flight{display:block;margin-top:5px;line-height:1.65;font-size:12px}
#quest-flight kbd{display:inline-block;padding:0 4px;border:1px solid #719e93;border-radius:4px;color:#175b50;background:#edf8f3;font:600 11px/16px system-ui}
#quest-war{margin'''),('<div id="quest-war">','<div id="quest-war" hidden>'))
edit('src/main.js',('const quest = createQuestSystem({','''const tourName = entryParams.get("tour") || "";
const warMenu = tourName.endsWith("-battle") || tourName === "fleet-command" ||
  !!entryParams.get("battleAt") || ["vikingMuster", "dragonMarch", "batianAuto"].some(key => entryParams.get(key) === "1");
const quest = createQuestSystem({
  guideFirstFlight: !warMenu,'''),('    for (const target of batianTargets) {','    sel.closest("#quest-war").hidden = !warMenu;\n    for (const target of batianTargets) {'),('quest.updateInteraction(dt);','quest.updateInteraction(dt, airshipRide.getState(), airshipHint?.classList.contains("show"));'),('const airshipRide = createAirshipRide({','const airshipHint = document.getElementById("airship-hint");\nconst airshipRide = createAirshipRide({'),('elHint: document.getElementById("airship-hint"),','elHint: airshipHint,'),('航空艇已降临到面前 · 走到绳下按 [F] 登艇','热气球航空艇已到达 · 走到垂绳下按 [F] 登艇'))
edit('src/quest/questSystem.js',('  isBusyRiding = () => false,','  guideFirstFlight = false,\n  isBusyRiding = () => false,'),('  function updateQuestUI() {','''  let flightLine = null;
  let lastHint = "";
  function updateFlightHint(state, nearTiger, canBoard) {
    const hint = flightHint(state, nearTiger, canBoard);
    if (hint === lastHint) return;
    lastHint = hint;
    flightLine.innerHTML = hint.replace(/\\b(WASD|Space|Ctrl|F|Q|E)\\b/g, "<kbd>$1</kbd>");
  }

  function updateQuestUI() {
    flightLine = null;
    lastHint = "";'''),('    if (questPhase === "idle") {\n      elQuestStatus.innerHTML =','''    if (guideFirstFlight && questIndex === 0 && questPhase === "idle") {
      elQuestStatus.innerHTML = '乘<strong>热气球</strong>，找到<strong>小虎</strong><span id="quest-flight" aria-live="polite"></span>';
      flightLine = elQuestStatus.querySelector("#quest-flight");
      updateFlightHint("idle", false, false);
      if (elCompassLabel) elCompassLabel.textContent = q.sender.name;
    } else if (questPhase === "idle") {
      elQuestStatus.innerHTML ='''),('  function updateInteraction() {','  function updateInteraction(dt, state = "idle", canBoard = false) {'),('    const near = currentTarget();','    const near = currentTarget();\n    if (flightLine) updateFlightHint(state, !!near, canBoard);'))
with open('src/quest/questSystem.js','a') as f:
 f.write('\n'+Path('artifacts/launch-20261226/flight/hint.js').read_text().replace('summoned','canBoard').replace('走到垂绳下方，按 F 登艇','按 F 抓住垂绳，登上热气球').replace('按 E 接信','按 E 接过小虎的竹林邀请函').replace('跟随罗盘飞向小虎：WASD 飞行，Space 升，Ctrl 降，F 索降','跟着罗盘飞向小虎，按 F 索降<br>WASD 飞行 · Space 上升 · Ctrl 下降'))
