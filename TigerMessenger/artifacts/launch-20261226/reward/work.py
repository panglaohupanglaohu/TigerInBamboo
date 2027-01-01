from pathlib import Path
p=Path('src/system-workshop/tier-workshop.js');s=p.read_text()
s="import {layerKey,readLayer} from './scene-loadout.js';\n"+s
s=s.replace('  const KEY =',"""  const scoped = storageKey==='gscene'||storageKey==='lightlife';
  let scopeId=globalThis.__tmCurrentScene;
  const KEY =""").replace("pipe = JSON.parse(localStorage.getItem(KEY)","pipe = scoped ? readLayer(localStorage,storageKey,scopeId) : JSON.parse(localStorage.getItem(KEY)").replace('localStorage.setItem(KEY, JSON.stringify(pipe))','localStorage.setItem(scoped ? layerKey(storageKey,scopeId) : KEY, JSON.stringify(pipe))')
s=s.replace('  function preloadFromScan(opt = {}) {','''  function syncScene(){
    if(!scoped)return;
    scopeId=globalThis.__tmCurrentScene;
    let next;
    try{next=readLayer(localStorage,storageKey,scopeId);}catch{return;}
    for(const key of Object.keys(pipe))delete pipe[key];
    Object.assign(pipe,next);
    goal.value=pipe.goal||'';
    renderScope();renderPipeline();routeBox.replaceChildren();
  }
  function preloadFromScan(opt = {}) {
    if(scoped&&!opt.force)return 0;''').replace('return { agent, isBusy:', 'return { agent, syncScene, isBusy:')
p.write_text(s)
p=Path('src/scene-authoring/studio.js');s=p.read_text()
s="import {mountSceneLoadout} from '../system-workshop/scene-loadout.js';\n"+s
s=s.replace('const scenePicker=mountScenePicker','''const configureScene=mountSceneLoadout({request,recipe:()=>recipe,caps:CAPABILITIES,views});
let sceneTimer;
const scenePicker=mountScenePicker''').replace('onList:rows=>{learning.setScenes(rows);quarters.ready(rows);}',"""onList:rows=>{learning.setScenes(rows);quarters.ready(rows);
 const active=rows.find(r=>r.id===window.__tmCurrentScene);
 if(active&&!document.getElementById('scene-loadout').dataset.scene)configureScene(active);
}""").replace('setTimeout(()=>{objectBrowser.load();views.object?.scan();','''clearTimeout(sceneTimer);
views.lightlife?.syncScene();views.gscene?.syncScene();
sceneTimer=setTimeout(()=>{if(s.id!==window.__tmCurrentScene)return;configureScene(s);objectBrowser.load();views.object?.scan();''').replace("sceneLabel:()=>s.label});}).catch(e=>console.warn('光影", "sceneLabel:()=>window.__tmCurrentSceneLabel});}).catch(e=>console.warn('光影")
p.write_text(s)
