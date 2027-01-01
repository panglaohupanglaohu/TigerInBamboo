import {landscapes} from '../terrain/WFCLandBuilder.js';
// IDs match main.__tmSceneTargets plus the lake workbench.
export const scenes=[
 ['apostles','十二门徒 · 巴黎城区','paris'],
 ['morris-lake','莫西斯湖 · 湖上建筑群','lagoon'],
 ['citadel','高山圣城','citadel'],
 ['bookshop','书店镇','bookshop'],
 ['moss','苔庭 · 西芳寺','moss'],
 ['old-port','旧港湾','port'],
 ['swamp','湖沼','swamp'],
 ['moon-lake','月湖','moon'],
 ['gate','叹息之门','gate'],
 ['crystal','水晶城','crystal']
];
const params=new URLSearchParams(location.search);
export const current=scenes.find(s=>s[0]===params.get('gameScene'))??scenes[0];
export const [sceneId,sceneLabel,plan]=current;
export const [,height,rivers,beach,passes]=landscapes[plan];
export const defaults={plan,height,rivers,beach,passes};
const key=id=>'wfc-workshop-scene-v1'+(id==='apostles'?'':':'+id);
export const draftKey=key(sceneId);
export function mountScenePicker(snapshot){
 const picker=document.querySelector('#game-scene');
 for(const [id,name] of scenes)picker.add(new Option(name,id));
 picker.value=sceneId;
 if(sceneId!=='apostles')document.querySelector('#wfc-home a[href*="tour=paris"]')?.remove();
 const tour=sceneId==='apostles'?'tour=paris':sceneId==='morris-lake'?'tour=morris':'workshopView='+sceneId;
 document.querySelector('#game-view').href='http://'+location.hostname+':8931/TigerMessenger/?autostart=1&originalScene=1&'+tour;
 picker.onchange=()=>{
   const id=picker.value;
   try{
     const url=new URL(location.href);
     const saved=sessionStorage.getItem('working:'+id)||localStorage.getItem(key(id));
     if(saved){
       const prior=new URL(location.pathname+saved,location.origin);
       url.search=prior.search;url.hash=prior.hash;
     }else{url.search='';url.hash='';}
     url.searchParams.set('gameScene',id);
     sessionStorage.setItem('working:'+sceneId,snapshot());
     location.assign(url);
   }catch(e){picker.value=sceneId;alert('切换失败，当前画面已保留。'+e.message);}
 };
}
