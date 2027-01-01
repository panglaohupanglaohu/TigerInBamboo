import {schemes} from '../procgen/landscape/song-plan.js';
import {deckPlots,MAX_FLOORS} from '../procgen/landscape/bays.js';
import {finishes} from '../procgen/landscape/pavilion.js';
import {readPorticoDraft,porticoDraftKey} from './portico-draft.js';
import {methodInputs} from './yingzao-panel.js';

// Keep the existing game iframe mounted. Moving it between DOM parents reloads the game.
export async function openShoreLive(request,opener,start="bank",siteId='morris-lake',initialMethod=null){
 const game=document.getElementById('game');
 if(!game||document.getElementById('shore-live'))return;
 const overlay=document.createElement('div');
 overlay.id='shore-live';
 overlay.style.cssText='position:fixed;inset:0;z-index:2147483646;touch-action:none;cursor:grab;overscroll-behavior:none';
 const bar=document.createElement('div');
 bar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#122d32;color:#fffdf6;padding:12px 16px;cursor:default';
 const garden=siteId!=='morris-lake';
 const mountain=siteId==='apostles-mountain';
 const title={'apostles-mountain':'十二门徒 · 山地营造','moon-lake':'月湖 · 环湖木台',moss:'苔庭 · 临海木台',apostles:'十二门徒 · 海湾木台','morris-lake':'莫西斯湖 · 游戏实景'}[siteId];
 bar.textContent=title+'　左拖旋转 · 右拖或双指平移 · 滚轮缩放';
 const style=document.createElement('style');
 style.textContent=`
 body:has(#shore-live){overflow:hidden!important}
 body:has(#shore-live) #system-workshop,
 body:has(#shore-live) #system-workshop :has(#game){
  display:contents!important;visibility:visible!important;content-visibility:visible!important
 }
 body:has(#shore-live) #system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
 body:has(#shore-live) #game{
  visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;
  height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;
  pointer-events:none!important;border:0!important
 }`;
 const ac=new AbortController();
 const dispatch=payload=>request('shore.view',{...payload,siteId});
 let current=start,reopening;
 async function send(payload){
  try{return await dispatch(payload);}
  catch(e){
   if(e.message!=='SHORE_REOPEN'||closing||!['bays','east','west'].includes(current))throw e;
   reopening??=dispatch({...draft,mode:current}).finally(()=>{reopening=null;});
   await reopening;
   return dispatch(payload);
  }
 }
 let closing=false;
 async function close(){
  if(closing)return;
  closing=true;ac.abort();
  try{await send({mode:'close'});}finally{overlay.remove();opener.focus({preventScroll:true});}
 }
 function button(label,fn){
  const b=document.createElement('button');b.type='button';b.textContent=label;
  b.style.cssText='color:#10272d;background:#fff6e3;border-radius:7px;padding:7px 12px;cursor:pointer';
  b.onclick=fn;bar.append(b);return b;
 }
 const status=document.createElement('span');
 status.style.cssText='color:#ffdfa3;font-size:13px';
 const modes=new Map();
 let detail='orbit';
 const walk=button('人眼过桥 · 12 秒',()=>toggle('walk'));
 const eaves=button('檐下近看',()=>toggle('eaves'));
 function displayDetail(mode){
  detail=mode;
  walk.textContent=mode==='walk'?'返回环视':'人眼过桥 · 12 秒';
  eaves.textContent=mode==='eaves'?'返回环视':'檐下近看';
 }
 async function toggle(mode){
  const next=detail===mode?'orbit':mode;
  try{await send({mode:next});displayDetail(next);}
  catch(e){status.textContent=e.message;}
 }
 walk.hidden=eaves.hidden=true;
 const keyName=porticoDraftKey(siteId);
 let draft={plots:initialMethod?deckPlots(0):[[0,0,0]],layout:{scheme:'grow',seed:3,locks:[]},method:{type:'hall',grade:6},finish:'auto',upperRed:false,upperGold:false},editing=false,busy=false,press=null;
 const undo=[],redo=[];
 try{draft=readPorticoDraft(siteId)??draft;}catch{}
 if(initialMethod)draft.method=initialMethod;
 const tools=document.createElement('div');
 tools.style.cssText='width:100%;padding-top:5px';
 tools.hidden=true;
 const frame=button('俯视扩建',()=>send({mode:'bay.frame'}).catch(e=>status.textContent=e.message));
 const slots=document.createElement('select');
 slots.setAttribute('aria-label','选择开间');
 const plus=button('加层',()=>edit(slots.selectedIndex)),minus=button('撤层 / 拆台',()=>edit(slots.selectedIndex,-1));
 function rule(key,text){
  const label=document.createElement('label'),box=document.createElement('input');
  box.type='checkbox';box.onchange=()=>edit({key,checked:box.checked});
  label.style.cssText='margin:0 6px;color:#fff6e3;white-space:nowrap';
  label.append(box,text);
  return {box,label};
 }
 const red=rule('upperRed','二层起朱红'),gold=rule('upperGold','三层起黄瓦');
 const methodChoice=methodInputs(method=>edit({key:'method',checked:method}),true);
 const palette=document.createElement('select');
 palette.setAttribute('aria-label','亭廊配色');
 palette.style.cssText='background:#fff6e3;color:#10272d;border-radius:7px;padding:7px';
 slots.style.cssText=palette.style.cssText;
 methodChoice.type.style.cssText=methodChoice.grade.style.cssText=palette.style.cssText;
 for(const [value,text] of Object.entries(finishes))palette.add(new Option(text,value));
 palette.onchange=()=>edit(palette.value);
 const prev=button('撤销',()=>edit('undo')),next=button('重做',()=>edit('redo'));
 const save=button('保存草稿',()=>{
  try{localStorage.setItem(keyName,JSON.stringify(draft));status.textContent='草稿已保存到此浏览器 · 再次点按搭建时恢复';}
  catch{status.textContent='浏览器禁止保存，草稿仍在本次预览中';}
 });
 tools.append(frame,slots,plus,minus,methodChoice.type,methodChoice.grade,palette,red.label,gold.label,prev,next,save,'　点 ＋ 铺木台 · 左键加层 · 右键撤层或拆空台');
 const row=document.createElement('div');
 row.style.cssText='display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:7px';
 const scheme=document.createElement('select'),seed=document.createElement('input');
 scheme.setAttribute('aria-label','营造布局');seed.setAttribute('aria-label','布局种子');
 for(const [id,label] of Object.entries(schemes))if(!mountain||id!=='water')scheme.add(new Option(mountain&&id==='town'?'山城街院':label,id));
 scheme.value=schemes[draft.layout?.scheme]?draft.layout.scheme:'court';
 seed.type='number';seed.min=1;seed.max=999999;seed.value=draft.layout?.seed??17;
 seed.style.cssText=scheme.style.cssText=palette.style.cssText;seed.style.width='86px';
 const makePlan=button('生成布局',()=>edit('solve'));
 const vary=button('换一种',()=>{seed.value=Number(seed.value)%999999+1;edit('solve');});
 const lock=button('锁定所选',()=>edit('pin'));
 const fit=button('看全景',()=>send({mode:'bay.fit'}).catch(e=>status.textContent=e.message));
 let marks=true;
 const toggleMarks=button('隐藏标记',async()=>{
  try{
   await send({mode:'bay.helpers',options:{visible:!marks}});
   marks=!marks;toggleMarks.textContent=marks?'隐藏标记':'显示标记';
  }catch(e){status.textContent=e.message;}
 });
 const note=document.createElement('span');note.style.color='#f8deb4';
 row.append('WFC',scheme,'种子',seed,makePlan,vary,lock,fit,toggleMarks,note);const advanced=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent='更多 · 成组布局、材等和配色';summary.style.cssText='cursor:pointer;padding:5px 0';
 advanced.open=!!initialMethod;
 advanced.append(summary,slots,plus,minus,methodChoice.type,methodChoice.grade,palette,red.label,gold.label,row);
 const reroll=button('换个亭式',()=>edit('reroll'));
 const form=document.createElement('span');
 tools.replaceChildren(frame,prev,next,save,fit,toggleMarks,reroll,'　点 ＋ 接建 · 左键加层 · 右键撤层　',form,advanced);
 const pinned=()=>draft.layout?.locks??[];
 const matches=(p,k)=>p[0]+','+p[1]===k;
 const updatePin=()=>{lock.textContent=pinned().some(p=>matches(p,slots.value))?'解锁所选':'锁定所选';};
 slots.onchange=updatePin;
 function redraw(r,selection=slots.value){
  const {plots,finish,upperRed,upperGold,method}=r;
  marks=true;toggleMarks.textContent="隐藏标记";
  draft={anchor:r.anchor,plots,finish,upperRed,upperGold,method,...(r.layout?{layout:r.layout}:{})};
  if(r.layout){
   if(schemes[r.layout.scheme])scheme.value=r.layout.scheme;seed.value=r.layout.seed;
  }
  note.textContent=r.layout?(r.layout.steps?'传播与搜索 '+r.layout.steps+' 步 · ':'手动调整 · ')+'锁定 '+pinned().length+' 格':'替换当前预览，可撤销';

  const shape=r.units?.find(u=>u.x+','+u.z===selection&&u.type!=='frame')?.type;
  form.textContent=({hip4:'四角亭',hip6:'六角亭',hip8:'八角亭',hall:'相邻合廊'})[shape]??'';
  reroll.hidden=!r.units?.some(u=>u.type.startsWith('hip')&&!u.links.some(Boolean));
  methodChoice.set(method);
  palette.value=r.finish;
  red.box.checked=upperRed;gold.box.checked=upperGold;
  slots.replaceChildren(...plots.map(([x,z,h],i)=>{
   const label=!z&&Math.abs(x)<=1?['左间','中间','右间'][x+1]:`第 ${i+1} 格`;
   return new Option(`${label} · ${h?h+' 层':'木台'}`,`${x},${z}`);
  }));
  slots.value=selection;
  if(slots.selectedIndex<0)slots.value='0,0';
  updatePin();
  prev.disabled=!undo.length;next.disabled=!redo.length;
  status.textContent=(mountain?r.road+" · ":"")+`木台 ${plots.length} 格 · 可扩 ${r.extensions.length} 格 · 最高 ${Math.max(...plots.map(p=>p[2]))} 层`;
 }
 let pending=Promise.resolve();
 function edit(action,delta=1){
  if(!editing||closing)return;
  pending=pending.then(()=>applyEdit(action,delta));
 }
 async function applyEdit(action,delta){
  if(!editing||closing)return;
  busy=true;save.disabled=palette.disabled=true;
  try{
   if(typeof action==='object'&&'u' in action){
    action=await send({mode:'bay.pick',...action});
    if(action===-1)return;
   }
   let value,selection=slots.value;
   if(action==='reroll'){
    value={...draft,layout:{scheme:'grow',locks:pinned(),seed:(draft.layout?.seed??3)%3+1}};
   }else if(action==='solve'||action==='pin'){
    if(!seed.checkValidity()||!seed.value)throw Error('请输入 1–999999 的整数种子');
    const options={scheme:scheme.value,seed:Number(seed.value),locks:pinned()};
    if(action==='pin'){
     const locks=pinned().filter(p=>!matches(p,selection));
     if(locks.length===pinned().length)locks.push(draft.plots[slots.selectedIndex]);
     value={...draft,layout:{...(draft.layout??options),locks}};
    }else{
     const solved=await send({mode:'bay.solve',options});
     value={...draft,...solved,method:draft.method??{type:'hall',grade:6}};
    }
   }
   else if(action==='undo')value=undo.at(-1);
   else if(action==='redo')value=redo.at(-1);
   else if(typeof action==='string')value={...draft,finish:action};
   else if(Array.isArray(action)){
    if(delta<0)return;
    selection=action.join(',');
    value={...draft,plots:[...draft.plots,[...action,1]]};
   }
   else if(typeof action==='object')value={...draft,[action.key]:action.checked};
   else{
    const plots=draft.plots.map(p=>[...p]);
    if(!plots[action])return;
    const [x,z,h]=plots[action];
    selection=`${x},${z}`;
    if(pinned().some(p=>matches(p,selection)))throw Error('此格已锁定，先解锁再编辑');
    if(h+delta>MAX_FLOORS){status.textContent='每间最高 '+MAX_FLOORS+' 层';return;}
    if(h+delta<0)plots.splice(action,1);
    else plots[action][2]+=delta;
    value={...draft,plots:deckPlots(plots)};
   }
   if(value===undefined)return;
   if(typeof action==='number'||Array.isArray(action)){
    value.layout={scheme:'grow',seed:draft.layout?.seed??3,locks:pinned()};
    value.method??={type:'hall',grade:6};
   }
   if(closing)return;
   const r=await send({mode:'bays',...value});
   if(action==='undo'){redo.push(draft);undo.pop();}
   else{undo.push(draft);if(action==='redo')redo.pop();else redo.length=0;}
   redraw(r,selection);
   if(action==='solve'||action==='undo'||action==='redo'){
    if(detail!=='orbit'){await send({mode:'orbit'});displayDetail('orbit');}
    await send({mode:'bay.fit'});
   }
  }catch(e){status.textContent=e.message;}
  finally{
   busy=false;save.disabled=palette.disabled=false;palette.value=draft.finish;
   red.box.checked=draft.upperRed;gold.box.checked=draft.upperGold;
   methodChoice.set(draft.method);
  }
 }
 async function view(mode,restore=false){
  if(busy&&!restore)return;
  const r=await send({mode,...draft});
  current=mode;editing=mode==='bays';tools.hidden=!editing;
  if(editing&&detail!=='orbit'){await send({mode:'orbit'});displayDetail('orbit');}
  walk.hidden=eaves.hidden=!r.style;
  if(walk.hidden)displayDetail('orbit');
  for(const [key,b] of modes){
   b.style.background=key===mode?'#ffcf82':'#fff6e3';
   b.setAttribute('aria-pressed',String(key===mode));
  }
  status.textContent=r?.style?'只读构筑 · 环路 '+r.road+' · '+r.parts+' 构件 · 通道采样 '+r.checks+' 点':'';
  if(editing){redraw(r);if(r.layout&&r.plots.some(p=>p[2]))await send({mode:'bay.fit'});}
 }
 for(const [key,label] of [['bays','点按搭建'],['bank','岸边'],['lake','全湖'],['east','中式亭廊'],['west','西式拱廊']]){
  if(garden&&(key==='bank'||key==='lake'))continue;
  modes.set(key,button(label,()=>view(key).catch(e=>status.textContent=e.message)));
 }
 bar.append(eaves,walk,status);
 const back=button('返回学习工坊 · Esc',close);
 bar.append(tools);
 let laying=false,building=false,pendingDraft=false;
 const play=document.createElement('a');
 const discard=mountain&&button('舍弃草稿',()=>{
  if(window.confirm('删除此标签页暂存的栈道和楼层？已保存的路线不受影响。'))trail('discard');
 });
 const recover=mountain&&button('恢复未保存栈道',()=>trail('recover'));
 const buildHere=mountain&&button("栈道上建亭",()=>trail(building?"lay":"build"));
 const paths=document.createElement('div'),info=document.createElement('span');
 paths.style.cssText=bar.style.cssText;paths.style.display='none';info.style.cssText=status.style.cssText;
 info.setAttribute('role','status');
 function showTrail(result){
  pendingDraft=!!result.recoverable;
  play.hidden=result.dirty===true||pendingDraft;
  discard.hidden=recover.hidden=!pendingDraft;
  buildHere.hidden=pendingDraft;
  for(const item of paths.querySelectorAll('[data-trail-edit]')){
   item.hidden=pendingDraft||(building&&item.hasAttribute('data-road-only'));
  }
  info.textContent=pendingDraft?'此标签页有未保存的栈道和楼层。先恢复或舍弃草稿，已保存路线不受影响。':
   (result.dirty?'未保存 · ':'')+(result.message??result);
 }
 async function trail(action,point={}){
  if(busy)return;
  busy=true;
  try{
   if(action==='open'&&detail!=='orbit'){await send({mode:'orbit'});displayDetail('orbit');}
   const result=await send({mode:'trail.'+action,...point});
   if(action==='exit'&&current==='trail')await view('bays',true);
   if(['build','lay','exit','open'].includes(action)){
    building=action==='build';
    buildHere.textContent=building?'继续铺栈道':'栈道上建亭';
    buildHere.setAttribute('aria-pressed',String(building));
   }
   showTrail(result);
   laying=action!=='exit';paths.style.display=laying?'flex':'none';bar.style.display=laying?'none':'flex';
  }catch(e){(laying?info:status).textContent=e.message;}
  finally{busy=false;}
 }
 if(mountain){
  const begin=button('铺山地栈道',()=>trail('open'));
  modes.get('bays').after(begin);
  discard.hidden=recover.hidden=true;
  recover.style.background='#ffcf7f';
  paths.append(buildHere,recover,discard);
  for(const [label,key] of [['重新选点','clear'],['沿原线铺一段','step'],['撤销','back'],['重做','forward'],['恢复松风原线','default'],['俯视选点','top'],['看全景','overview'],['保存栈道','save'],['独立岩台建亭','exit']]){
   const item=button(label,()=>trail(key));
   if(!['top','overview','exit'].includes(key))item.dataset.trailEdit='';
   if(['clear','step','undo','default'].includes(key))item.dataset.roadOnly='';
   paths.append(item);
  }
  play.href='./?tour=mountain-song';play.target='_blank';play.rel='noopener';
  play.style.color='#fff6e3';play.textContent='信使实走已保存路线 ↗';
  paths.append(play,info,button('返回学习工坊 · Esc',close));
 }
 overlay.append(style,bar,paths);
 const touches=new Map();
 let pinch;
 overlay.oncontextmenu=e=>e.preventDefault();
 overlay.onpointerdown=e=>{
  if(e.target!==overlay)return;
  press=(laying||editing&&detail==='orbit')&&!touches.size&&[0,2].includes(e.button)?[e.clientX,e.clientY]:null;
  overlay.setPointerCapture(e.pointerId);
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button});
 };
 overlay.onpointerup=e=>{
  if((laying||marks)&&press&&touches.has(e.pointerId)&&Math.hypot(e.clientX-press[0],e.clientY-press[1])<5){
   const rect=game.getBoundingClientRect();
   const point={u:2*(e.clientX-rect.left)/rect.width-1,v:1-2*(e.clientY-rect.top)/rect.height};
   const undo=touches.get(e.pointerId).button===2;
   if(laying){
    if(!pendingDraft)trail(building?(undo?'lower':'raise'):(undo?'undo':'pick'),point);
   }else edit(point,undo?-1:1);
  }
  press=null;
 };
 overlay.onlostpointercapture=e=>{touches.delete(e.pointerId);press=null;pinch=null;};
 let dx=0,dy=0,zoom=0,pan=false,moveFrame=0;
 function flush(){
  if(detail!=='orbit'){dx=dy=zoom=0;return;}
  if(moveFrame)return;
  moveFrame=requestAnimationFrame(()=>{
   moveFrame=0;
   if(!closing)send({mode:'move',dx,dy,zoom,pan}).catch(close);
   dx=dy=zoom=0;
  });
 }
 overlay.onpointermove=e=>{
  const p=touches.get(e.pointerId);if(!p)return;
  if(press&&Math.hypot(e.clientX-press[0],e.clientY-press[1])<5)return;
  press=null;
  dx+=(e.clientX-p.x)/touches.size;dy+=(e.clientY-p.y)/touches.size;
  p.x=e.clientX;p.y=e.clientY;
  pan=touches.size>1||p.button!==0||e.shiftKey;
  if(touches.size===2){
   const [a,b]=touches.values(),d=Math.hypot(a.x-b.x,a.y-b.y);
   if(pinch&&d)zoom+=Math.log(pinch/d)*1000;
   pinch=d;
  }
  flush();
 };
 overlay.onwheel=e=>{e.preventDefault();zoom+=e.deltaY;flush();};
 window.addEventListener('keydown',e=>{if(e.key==='Escape')close();},{signal:ac.signal});
 window.addEventListener('hashchange',close,{signal:ac.signal});
 document.body.append(overlay);back.focus({preventScroll:true});
 try{
  if(start==='trail'){
   const opened=await send({mode:'trail.open'});
   showTrail(opened);
   laying=true;paths.style.display='flex';bar.style.display='none';
  }else await view(start);
 }catch(e){ac.abort();overlay.remove();await dispatch({mode:'close'}).catch(()=>{});throw e;}
}
