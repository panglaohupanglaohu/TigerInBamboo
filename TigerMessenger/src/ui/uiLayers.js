// UI layers: one rule for every on-screen panel (industry pattern: player HUD vs. editor tools vs. debug stats).
//
//   play     玩家 HUD：任务 / 小地图 / 罗盘 / 救援主线 / 操作提示条 / 遥控 / 交互提示 / 对话 / 提示气泡。
//            Ships with the game, always visible in play; nothing else may cover the bottom controls bar.
//            Exception: capture-clean mode (CartonBook / shot harness) hides play + edit + monitor for menu-free screenshots.
//   edit     编辑工具：构建（莫西斯湖 · 十二门徒 · 高山圣城 · 水晶城 · 地图）、剧情镜头、玩法调试（霸天舰队 · 机器人）、参数。
//            Development only. One group open at a time from the dock (bottom-right) or F1; closed by default.
//   monitor  监控：帧率探针、体素 AO 探针、湖区 / 城区实时审计、WFC 失败面板。Development only, F2.
//
// Published builds (Pages / any public host) keep the same edit dock as localhost: the owner reviews the
// live site and needs the editor there (2026-11-17 request). Opt out per URL with ?dev=0 (or the older
// ?release=1), which hides edit + monitor and skips mounting the dock — used by play-only links.
// Panels are classified by id when they appear (MutationObserver), so their own modules stay unchanged.

export const EDIT_GROUPS=[
 {id:'build',name:'构建',note:'莫西斯湖 · 十二门徒 · 高山圣城 · 水晶城 · 地图',selectors:['#morris-townscaper-hud','#lp-dlg','#citadel-editor','#ce-io','#crystal-city-editor','#map-editor']},
 {id:'story',name:'剧情 · 镜头',note:'故事板 · 截图工作台 · 景区巡览',selectors:['#storyboard-toggle','#storyboard-panel','#sb-level-config','#shot-harness-panel','#morris-live-review','#moon-lake-live-review','#citadel-live-city']},
 {id:'gameplay',name:'玩法调试',note:'机器人作业',selectors:['#robot-ops','#robot-ops-toggle']},
 {id:'params',name:'参数',note:'开发者菜单（移动 · 光照 · 天空 · 场景开关）',selectors:['#dev-toggle','#dev-panel']},
];
export const MONITOR_SELECTORS=['#tm-perf-probe','#voxel-ao-probe','#morris-live-audit','#moon-lake-live-audit','#citadel-runtime-status','#dev-wfc-failure'];
/** Player HUD (documentation + tests): hidden only by capture-clean mode, not by edit/monitor toggles. */
export const PLAY_SELECTORS=['#hud','#topleft-stack','#quest-panel','#minimap-panel','#compass','#rescue-campaign','#controls-dock','#hint-panel','#touch-controls','#toast','#intro','#startup-progress','#load-error','#fox-chat','#morris-princess-dialogue','#morris-princess-hint','#morris-horse-hint','#robot-greeting-hint','#journal-panel'];
/** Extra DOM chrome that is not in PLAY/EDIT/MONITOR lists but still must leave comic frames. */
export const CAPTURE_EXTRA_SELECTORS=['#tm-ui-dock','#npc-hint','#tram-hint','#airship-hint','#scout-hint','#elder-hint','#fox-hint','#bubble-hint','#boat-hint','#bubble','#bubble-crosshair','.toast','#touch-toggle','#touch-toggle-slot','#dive-tint'];
/** Full hide list for CartonBook / dedicated screenshot mode (strategy 1). */
export const CAPTURE_HIDE_SELECTORS=[
 ...PLAY_SELECTORS,
 ...EDIT_GROUPS.flatMap(g=>g.selectors),
 ...MONITOR_SELECTORS,
 ...CAPTURE_EXTRA_SELECTORS,
];

const STORE='tm-ui-layers-v1';
const q=new URLSearchParams(globalThis.location?.search||'');
// Local and published game pages both carry the editing dock; ?dev=0 / ?release=1 are explicit opt-outs.
export const UI_DEV=q.get('dev')!=='0'&&q.get('release')!=='1';

