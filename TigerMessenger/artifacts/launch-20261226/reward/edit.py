from pathlib import Path
def change(name,*pairs):
 p=Path(name);s=p.read_text()
 for a,b in pairs:
  assert s.count(a)==1,a
  s=s.replace(a,b)
 p.write_text(s)
change('src/ui/uiLayers.js',
("const state={group:null,monitor:false};","""const REWARD_KEY='tm.reward.town.v1';
const authoring=UI_DEV&&(q.get('dev')==='1'||q.get('editor')==='build'||q.get('authoringEmbed')==='1');
let earned=false;
try {
 earned=localStorage.getItem(REWARD_KEY)==='1'||!!localStorage.getItem('morris-townscaper-refactor-v1')||
   !!localStorage.getItem('morris-townscaper-rea-v1')||
   ['morris-townscaper-refactor-saves-v1','morris-townscaper-saves-v1'].some(key=>{
     try{return JSON.parse(localStorage.getItem(key)||'[]').some(row=>row?.data);}catch{return false;}
   });
} catch {}
export function townRewardEarned(){return earned;}
export function unlockTownReward(){
 if(earned)return false;
 earned=true;
 try{localStorage.setItem(REWARD_KEY,'1');}catch{}
 return true;
}
const state={group:null,monitor:false};"""),
("if(q.get('tour')==='mountain-song')state.group=null;", """if(q.get('tour')==='mountain-song'||(state.group==='build'&&!authoring))state.group=null;"""),
("if(UI_DEV&&state.group)root.dataset.editGroup","if((UI_DEV||state.group==='build')&&state.group)root.dataset.editGroup"),
('html.tm-release [data-ui-layer="edit"],','html.tm-release [data-ui-layer="edit"]:not([data-ui-group="build"]),'),
("for(const g of EDIT_GROUPS){items.set", "for(const g of EDIT_GROUPS){if(g.id==='build'&&!authoring)continue;items.set"),
("  sceneBox.replaceChildren();","  if(!authoring)return;\n  sceneBox.replaceChildren();"),
("let lastGroup=state.group||'build';","let lastGroup=state.group||(authoring?'build':'story');"),
("export function setGroup(id){state.group=", """export function setGroup(id){
 if(id==='build'&&!authoring&&!earned)return;
 state.group="""),
("if(state.group)lastGroup=state.group;save();apply();}","if(state.group&&(state.group!=='build'||authoring))lastGroup=state.group;save();apply();}"),
("return UI_DEV&&state.group===id;","return (UI_DEV||id==='build')&&state.group===id;"))
change('index.html',('        <div id="quest-war" hidden>', '''        <button type="button" id="town-reward" aria-controls="morris-townscaper-hud">建城奖励</button>
        <div id="quest-war" hidden>'''),('    #journal-toggle:hover', '''    #town-reward { margin:10px 0 0 6px; padding:3px 9px; border:1px solid #d3ac64; border-radius:999px; background:#fff3d5; color:#714b12; font:600 11px system-ui; cursor:pointer; }
    #town-reward[aria-disabled="true"] { background:transparent; border-color:#a8aba5; color:#55615f; cursor:help; }
    #town-reward:hover { background:#ffe7ae; }
    #journal-toggle:hover'''))
change('src/quest/questSystem.js',('import * as THREE from "three";','''import * as THREE from "three";
import { setGroup, townRewardEarned, unlockTownReward } from "../ui/uiLayers.js?v=ui-layers-r6-joystick";'''),
('  // 预热主站记忆模块', '''  const reward = document.getElementById("town-reward");
  if (journalCount() > 0) unlockTownReward();
  function syncReward() {
    if (!reward) return;
    const ready = townRewardEarned();
    reward.textContent = ready ? "✦ 建城" : "建城奖励";
    reward.title = ready ? "打开建城奖励，建造和保存城堡" : "送达第一封信，解锁建城";
    reward.setAttribute("aria-label", reward.title);
    reward.setAttribute("aria-disabled", String(!ready));
  }
  syncReward();
  reward?.addEventListener("click", () => {
    if (!townRewardEarned()) return showToast(reward.title, 3);
    if (!document.getElementById("morris-townscaper-hud")) return showToast("建城场景尚未就绪，请稍后再试", 3);
    toggleJournal(false);
    setGroup("build");
  });

  // 预热主站记忆模块'''),
('        showToast(`「${q.letter}」已送达 ${q.receiver.name}！`);','''        const unlocked = unlockTownReward();
        syncReward();
        showToast(`「${q.letter}」已送达 ${q.receiver.name}！` + (unlocked ? "  已解锁建城奖励" : ""), unlocked ? 5 : 3);'''))
change('src/world/morrisTownscaper.js',("import {onUiLayersChange}","import {onUiLayersChange,setGroup}"),("returnToPlayer(){if(active)toggle.click();else menu.restoreCamera();morrisViewer.returnToPlayer?.();}","returnToPlayer(){setGroup(null);}"))
