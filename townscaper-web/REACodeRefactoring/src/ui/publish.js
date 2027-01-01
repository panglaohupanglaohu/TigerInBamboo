import {sceneId,sceneLabel} from './gameScenes.js';
export function mountPublish(bar,snapshot){
 const game='http://'+location.hostname+':8931';
 const direct=bar.id==='publish-scene';
 if(direct)bar.insertAdjacentHTML('beforeend',`
   <strong>${sceneLabel}</strong>
   <button id="publish-plan">保存到游戏场景</button><a id="visit-game" target="_blank" rel="noopener">进入游戏查看 ↗</a>
   <span role="status"></span>
   <small>整景保存原网格、植被与建筑。已打开的游戏需刷新。</small>`);
 if(direct&&sceneId==='apostles')bar.insertAdjacentHTML('beforeend',`
   <details><summary>旧版 · 仅合并巴黎空地（不保留整景布局）</summary><label>十二门徒 · <select id="game-district">
   <option value="paris-quays">塞纳河岸</option><option value="paris-star">星形广场</option><option value="paris-louvre">卢浮宫</option>
   <option value="bay-1">唐人街</option><option value="bay-2">北部砖港</option>
   <option value="front-left">波西米亚</option><option value="front-right">爱丁堡</option>
   <option value="back-left">卡尔卡松</option><option value="back-right">卡尔斯鲁厄</option></select></label>
   <button id="stage-plan">发送到游戏预览</button><a id="preview-game" target="_blank" rel="noopener">进入游戏放置 ↗</a>
   <button id="merge-city">合并选区</button></details>`);
 const district=bar.querySelector('#game-district');
 if(direct){
   bar.querySelector('#visit-game').href=game+'/TigerMessenger/?autostart=1&timeOfDay=0.5&workshopView='+sceneId;
   if(district){
     district.onchange=()=>bar.querySelector('#preview-game').href=game+'/TigerMessenger/?autostart=1&tour=paris&edit=apostles&originalScene=1&district='+district.value;
     district.onchange();
   }
 }
 else bar.insertAdjacentHTML('beforeend','<button id="publish-plan">保存待放置方案</button><button id="remove-plan">移除方案</button><a target="_blank" rel="noopener" href="'+game+'/TigerMessenger/?autostart=1&tour=paris&edit=apostles&timeOfDay=0.5">巴黎选区放置 ↗</a><span role="status"></span>');
 const send=bar.querySelector('#publish-plan'),remove=district??bar.querySelector('#remove-plan'),status=bar.querySelector('[role=status]');
 const stage=bar.querySelector('#stage-plan'),merge=bar.querySelector('#merge-city');
 if(merge)merge.onclick=()=>{try{publish(snapshot(),false,true);}catch(e){status.textContent=e.message;}};
 if(stage)stage.onclick=()=>{try{publish({...snapshot(),district:district.value},true);}catch(e){status.textContent=e.message;}};
 function publish(plan,preview=false,legacy=false){
   if(send.disabled)return;
   if(stage)stage.disabled=true;
   send.disabled=true;if(remove)remove.disabled=true;status.textContent='正在连接游戏…';
   const frame=document.createElement('iframe');
   frame.hidden=true;frame.src=game+'/TigerMessenger/builder-bridge.html';
   function finish(msg){
     clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();
     if(stage)stage.disabled=false;
     send.disabled=false;if(remove)remove.disabled=false;status.textContent=msg;
   }
   function receive(e){
     if(e.origin===game&&e.source===frame.contentWindow&&e.data?.type==='builder-result')
       finish(e.data.error||e.data.message||(plan?'已暂存 · 打开巴黎，选择城区后预览放置':'已移除待放置方案'));
   }
   const timer=setTimeout(()=>finish('未收到保存确认，请检查 8931 游戏服务'),10000);
   window.addEventListener('message',receive);
   frame.onload=()=>frame.contentWindow.postMessage({type:direct&&!preview?(legacy?'builder-save-city':'builder-save-scene'):'builder-plan',plan,id:legacy||preview?district?.value:sceneId},game);
   document.body.append(frame);
 }
 send.onclick=()=>{try{publish(snapshot());}catch(e){status.textContent=e.message;}};
 if(!direct)remove.onclick=()=>{if(confirm('移除待放置的方案？原巴黎城区和编辑页不受影响。'))publish(null);};
}
