// Twelve Apostles wooden-deck construction: opens the capability-planning overlay on
// the real game, builds on the scanned bay anchorage, saves a draft and verifies the
// baked copy stands in the running game scene. Evidence screenshots are taken in the
// game itself with the proven local-frame camera.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const evidence='artifacts/apostles-portico-'+new Date().toISOString().replace(/[-:.]/g,'');
console.log(evidence);
try {
  const page=await browser.newPage({viewport:{width:1450,height:890}});
  const origin='http://localhost:8931';
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1')!==null,null,{timeout:240000});
  const frame=page.frames().find(f=>f.url().includes('authoringEmbed'));
  const plan=page.locator('[data-growth-resources]').first();
  const location=plan.getByLabel('中式木台选址');
  await location.selectOption({label:'十二门徒'});
  assert.equal(await location.inputValue(),'apostles');
  const shore=page.locator('[data-shore-check]').first();
  assert.equal(await shore.locator('h3').innerText(),'水文与海岸 · 十二门徒');
  // Water-level controls are morris-only and must stay hidden for the apostles.
  assert.equal(await shore.getByLabel('岸景水位').isVisible(),false);

  const build=plan.getByRole('button',{name:'点按搭建中式亭廊'});
  await build.click();
  const live=page.locator('#shore-live');
  await live.waitFor();
  await page.waitForTimeout(1500);
  assert.match(await live.innerText(),/十二门徒/);

  const sample=(col=0,row=0)=>frame.evaluate(async([col,row])=>{
   const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
   let root=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
   while(root.parent)root=root.parent;
   const f=root.getObjectByName('apostles-portico-frame');
   const g=f?.getObjectByName('BUILD-04');
   if(!g)return null;
   const y=g.userData.plots.find(([x,z])=>x===col&&z===row)?.[2];
   const uv=g.localToWorld(v.camera.position.clone().set(col*3,y?5.9+4.05*(y-1):.025,row*6)).project(v.camera);
   return {level:y,plots:g.userData.plots,extensions:g.userData.extensions,x:725*(1+uv.x),y:445*(1-uv.y),
    piles:g.getObjectByName('bearing-piles')?.count,checks:g.userData.checks,length:g.userData,
    framePos:f.position.toArray().map(n=>+n.toFixed(1))};
  },[col,row]);

  const first=await sample();
  console.log('apostles first',JSON.stringify(first));
  assert.ok(first,'预览木台未生成');
  assert.equal(first.piles,8);
  assert.ok(first.checks>50,'过桥净空采样');

  // Build up the middle bay by real clicks; neighbouring plots are covered through
  // the extension flow below (a low deck click next to a tall building is occluded
  // by that building's eaves — the same constraint the moon-lake test observes).
  for(const [col,level] of [[0,1],[0,2]]){
   const p=await sample(col,0);
   assert.ok(p.level===undefined||p.level<level,`开间 ${col} 层高`);
   await page.mouse.click(p.x,p.y,{button:'left'});
   await page.waitForTimeout(700);
   const changed=await sample(col,0);
   assert.equal(changed.level,level,`开间 ${col} 加到 ${level} 层`);
  }
  await page.screenshot({path:`${evidence}/overlay-built.png`});

  // Extension pads: the bay coast allows sideways growth at least on one side.
  await live.getByText('俯视扩建').click();
  await page.waitForTimeout(500);
  const after=await sample();
  const side=after.extensions.find(([x,z])=>z===0&&Math.abs(x)===1);
  assert.ok(side,'沿岸横向扩建位');
  const p2=await sample(...side);
  await page.mouse.click(p2.x,p2.y,{button:'left'});
  await page.waitForTimeout(600);
  assert.equal((await sample(...side)).level,1,'扩建自动接廊');
  const p3=await sample(...side);
  await page.mouse.click(p3.x,p3.y,{button:'left'});
  await page.waitForTimeout(600);
  assert.equal((await sample(...side)).level,2,'扩建地块加盖一层');
  await page.screenshot({path:`${evidence}/overlay-expanded.png`});

  await live.getByText('保存草稿').click();
  await page.waitForTimeout(300);
  const saved=await page.evaluate(()=>localStorage.getItem('tm.morris.portico.draft.v3.apostles'));
  assert.ok(saved,'草稿已写入');
  console.log('draft',saved);
  await page.keyboard.press('Escape');
  await live.waitFor({state:'detached'});
  await page.waitForTimeout(2500);

  // The baked copy must stand in the running game, without editing helpers.
  const baked=await frame.evaluate(()=>{
   let root=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
   while(root.parent)root=root.parent;
   const f=root.getObjectByName('apostles-portico-frame');
   const g=f?.getObjectByName('BUILD-04');
   if(!g)return null;
   return {plots:g.userData.plots,helpers:!!g.getObjectByName('deck-extension'),visible:g.visible};
  });
  console.log('baked',JSON.stringify(baked));
  assert.ok(baked&&baked.visible,'游戏实景中的烤入副本');
  assert.equal(baked.helpers,false,'烤入副本不带编辑标记');
  assert.deepEqual(baked.plots,JSON.parse(saved).plots,'烤入副本包含扩建开间');

  // In-game visual evidence: frame the baked copy through its own local transform.
  await page.addStyleTag({content:`
   #system-workshop,#system-workshop :has(#game){display:contents!important;visibility:visible!important;content-visibility:visible!important}
   #system-workshop :not(:has(#game)):not(#game){visibility:hidden!important}
   #game{visibility:visible!important;position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;width:100vw!important;z-index:2147483645!important;opacity:1!important;border:0!important}`});
  await frame.evaluate(()=>import('./src/world/morrisViewer.js').then(({morrisViewer:v})=>{
   let root=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
   while(root.parent)root=root.parent;
   const g=root.getObjectByName('apostles-portico-frame').getObjectByName('BUILD-04');
   g.updateWorldMatrix(true,false);
   const e=g.matrixWorld.elements;
   const xform=([x,y,z])=>[e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]];
   const eye=xform([14,9,-24]),target=xform([0,2.5,4]);
   const up=[e[1],e[5],e[9]],ul=Math.hypot(...up);
   v.planetCamera=null;
   v.applyTownCamera=()=>{
    v.camera.position.set(...eye);v.camera.up.set(up[0]/ul,up[1]/ul,up[2]/ul);v.camera.lookAt(...target);
    v.camera.fov=46;v.camera.near=.05;v.camera.far=Math.max(v.camera.far,2000);
    v.camera.updateProjectionMatrix();v.camera.updateMatrixWorld(true);
   };
  }));
  await page.waitForTimeout(1400);
  await page.screenshot({path:`${evidence}/game-apostles.png`});
  // Reverse angle: from the shore looking out at the deck with the sea stacks behind.
  await frame.evaluate(()=>import('./src/world/morrisViewer.js').then(({morrisViewer:v})=>{
   let root=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
   while(root.parent)root=root.parent;
   const g=root.getObjectByName('apostles-portico-frame').getObjectByName('BUILD-04');
   const e=g.matrixWorld.elements;
   const xform=([x,y,z])=>[e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]];
   const eye=xform([-4,3.4,16]),target=xform([0,2.2,-8]);
   const up=[e[1],e[5],e[9]],ul=Math.hypot(...up);
   v.applyTownCamera=()=>{
    v.camera.position.set(...eye);v.camera.up.set(up[0]/ul,up[1]/ul,up[2]/ul);v.camera.lookAt(...target);
    v.camera.updateProjectionMatrix();v.camera.updateMatrixWorld(true);
   };
  }));
  await page.waitForTimeout(1200);
  await page.screenshot({path:`${evidence}/game-apostles-reverse.png`});

  await page.evaluate(()=>localStorage.removeItem('tm.morris.portico.draft.v3.apostles'));
  assert.deepEqual(errors,[],'页面无异常');
  console.log('PASS');
}finally{await browser.close();}