const REWARD_KEY='tm.reward.town.v1';
const authoring=UI_DEV&&(['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname)||q.get('dev')==='1'||q.get('editor')==='build'||q.get('authoringEmbed')==='1');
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
const state={group:null,monitor:false};
try{const s=JSON.parse(localStorage.getItem(STORE)||'{}');if(EDIT_GROUPS.some(g=>g.id===s.group))state.group=s.group;state.monitor=!!s.monitor;}catch{}
// A playtest opened from the editor inherits its browser storage. Start the
// guided walk with the player HUD without overwriting the other tab's choice.
if(q.get('tour')==='mountain-song'||(state.group==='build'&&!authoring))state.group=null;
if(q.has('editor'))state.group=EDIT_GROUPS.some(g=>g.id===q.get('editor'))?q.get('editor'):null;
const listeners=new Set();
let installed=false,dock=null;
let captureMode=q.get('cartonCapture')==='1';
let capturePrev=null; // {group,monitor} restored when leaving capture-clean

function save(){try{localStorage.setItem(STORE,JSON.stringify(state));}catch{}}
function apply(){const root=document.documentElement;
 root.classList.toggle('tm-release',!UI_DEV);root.classList.toggle('tm-monitor-on',UI_DEV&&state.monitor);
 if((UI_DEV||state.group==='build')&&state.group)root.dataset.editGroup=state.group;else delete root.dataset.editGroup;
 dock?.sync();for(const fn of listeners){try{fn({...state,captureMode});}catch(e){console.warn('[uiLayers]',e);}}}

function classify(el){
 for(const g of EDIT_GROUPS)if(g.selectors.some(s=>el.matches(s))){el.dataset.uiLayer='edit';el.dataset.uiGroup=g.id;return;}
 if(MONITOR_SELECTORS.some(s=>el.matches(s)))el.dataset.uiLayer='monitor';}
const ALL=[...EDIT_GROUPS.flatMap(g=>g.selectors),...MONITOR_SELECTORS].join(',');
function scan(node){if(node.nodeType!==1)return;if(node.matches(ALL))classify(node);for(const el of node.querySelectorAll(ALL))classify(el);}

const CSS=`
html.tm-release [data-ui-layer="edit"]:not([data-ui-group="build"]),html.tm-release [data-ui-layer="monitor"],html.tm-release #tm-ui-dock{display:none!important}
html:not(.tm-monitor-on) [data-ui-layer="monitor"]{display:none!important}
${EDIT_GROUPS.map(g=>`html:not([data-edit-group="${g.id}"]) [data-ui-group="${g.id}"]`).join(',')}{display:none!important}
/* build mode: the editor owns the left column and the right edge; player info panels step aside, the controls bar stays */
html[data-edit-group="build"] #topleft-stack,html[data-edit-group="build"] #rescue-campaign{display:none!important}
html[data-edit-group="build"] #morris-town-tools{bottom:78px!important}
html[data-edit-group="build"] #morris-townscaper{bottom:136px!important}
html[data-edit-group="build"] #morris-town-topright{right:96px!important}
html[data-edit-group="build"] #learnpanel{top:96px!important;max-height:calc(100vh - 176px)!important}
html[data-edit-group="build"] #morris-town-collapse{display:none!important}
/* the move joystick owns the bottom-left corner (≈12–160px): editor panels sit to its right while the pad is open */
html:has(#touch-pad:not([hidden])) #morris-townscaper,html:has(#touch-pad:not([hidden])) #morris-town-tools{left:176px!important}
/* the castle / crystal-city build panels take the right edge: the Townscaper learning panel steps aside while one is open */
html:has(#citadel-editor[style*="display: block"]) #learnpanel,html:has(#crystal-city-editor[style*="display: block"]) #learnpanel{display:none!important}
/* monitor stats sit bottom-right above the dock, clear of the player HUD */
#tm-perf-probe[data-ui-layer="monitor"]{left:auto!important;top:auto!important;right:12px!important;bottom:64px!important}
/* the player controls bar is always on top of editor panels */
#controls-dock{z-index:236}
#tm-ui-dock{position:fixed;right:12px;bottom:12px;z-index:400;font:13px/1.4 system-ui,-apple-system,"PingFang SC",sans-serif;color:#12232e}
#tm-ui-dock>button{border:0;border-radius:10px;padding:7px 12px;background:rgba(255,255,255,.86);box-shadow:0 4px 16px rgba(18,35,46,.22);cursor:pointer;font:600 13px/1 inherit}
#tm-ui-dock>button.on{background:#12232e;color:#fff}
#tm-ui-dock .menu{position:absolute;right:0;bottom:40px;max-height:calc(100dvh - 88px);overflow-y:auto;overscroll-behavior:contain;width:264px;padding:8px;border-radius:12px;background:rgba(255,255,255,.94);box-shadow:0 8px 26px rgba(18,35,46,.25)}
#tm-ui-dock .menu[hidden]{display:none}
#tm-ui-dock .item{display:block;width:100%;text-align:left;border:0;background:none;border-radius:8px;padding:6px 8px;cursor:pointer;font:inherit;color:inherit}
#tm-ui-dock .item:hover{background:rgba(18,35,46,.07)}
#tm-ui-dock .item.on{background:#12232e;color:#fff}
#tm-ui-dock .item small{display:block;opacity:.7;font-size:11px}
#tm-ui-dock .scene-jump{border-bottom:1px solid rgba(18,35,46,.1);margin-bottom:4px;padding-bottom:4px}#tm-ui-dock .scene-jump:empty{display:none}
#tm-ui-dock .foot{margin-top:6px;padding:6px 8px 2px;border-top:1px solid rgba(18,35,46,.1);font-size:11px;opacity:.75}
/* Keep both edit and remote-toggle buttons reachable on touch screens. */
@media (pointer:coarse),(hover:none){
 #tm-ui-dock .menu{position:fixed;right:12px;bottom:52px;max-width:calc(100vw - 40px);box-sizing:border-box}
}
/* capture-clean: dedicated screenshot UI — hide every overlay; world canvas stays */
html.tm-capture-clean ${CAPTURE_HIDE_SELECTORS.join(',html.tm-capture-clean ')}{visibility:hidden!important;opacity:0!important;display:none!important;pointer-events:none!important}
html.tm-capture-clean #tm-ui-dock,html.tm-capture-clean #intro,html.tm-capture-clean #startup-progress,html.tm-capture-clean #load-error{display:none!important}
`;

function mountDock(){
 const wrap=document.createElement('div');wrap.id='tm-ui-dock';
 const button=document.createElement('button');button.type='button';button.title='编辑器 · 监控（F1 / F2）· 发布版不显示';
 const menu=document.createElement('div');menu.className='menu';menu.hidden=true;
 const item=(label,note,fn)=>{const b=document.createElement('button');b.type='button';b.className='item';b.innerHTML=`${label}${note?`<small>${note}</small>`:''}`;b.onclick=()=>{fn();menu.hidden=true;};menu.append(b);return b;};
 const items=new Map();
 const sceneBox=document.createElement('div');sceneBox.className='scene-jump';
 items.set(null,item('关闭编辑器','只显示玩家界面（提示 · 操控）',()=>setGroup(null)));
 // 「构建」下面的场景直达：选项实时读 #morris-town-target 下拉（莫西斯湖 / 十二门徒 / 高山圣城 / 水晶城 / 地图…），
 // 点击 = 打开构建组 + 驱动现有下拉的 change（复用 selectTarget：镜头定位、面板开关、保存语义全走原路径）。
 for(const g of EDIT_GROUPS){if(g.id==='build'&&!authoring)continue;items.set(g.id,item(g.id==='build'?'场景编辑':g.name,g.note,()=>setGroup(g.id)));if(g.id==='build')menu.append(sceneBox);}
 const refreshSceneItems=()=>{
  if(!authoring)return;
  sceneBox.replaceChildren();
  const sel=document.getElementById('morris-town-target');if(!sel)return;
  sel.dispatchEvent(new Event('focus')); // 触发下拉的刷新（focus 不冒泡，不会触发菜单的「点外面关闭」）
  const options=[...sel.options];
  if(q.get('tour')==='paris')options.sort((a,b)=>Number(b.value==='apostles')-Number(a.value==='apostles'));
  for(const o of options){
   const b=item(o.value==='apostles'?'十二门徒 · 巴黎全城':'　· '+o.textContent,o.value===sel.value?'当前':'',()=>{
    setGroup('build');
    const s=document.getElementById('morris-town-target');if(!s)return;
    s.value=o.value;s.dispatchEvent(new Event('change'));
   });
   if(o.value===sel.value)b.classList.add('on');
   sceneBox.append(b);
  }
 };
 const mon=item('监控','帧率 · 探针 · 实时审计（F2）',()=>setMonitor(!state.monitor));
 const foot=document.createElement('div');foot.className='foot';foot.textContent='F1 开 / 关编辑器 · F2 监控 · 编辑与监控只在本地开发显示，发布版自动隐藏';menu.append(foot);
 button.onclick=()=>{menu.hidden=!menu.hidden;if(!menu.hidden)refreshSceneItems();};
 document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))menu.hidden=true;},true);
 wrap.append(menu,button);document.body.append(wrap);
 return{sync(){const g=EDIT_GROUPS.find(x=>x.id===state.group);button.textContent=g?`🛠 ${g.name}`:'🛠 编辑';button.classList.toggle('on',!!g);for(const[id,b]of items)b.classList.toggle('on',id===state.group);mon.classList.toggle('on',state.monitor);}};
}

