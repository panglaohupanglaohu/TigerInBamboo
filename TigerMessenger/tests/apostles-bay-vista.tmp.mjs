// 湾内选址的实景视觉取证：石柱与亭阁同框、栈桥登陆细节（用存档草稿烤入实景）
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {homedir} from 'node:os';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const evidence='/Users/panglaohu/Downloads/TigerInBamboo/artifacts/apostles-bay-vista-'+new Date().toISOString().replace(/[-:.]/g,'').slice(0,15)+'Z';
console.log(evidence);
try{
 const page=await browser.newPage({viewport:{width:1450,height:890}});
 page.on('pageerror',e=>console.error('PAGEERR',e.message));
 const origin='http://localhost:8931';
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
 await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
 // 预置一份两层亭阁草稿（选址重建后会在湾心锚点烤入）
 await page.evaluate(()=>localStorage.setItem('tm.morris.portico.draft.v3.apostles',JSON.stringify({plots:[[-1,0,1],[0,0,2],[1,0,1]],finish:'auto',upperRed:false,upperGold:false})));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1')!==null,null,{timeout:240000});
 const frame=page.frames().find(f=>f.url().includes('authoringEmbed')||f.url().includes('index.html'));
 // 等烤入副本出现
 await frame.waitForFunction(()=>{
  let root=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
  while(root.parent)root=root.parent;
  const f=root.getObjectByName('apostles-portico-frame');
  return !!f?.getObjectByName('BUILD-04');
 },null,{timeout:120000});
 // 相机摆位：世界坐标系 east/north 偏移
 async function shot(name,camOff,lookOff){
  await frame.evaluate(({camOff,lookOff})=>import('./src/world/morrisViewer.js').then(({morrisViewer:v})=>{
   const T=window.__THREE_NONE; // not needed; use vector math manually through frame data
   let root=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
   while(root.parent)root=root.parent;
   const f=root.getObjectByName('apostles-portico-frame');
   const fp=f.position;
   const len=fp.length();
   const radial=[fp.x/len,fp.y/len,fp.z/len];
   // east = (0,1,0) x radial ; north = radial x east
   let east=[0*radial[2]-0*radial[1]+0, 0,0]; // compute properly below
   const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
   const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
   east=norm(cross([0,1,0],radial));
   const north=norm(cross(radial,east));
   const at=(ea,no,up)=>[fp.x+east[0]*ea+north[0]*no+radial[0]*up,
    fp.y+east[1]*ea+north[1]*no+radial[1]*up,
    fp.z+east[2]*ea+north[2]*no+radial[2]*up];
   const eye=at(...camOff),target=at(...lookOff);
   v.planetCamera=null;
   v.applyTownCamera=()=>{
    v.camera.position.set(...eye);
    v.camera.up.set(...radial);
    v.camera.lookAt(...target);
    v.camera.fov=46;v.camera.near=.1;v.camera.far=Math.max(v.camera.far,2400);
    v.camera.updateProjectionMatrix();v.camera.updateMatrixWorld(true);
   };
  }),{camOff,lookOff});
  await page.waitForTimeout(1100);
  await page.screenshot({path:evidence+'/'+name+'.png'});
  console.log('shot',name);
 }
 await page.addStyleTag({content:`
 #system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
 #system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
 #game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}`});
 // 1. 西南望东北：亭阁前景，bay-1 石柱在后
 await shot('deck-spire-ne',[ -12,-8,5],[4,2,4]);
 // 2. 东北望西南：bay-2 方向
 await shot('deck-spire-sw',[16,6,6],[-4,-6,3]);
 // 3. 高位全景：湾内构图
 await shot('bay-overview',[2,-34,26],[0,0,2]);
 // 4. 低位近景：栈桥与桩基
 await shot('bridge-close',[8,-2,2.5],[0,6,1.5]);
 console.log('VISTA-DONE');
}catch(e){console.error('FATAL',e);process.exitCode=1;}
finally{await browser.close();}
