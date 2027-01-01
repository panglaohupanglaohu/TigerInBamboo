import { matchAll, describeLightLifeCapabilities } from './lightlife/capabilities.js';
import { matchGscene, describeGsceneCapabilities } from './gscene/capabilities.js';

const shade=['light.voxel-ao','light.bounce'];
const garden=[...shade,'life.plant-atlas','life.wind'];
export const PROFILES={
 'morris-lake':['water.surface','light.time','world.ink','weather.atmosphere','vegetation.layers','animals.birds','effects.fire'],
 bookshop:['scene.town-graph',...shade,'life.wind','life.smoke'],
 apostles:['scene.plateau-diag',...shade,'life.wind'],
 moss:[...garden,'life.animals'],
 citadel:['scene.town-graph','scene.plateau-diag',...shade,'light.megatex'],
 'old-port':['scene.town-graph',...shade,'life.wind','life.smoke'],
 swamp:[...garden,'life.animals'],
 'moon-lake':[...garden,'life.animals'],
 gate:['scene.plateau-diag',...shade,'life.wind'],
 crystal:[...shade,'light.megatex','life.wind']
};
export function matchedSteps(ids, caps, matches){
 const available=new Set(matches.filter(m=>m.count>0&&!m.error).map(m=>m.id));
 const byId=new Map(caps.map(c=>[c.id,c])), chosen=new Set(), visiting=new Set();
 function add(id){
   if(chosen.has(id))return true;
   if(visiting.has(id)||!available.has(id)||!byId.has(id))return false;
   visiting.add(id);
   const ok=(byId.get(id).requires||[]).every(add);
   visiting.delete(id);
   if(ok)chosen.add(id);
   return ok;
 }
 ids.forEach(add);
 return [...chosen];
}
export function layerKey(layer,id){return 'tm.'+layer+'.pipeline.v2.'+id;}
export function readLayer(storage,layer,id){
 const key=layerKey(layer,id);
 const own=storage.getItem(key);
 const raw=JSON.parse(own??storage.getItem('tm.'+layer+'.pipeline.v2')??'null');
 if(!Array.isArray(raw?.nodes)||(!own&&raw.preloaded?.scene&&raw.preloaded.scene!==id))return {goal:'',nodes:[]};
 return raw;
}
export function configureLayer(storage,layer,id,ids){
 const pipe=readLayer(storage,layer,id);
 if(!ids.length||pipe.nodes.length||pipe.preloadDismissed||pipe.goal)return pipe;
 pipe.nodes=ids.map(id=>({id,enabled:true,params:{}}));
 pipe.preloaded={scene:id,ids,at:Date.now()};
 storage.setItem(layerKey(layer,id),JSON.stringify(pipe));
 return pipe;
}
export function mountSceneLoadout({request,recipe,caps,views}){
 const card=document.createElement('section');card.id='scene-loadout';
 card.style.cssText='padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--panel);font-size:13px;line-height:1.65';
 const title=document.createElement('b'),summary=document.createElement('div'),retry=document.createElement('button');
 title.textContent='场景能力';summary.textContent='正在连接游戏…';retry.disabled=true;retry.textContent='重新检查';retry.type='button';retry.className='small';retry.style.float='right';
 card.append(retry,title,summary);document.getElementById('viewer-side').prepend(card);
 let generation=0;
 async function configure(s){
  const seq=++generation,id=s.id;
  const current=()=>seq===generation&&window.__tmCurrentScene===id;
  title.textContent=(s.label||id).split(' · ')[0]+' · 场景能力';
  summary.textContent='正在匹配实景对象…';retry.disabled=true;
  const lines=[];
  const describe=(label,list,meta)=>lines.push(label+' · '+(list.map(k=>meta.find(c=>c.id===k)?.name||k).join('、')||'没有匹配对象'));
  try{
   if(id==='morris-lake'){
    const active=recipe().nodes.filter(n=>n.enabled&&PROFILES[id].includes(n.id)&&caps.some(c=>c.id===n.id&&c.mode==='live'));
    describe('已配置',active.map(n=>n.id),caps);
   }else if(PROFILES[id]){
    for(const layer of ['lightlife','gscene']){
     if(!current())return;
     try{
      const r=await request('scenes.sample',{id,layer});
      if(!current())return;
      if(r.scene!==id)throw Error('采样与当前场景不符');
      const light=layer==='lightlife';
      const meta=light?describeLightLifeCapabilities():describeGsceneCapabilities();
      const matches=light?matchAll(r.site):matchGscene(r.rows);
      const ids=matchedSteps(light?PROFILES[id]:['scene.oklab-palette','scene.oklab-contrast'],meta,matches);
      const pipe=configureLayer(localStorage,layer,id,ids);
      views[layer]?.syncScene?.();
      const active=pipe.nodes.filter(n=>n.enabled&&!n.pending&&matches.some(m=>m.id===n.id&&m.count>0));
      describe(light?'光影与生态':'色彩',active.map(n=>n.id),meta);
     }catch(e){lines.push((layer==='gscene'?'色彩':'光影与生态')+' · '+e.message);}
    }
   }else lines.push('暂无场景配置');
  }finally{
   if(current()){
    summary.replaceChildren(...lines.map(t=>{const p=document.createElement('div');p.textContent=t;return p;}));
    card.dataset.scene=id;retry.disabled=false;retry.onclick=()=>configure(s);
   }
  }
 }
 return configure;
}