let lastGroup=state.group||(authoring?'build':'story');
export function setGroup(id){
 if(id==='build'&&!authoring&&!earned)return;
 state.group=id&&EDIT_GROUPS.some(g=>g.id===id)?id:null;if(state.group&&(state.group!=='build'||authoring))lastGroup=state.group;save();apply();}
export function setMonitor(on){state.monitor=!!on;save();apply();}
export function isGroupOpen(id){return (UI_DEV||id==='build')&&state.group===id;}
export function onUiLayersChange(fn){listeners.add(fn);return()=>listeners.delete(fn);}
export function uiLayersState(){return{dev:UI_DEV,captureMode,...state};}

/**
 * Capture-clean mode (preferred CartonBook strategy): hide all HUD / menus / docks
 * before a screenshot, restore after. Also enabled by ?cartonCapture=1.
 * ZERO TOLERANCE for formal CartonBook shots: minimap, quest/letter panels,
 * WASD/hint dock, interact prompts (R/E/F overlays), crosshair, fps probe,
 * touch「遥控」, toast/bubble — all must be gone (see CAPTURE_HIDE_SELECTORS).
 * @param {boolean} on
 * @returns {{ok:true,captureMode:boolean,hiddenSelectors:string[]}}
 */
export function setCaptureMode(on){
 captureMode=!!on;
 const root=document.documentElement;
 if(captureMode){
  if(!capturePrev)capturePrev={group:state.group,monitor:state.monitor};
  state.group=null;state.monitor=false;
  // session overlay only — do not persist editor prefs while capturing
  apply();
  root.classList.add('tm-capture-clean');
 }else{
  root.classList.remove('tm-capture-clean');
  if(capturePrev){state.group=capturePrev.group;state.monitor=capturePrev.monitor;capturePrev=null;}
  apply();
 }
 return {ok:true,captureMode,hiddenSelectors:CAPTURE_HIDE_SELECTORS.slice()};
}
export function isCaptureMode(){return captureMode;}

export function installUiLayers(){
 if(installed)return;installed=true;
 const style=document.createElement('style');style.id='tm-ui-layers-css';style.textContent=CSS;document.head.append(style);
 scan(document.body);new MutationObserver(list=>{for(const m of list)for(const n of m.addedNodes)scan(n);}).observe(document.body,{childList:true,subtree:true});
 if(UI_DEV){dock=mountDock();
  window.addEventListener('keydown',e=>{if(e.repeat||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
   if(e.key==='F1'){e.preventDefault();setGroup(state.group?null:lastGroup);}else if(e.key==='F2'){e.preventDefault();setMonitor(!state.monitor);}},true);}
 apply();
 if(captureMode)setCaptureMode(true);
 globalThis.__tmUiLayers={state:uiLayersState,setGroup,setMonitor,setCaptureMode,isCaptureMode,groups:EDIT_GROUPS.map(g=>g.id),CAPTURE_HIDE_SELECTORS};
}
