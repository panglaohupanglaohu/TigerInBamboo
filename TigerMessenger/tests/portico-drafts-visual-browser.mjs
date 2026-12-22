// Visual evidence companion to portico-drafts-browser.mjs: seeds drafts before the
// game boots, then frames the baked copies in the running game itself (no overlay,
// no preview) using the same local-frame camera the shore preview uses.
import {createRequire} from 'node:module';
import {homedir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const evidence='artifacts/portico-drafts-visual-'+new Date().toISOString().replace(/[-:.]/g,'');
console.log(evidence);
const page=await browser.newPage({viewport:{width:1450,height:890}});
const origin='http://localhost:8931';
await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
// Seed drafts BEFORE the game boots so the boot-time bake picks them up.
await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
await page.evaluate(()=>{
 localStorage.setItem('tm.morris.portico.draft.v3.moon-lake',JSON.stringify({plots:[[-1,0,1],[0,0,2],[1,0,1]],finish:'jade',upperRed:false,upperGold:false}));
 localStorage.setItem('tm.morris.portico.draft.v3.moss',JSON.stringify({plots:[[-1,0,1],[0,0,1],[1,0,0]],finish:'ink',upperRed:false,upperGold:false}));
});
await page.reload({waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1')!==null,null,{timeout:240000});
const frame=page.frames().find(f=>f.url().includes('authoringEmbed'));
await frame.waitForFunction(()=>{
 let root=window.__tmSceneTargets?.().find(t=>t.id==='moon-lake')?.root;
 if(!root)return false;
 while(root.parent)root=root.parent;
 let n=0;root.traverse(o=>{if(o.name==='BUILD-04')n++;});
 return n>=2;
},null,{timeout:120000});
// Reproduce the proven shoreView framing exactly: local eye/target through the group matrix.
async function frameBuilding(site,eye=[10,7,-17],target=[0,2.5,0]){
 await frame.evaluate(({site,eye,target})=>{
  let root=window.__tmSceneTargets().find(t=>t.id==='moon-lake').root;
  while(root.parent)root=root.parent;
  const pick={['moon-lake']:'1,0,1',moss:'1,0,0'}[site];
  let g=null;
  root.traverse(o=>{if(!g&&o.name==='BUILD-04'&&o.userData.plots?.some(p=>p.join()===pick))g=o;});
  if(!g)throw Error('no building '+site);
  g.updateWorldMatrix(true,false);
  const e=g.matrixWorld.elements;
  const xform=([x,y,z])=>[e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]];
  // local +Y direction (no translation)
  const up=[e[1],e[5],e[9]].map((v,i)=>v);const ul=Math.hypot(...up);const u=up.map(x=>x/ul);
  window.__tmDraftCam={eye:xform(eye),target:xform(target),up:u};
 },{site,eye,target});
 await frame.evaluate(()=>import('./src/world/morrisViewer.js').then(({morrisViewer:v})=>{
  const {eye,up,target}=window.__tmDraftCam;
  v.planetCamera=null;
  v.applyTownCamera=()=>{
   v.camera.position.set(...eye);v.camera.up.set(...up);v.camera.lookAt(...target);
   v.camera.fov=46;v.camera.near=.01;v.camera.far=Math.max(v.camera.far,2000);
   v.camera.updateProjectionMatrix();v.camera.updateMatrixWorld(true);
  };
 }));
}
await page.addStyleTag({content:`
 #system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
 #system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
 #game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}`});
await frameBuilding('moon-lake');
await page.waitForTimeout(1300);
await page.screenshot({path:evidence+'/moon.png'});
await frameBuilding('moss');
await page.waitForTimeout(1300);
await page.screenshot({path:evidence+'/moss.png'});
// The baked copies must be the only BUILD-04 objects and carry no editing helpers.
const copies=await frame.evaluate(()=>{
 let root=window.__tmSceneTargets().find(t=>t.id==='moon-lake').root;
 while(root.parent)root=root.parent;
 const found=[];
 root.traverse(o=>{if(o.name==='BUILD-04')found.push({helpers:!!o.getObjectByName('deck-extension'),visible:o.visible});});
 return found;
});
if(copies.length!==2||copies.some(c=>c.helpers))throw Error('实景副本数量或编辑标记不对: '+JSON.stringify(copies));
console.log('PASS');
await browser.close();
