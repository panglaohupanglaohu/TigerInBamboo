const $=id=>document.getElementById(id);
const viewer=document.querySelector('.viewer-main'),full=$('live-full'),toggle=$('build-panel');
const message=text=>$('build-feedback').textContent=text;
const game=()=>$('game').contentWindow;
const control=id=>$(id)||game().document.getElementById(id);
const current=()=>window.__tmCurrentScene||$('scene')?.value||'morris-lake';
let frame,timer,live=false;
const dock=$('editor-dock'),home=document.createComment('编辑菜单原位');
dock.before(home);
let dockOpen;
$('scene').addEventListener('change',()=>{if(live)closeBuilder();});
function closeBuilder(){
 if(frame?.contentWindow.hasUnsavedCity?.()&&!confirm('建筑还没保存，放弃修改并返回实景？'))return false;
 if(live){
   home.after(dock);dock.open=dockOpen.open;dock.hidden=dockOpen.hidden;
   game().__tmUiLayers?.setGroup(null);live=false;
 }
 clearInterval(timer);timer=null;
 frame?.remove();frame=null;
 viewer.classList.remove('building');toggle.textContent='建筑编辑';message('');
 return true;
}
function openBuilder(){
 if(live||frame||timer)return;
 const scene=current();
 if(!['apostles','morris-lake'].includes(scene)){message('请先选择莫西斯湖或十二门徒');return;}
 toggle.textContent='返回实景';
 message('等待游戏载入建筑…');
 function mount(){
  if(current()!==scene)return closeBuilder();
  if(scene==='apostles'){
   if(!game().__tmEditApostles?.())return;
   clearInterval(timer);timer=null;live=true;
   dockOpen={hidden:dock.hidden,open:dock.open};
   viewer.querySelector('.viewport').append(dock);
   dock.hidden=false;dock.open=true;
   message('六城联编 · 可跨区操作，保存到游戏会保存所有改动');return;
  }
  if(!game().__tmLakeBuilder)return;
  clearInterval(timer);timer=null;
  const city=scene;
  const url=new URL('../townscaper-web/REACodeRefactoring/WFCBuildingBuilder.html',location.href);
  url.searchParams.set('city',city);url.searchParams.set('embedded','1');
  frame=document.createElement('iframe');frame.id='building-frame';frame.title='建筑编辑';
  frame.src=url;viewer.classList.add('building');
  viewer.querySelector('.viewport').append(frame);message('');
 }
 timer=setInterval(mount,500);mount();
}
toggle.onclick=()=>live||frame||timer?closeBuilder():openBuilder();
$('live-save').onclick=()=>{
 const save=control('build-save-scene');
 if(!save)return message('游戏尚未加载完成');
 save.click();message(control('build-scene-status').textContent);
};
full.onclick=async()=>{
 try{
  if(document.fullscreenElement)return await document.exitFullscreen();
  await viewer.requestFullscreen();
  if(['apostles','morris-lake'].includes(current()))openBuilder();
 }catch{message('浏览器未允许全屏');}
};
document.addEventListener('fullscreenchange',()=>full.textContent=document.fullscreenElement?'退出全屏':'全屏');
