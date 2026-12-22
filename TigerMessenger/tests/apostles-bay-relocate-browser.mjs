// 验证：十二门徒中式木台选址锚定在湾心石柱群附近，而不是百米外的北岸
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {homedir} from 'node:os';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const evidence='/Users/panglaohu/Downloads/TigerInBamboo/artifacts/apostles-bay-'+new Date().toISOString().replace(/[-:.]/g,'').slice(0,15)+'Z';
console.log(evidence);
try{
 const page=await browser.newPage({viewport:{width:1450,height:890}});
 page.on('pageerror',e=>console.error('PAGEERR',e.message));
 const origin='http://localhost:8931';
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
 await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1')!==null,null,{timeout:240000});
 const frame=page.frames().find(f=>f.url().includes('authoringEmbed')||f.url().includes('index.html'));
 const plan=page.locator('[data-growth-resources]').first();
 await plan.getByLabel('中式木台选址').selectOption({label:'十二门徒'});
 const t0=Date.now();
 await plan.getByRole('button',{name:'点按搭建中式亭廊'}).click();
 await page.locator('#shore-live').waitFor();
 await page.waitForTimeout(2000);
 console.log('overlay open after ms:',Date.now()-t0);
 // 锚点位置 vs 湾心石柱
 const geo=await frame.evaluate(async()=>{
  const T=await import('three');
  const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
  const t=window.__tmSceneTargets().find(x=>x.id==='apostles');
  let root=t.root;while(root.parent)root=root.parent;
  const f=root.getObjectByName('apostles-portico-frame');
  if(!f)return null;
  const rp=t.root.getWorldPosition(new T.Vector3());
  const radial=rp.clone().normalize();
  const east=new T.Vector3(0,1,0).cross(radial).normalize();
  const north=radial.clone().cross(east).normalize();
  const local=p=>{const q=p.clone().sub(rp);return{a:+q.dot(east).toFixed(1),b:+q.dot(north).toFixed(1)};};
  const masses=(v.apostles?.states||[]).map(st=>({id:st.id,...local(st.center)}));
  const g=f.getObjectByName('BUILD-04');
  return {frame:local(f.position),masses,
   piles:g?.getObjectByName('bearing-piles')?.count,plots:g?.userData.plots,
   length:f.userData.landing?.length,drop:f.userData.landing?.drop,checks:g?.userData.checks,
   frameWorld:f.position.toArray().map(n=>+n.toFixed(1))};
 });
 console.log('frame at tangent offset',JSON.stringify(geo?.frame),'masses',JSON.stringify(geo?.masses));
 console.log('piles',geo?.piles,'length',geo?.length,'checks',geo?.checks);
 assert.ok(geo,'选址框架未生成');
 // 湾心双柱的中点
 const bays=geo.masses.filter(m=>/^bay/.test(m.id));
 assert.ok(bays.length>=2,'应有湾心石柱');
 const cc={a:(bays[0].a+bays[1].a)/2,b:(bays[0].b+bays[1].b)/2};
 const distToCluster=Math.hypot(geo.frame.a-cc.a,geo.frame.b-cc.b);
 console.log('distance from frame to spire cluster centre:',distToCluster.toFixed(1));
 assert.ok(distToCluster<45,'锚点应在湾心石柱群 45 米内，实际 '+distToCluster.toFixed(1));
 assert.equal(geo.piles,12);
 assert.ok(geo.length>=4,'栈桥长度');
 assert.ok(geo.checks>50,'过桥净空采样');
 // 建一层亭阁再拍同框照：点中间开间两次
 const sample=(col=0,row=0)=>frame.evaluate(async([col,row])=>{
  const T=await import('three');
  const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
  let root=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
  while(root.parent)root=root.parent;
  const g=root.getObjectByName('apostles-portico-frame').getObjectByName('BUILD-04');
  const y=g.userData.plots.find(([x,z])=>x===col&&z===row)?.[2];
  const uv=g.localToWorld(v.camera.position.clone().set(col*3,y?5.9+4.05*(y-1):.025,row*6)).project(v.camera);
  return {level:y,x:725*(1+uv.x),y:445*(1-uv.y)};
 },[col,row]);
 for(let i=0;i<2;i++){
  const p=await sample(0,0);
  await page.mouse.click(p.x,p.y);
  await page.waitForTimeout(700);
 }
 const after=await sample(0,0);
 console.log('middle bay level after clicks:',after.level);
 assert.equal(after.level,2,'点击加盖到两层');
 await page.screenshot({path:evidence+'/overlay-built.png'});
 // 退出叠加层，在游戏实景里用相机对准木台与石柱同框
 await page.keyboard.press('Escape');
 await page.waitForTimeout(2500);
 await frame.evaluate(async()=>{
  const T=await import('three');
  const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
  let root=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
  while(root.parent)root=root.parent;
  const f=root.getObjectByName('apostles-portico-frame');
  const fp=f.position.clone();
  const radial=fp.clone().normalize();
  const east=new T.Vector3(0,1,0).cross(radial).normalize();
  const north=radial.clone().cross(east).normalize();
  // 相机在木台东南方向 35 米、高 12 米，回望木台与石柱群
  const eye=fp.clone().addScaledVector(east,28).addScaledVector(north,-20).addScaledVector(radial,13);
  v.camera.position.copy(eye);
  v.camera.up.copy(radial);
  v.camera.lookAt(fp.clone().addScaledVector(north,-8).addScaledVector(radial,6));
  v.camera.far=2000;v.camera.updateProjectionMatrix();
  v.applyTownCamera=()=>{};
 });
 await page.waitForTimeout(800);
 await page.screenshot({path:evidence+'/game-deck-with-spires.png'});
 // 反方向：从石柱群方向回望木台
 await frame.evaluate(async()=>{
  const T=await import('three');
  const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
  let root=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
  while(root.parent)root=root.parent;
  const f=root.getObjectByName('apostles-portico-frame');
  const fp=f.position.clone();
  const radial=fp.clone().normalize();
  const east=new T.Vector3(0,1,0).cross(radial).normalize();
  const north=radial.clone().cross(east).normalize();
  const eye=fp.clone().addScaledVector(east,-26).addScaledVector(north,18).addScaledVector(radial,10);
  v.camera.position.copy(eye);
  v.camera.up.copy(radial);
  v.camera.lookAt(fp.clone().addScaledVector(radial,3));
  v.camera.far=2000;v.camera.updateProjectionMatrix();
 });
 await page.waitForTimeout(800);
 await page.screenshot({path:evidence+'/game-reverse-angle.png'});
 console.log('PASS apostles bay relocation verified');
}catch(e){console.error('FAIL',e);process.exitCode=1;}
finally{await browser.close();}
