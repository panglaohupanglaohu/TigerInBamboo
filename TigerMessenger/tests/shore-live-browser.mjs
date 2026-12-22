import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const evidence='artifacts/bays-'+new Date().toISOString().replace(/[-:.]/g,'');
console.log(evidence);
try {
  const page=await browser.newPage({viewport:{width:1450,height:890}});
  const origin='http://localhost:8931';
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelectorAll('#scene option').length>=10,null,{timeout:240000});
  const btn=page.getByRole('button',{name:'核验莫西斯湖实景岸线'});
  const out=btn.locator('..').locator(':scope > output');
  const state=()=>page.evaluate(()=>[document.querySelector('#scene').value,Object.fromEntries(Object.entries(localStorage))]);
  // The game writes its startup profile after scene registration.
  // Take the full storage baseline after that independent write, without exclusions.
  await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1')!==null,null,{timeout:240000});
  const before=await state();
  const frame=page.frames().find(f=>f.url().includes('authoringEmbed'));
  const encoded=()=>frame.evaluate(async()=> (await import('./src/world/morrisViewer.js')).morrisViewer.sceneVersion().data);
  const baseline=await encoded();
  const plan=page.locator('[data-growth-resources]').first();
  await plan.getByLabel('变更资源').selectOption('建筑风格');
  await plan.getByRole('button',{name:'水文系统'}).click();
  assert.match(await plan.innerText(),/水文系统 · 可以保留/);
  await plan.getByLabel('变更资源').selectOption('水位');
  assert.match(await plan.innerText(),/水文系统 · 需要重算/);

  const sel=plan.getByLabel('变更资源');
  const colors=await sel.evaluate(s=>[s,s.options[0]].map(e=>[getComputedStyle(e).color,getComputedStyle(e).backgroundColor]));
  console.log(colors);
  assert.equal(colors[0][0],'rgb(19, 46, 51)');
  const cam=()=>frame.evaluate(async()=>{
   const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
   return [v.camera.position.toArray(),v.orbitInput?.target?.toArray(),v.orbitInput?.state.distance];
  });
  const old=await cam();
  const build=plan.getByRole('button',{name:'点按搭建中式亭廊'});
  const location=plan.getByLabel('中式木台选址');
  assert.equal(await location.inputValue(),'moon-lake');
  const shore=page.locator('[data-shore-check]').first();
  const liveButton=shore.getByRole('button',{name:'查看游戏 3D 实景'});
  for(const [id,label] of [['moon-lake','月湖'],['moss','苔庭']]){
   await location.selectOption({label});
   assert.equal(await shore.locator('h3').innerText(),'水文与海岸 · '+label);
   assert.equal(await shore.getByLabel('岸景水位').isVisible(),false);
   await liveButton.scrollIntoViewIfNeeded();
   await page.screenshot({path:`${evidence}/${id}-plan.png`});
   await liveButton.click();
   const live=page.locator('#shore-live');
   await page.waitForTimeout(1000);
   if(!await live.count()){console.error(await plan.innerText());throw Error(label+' preview failed');}
   const sample=(col=0,row=0)=>frame.evaluate(async ([id,col,row])=>{
    const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
    let root=window.__tmSceneTargets().find(t=>t.id===id).root;
    if(id==='moss'){
     while(root.parent)root=root.parent;
     root=root.getObjectByName('saihoji-shore-stones').parent;
    }
    const g=root.getObjectByName('BUILD-04');
    if(!g)return null;
    const y=g.userData.plots.find(([x,z])=>x===col&&z===row)?.[2];
    const uv=g.localToWorld(v.camera.position.clone().set(col*3,y?5.9+4.05*(y-1):.025,row*6)).project(v.camera);
    return {level:y,plots:g.userData.plots,extensions:g.userData.extensions,x:725*(1+uv.x),y:445*(1-uv.y),piles:g.getObjectByName('bearing-piles')?.count,
     deck:g.children[0].uuid,site:g.userData.road,checks:g.userData.checks};
   },[id,col,row]);
   assert.equal(await frame.evaluate(async()=>(await import('./src/world/morrisViewer.js')).morrisViewer.planetCamera.scene),id);
   const first=await sample();console.log(label,first);
   assert.equal(first.piles,8);assert.ok(first.checks>50);
   for(const level of [1,2,1,0]){
    const p=await sample();
    await page.mouse.click(p.x,p.y,{button:level>p.level?'left':'right'});
    await page.waitForTimeout(600);
    const changed=await sample();
    assert.equal(changed.level,level);
    assert.equal(changed.deck,first.deck);
    if(level===2||level===0)await page.screenshot({path:`${evidence}/${id}-${level}.png`});
   }
   await live.getByText('俯视扩建').click();
   await page.waitForTimeout(500);
   const side=first.extensions.find(([x,z])=>Math.abs(x)===1&&z===0);
   const front=first.extensions.find(([,z])=>z===-1);
   assert.ok(side&&front);
   for(const [at,button,level] of [[side,'left',1],[front,'left',1],[side,'left',2],
      [side,'right',1],[side,'right',0],[side,'right',undefined]]){
    const p=await sample(...at);
    await page.mouse.click(p.x,p.y,{button});
    await page.waitForTimeout(500);
    const changed=await sample(...at);
    assert.equal(changed.level,level,JSON.stringify(changed));
    if(level===2)await page.screenshot({path:`${evidence}/${id}-expanded.png`});
   }
   await live.getByText('撤销',{exact:true}).click();
   await page.waitForTimeout(500);
   assert.equal((await sample()).plots.length,3);
   await live.getByText('保存草稿').click();
   await page.keyboard.press('Escape');await live.waitFor({state:'detached'});
   await build.click();await live.waitFor();await page.waitForTimeout(800);
   assert.equal((await sample()).plots.length,3);
   await page.evaluate(id=>localStorage.removeItem('tm.morris.portico.draft.v3.'+id),id);
   await page.keyboard.press('Escape');await live.waitFor({state:'detached'});
   assert.equal((await sample()).plots.length,3,'保存的实景副本仍在');
   assert.deepEqual((await cam()).slice(1),old.slice(1));
  }
  await location.selectOption({label:'莫西斯湖'});
  assert.equal(await shore.getByLabel('岸景水位').isVisible(),true);
  await liveButton.click();
  await page.waitForTimeout(1800);
  console.log('frame',await page.locator('#game').boundingBox(),await page.locator('[data-shore-check]>output').first().textContent());
  await page.screenshot({path:evidence+'/lake-live.png'});
  const b=await cam();assert.ok(b[2]>0);
  const hasLake=()=>frame.evaluate(async()=>{
   const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
   return v.townOverlayActive(v.camera);
  });
  assert.equal(await hasLake(),true);
  await page.mouse.move(600,300);
  await page.mouse.down();await page.mouse.move(700,360,{steps:6});await page.mouse.up();
  await page.waitForTimeout(650);assert.notDeepEqual((await cam())[0],b[0]);
  await page.mouse.down({button:'right'});await page.mouse.move(650,400,{steps:5});await page.mouse.up({button:'right'});
  await page.mouse.wheel(0,200);await page.waitForTimeout(800);
  const z=await cam();assert.notDeepEqual(z[1],b[1]);assert.ok(z[2]>b[2]);
  await page.locator('#shore-live').getByText('全湖').click();
  await page.waitForTimeout(1400);assert.ok((await cam())[2]>130);assert.equal(await hasLake(),true);
  await page.screenshot({path:evidence+'/lake-live-full.png'});
  const snapshot=()=>frame.evaluate(async()=>{
   const stage=window.__tmMorrisStage,root=stage.anchor.parent,group=root.getObjectByName('BUILD-04');
   if(!group)return null;
   const hash=async g=>{
    const p=g.attributes.position.array;
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',p))).join('.');
   };
   const road=root.children.find(n=>n.name.startsWith('morris-real-'));
   return {meta:group.userData,deck:group.children[0].uuid,pose:group.matrixWorld.toArray(),
     water:await hash(stage.water.geometry),road:await hash(road.geometry),
     ground:await hash(root.getObjectByName('morris-island-real-spherical-ground').geometry)};
  });
  const toolbar=page.locator('#shore-live');
  const press=label=>toolbar.getByRole('button',{name:label,exact:true}).click();
  const waitMask=mask=>frame.waitForFunction(m=>window.__tmMorrisStage.anchor.parent.getObjectByName('BUILD-04')?.userData.mask===m,mask,{timeout:12000});
  await page.keyboard.press('Escape');await toolbar.waitFor({state:'detached'});
  await page.evaluate(()=>localStorage.setItem('tm.morris.portico.draft.v3',JSON.stringify({plots:[[-1,0,0],[0,0,0],[1,0,0]],finish:'auto'})));
  await build.click();await waitMask(0);
  await page.waitForTimeout(1000);
  const waitHeights=heights=>frame.waitForFunction(h=>window.__tmMorrisStage.anchor.parent.getObjectByName('BUILD-04')?.userData.heights?.join()===h,heights.join(),{timeout:12000});
  const clickBay=async(y,button='left')=>{
   const uv=await frame.evaluate(async y=>{
    const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
    const g=window.__tmMorrisStage.anchor.parent.getObjectByName('BUILD-04');
    return g.localToWorld(v.camera.position.clone().set(0,y,0)).project(v.camera).toArray();
   },y);
   const x=(1+uv[0])*725,py=(1-uv[1])*445;
   assert.ok(py>(await toolbar.locator('div').first().boundingBox()).height&&py<890,'click visible at '+py);
   await page.mouse.click(x,py,{button});
  };
  await clickBay(.025);await waitMask(2);
  await page.screenshot({path:evidence+'/bay-single.png'});
  await clickBay(5.9);await waitHeights([0,2,0]);
  await clickBay(9.95,'right');await waitHeights([0,1,0]);
  await clickBay(5.9,'right');await waitMask(0);
  await toolbar.locator('summary').click();
  for(const [button,m,col] of [['撤销',2],['重做',0],['加层',1,-1],['加层',5,1],['加层',7,0]]){
   if(col!==undefined)await toolbar.getByLabel('选择开间').selectOption(`${col},0`);
   await press(button);await waitMask(m);
   if(m===5)await page.screenshot({path:evidence+'/bay-pair.png'});
  }
  await page.screenshot({path:evidence+'/bay-hall.png'});
  await clickBay(5.9);await waitHeights([1,2,1]);
  await page.waitForTimeout(500);
  await page.screenshot({path:evidence+'/bay-double.png'});
  await clickBay(9.95);await waitHeights([1,3,1]);
  await page.waitForTimeout(500);
  await page.screenshot({path:evidence+'/bay-triple.png'});
  await toolbar.getByLabel('二层起朱红').check();
  await toolbar.getByLabel('三层起黄瓦').check();
  await frame.waitForFunction(()=>window.__tmMorrisStage.anchor.parent.getObjectByName('BUILD-04').userData.upperGold);
  await page.screenshot({path:evidence+'/bay-triple-gold.png'});
  await toolbar.getByLabel('亭廊配色').selectOption('jade');
  await frame.waitForFunction(()=>window.__tmMorrisStage.anchor.parent.getObjectByName('BUILD-04').userData.finish==='jade');
  await press('保存草稿');
  await page.waitForFunction(()=>localStorage.getItem('tm.morris.portico.draft.v3'));
  await page.keyboard.press('Escape');
  await toolbar.waitFor({state:'detached'});
  await build.click();
  // The baked copy already carries the saved heights, so waitHeights can pass before the
  // overlay reads the draft. The palette/checkbox states are the real restore evidence.
  await page.waitForFunction(()=>document.querySelector('#shore-live select[aria-label="亭廊配色"]')?.value==='jade',null,{timeout:12000});
  assert.ok(await toolbar.getByLabel('二层起朱红').isChecked()&&await toolbar.getByLabel('三层起黄瓦').isChecked());
  await waitHeights([1,3,1]);
  await page.mouse.move(725,445);
  const from=await cam();
  await page.mouse.down({button:'right'});await page.mouse.move(795,475,{steps:4});await page.mouse.up({button:'right'});
  await page.waitForTimeout(500);
  assert.notDeepEqual((await cam())[1],from[1]);await waitHeights([1,3,1]);
  await page.keyboard.press('Escape');await toolbar.waitFor({state:'detached'});
  await page.evaluate(()=>{
   localStorage.removeItem('tm.morris.portico.draft.v3');
   localStorage.setItem('tm.morris.portico.draft.v1','5');
  });
  await build.click();await waitHeights([1,0,1]);
  await page.evaluate(()=>localStorage.removeItem('tm.morris.portico.draft.v1'));
  console.log('bay clicks pass');
  let first,view;
  for(const [style,label] of [['east','中式亭廊'],['west','西式拱廊']]){
   await page.locator('#shore-live').getByRole('button',{name:label}).click();
   await page.waitForTimeout(1600);
   console.log(await page.locator('#shore-live span').first().textContent());
   await page.screenshot({path:evidence+'/portico-'+style+'.png'});
   if(style==='east'){
    // Inspect the actual loaded instance from below the corner, then restore orbit.
    await frame.evaluate(async()=>{
     const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
     const g=window.__tmMorrisStage.anchor.parent.getObjectByName('BUILD-04');
     if(!g.getObjectByName('soffit')||g.getObjectByName('tileEnds')?.count!==50)throw Error('missing eave assembly');
    });
    const overview=await cam();
    await page.locator('#shore-live').getByText('檐下近看').click();
    await page.waitForTimeout(1300);
    assert.notDeepEqual((await cam())[0],overview[0]);
    await page.screenshot({path:evidence+'/portico-eaves.png'});
    await page.locator('#shore-live').getByText('返回环视').click();
    await page.waitForTimeout(650);
    assert.deepEqual(await cam(),overview);
   }
   const audit=await frame.evaluate(async()=>{
    const T=await import('three');
    const {createCourierMeshCollision}=await import('./src/world/courierMeshCollision.js');
    const root=window.__tmMorrisStage.anchor.parent,group=root.getObjectByName('BUILD-04');
    if(!group)return null;
    const road=root.getObjectByName('morris-real-switchback-mountain-approach');
    root.updateWorldMatrix(true,true);
    const probe=createCourierMeshCollision({scene:root,sweepRadius:19});
    const at=(x,z,y=0)=>group.localToWorld(new T.Vector3(x,y,z));
    const down=new T.Vector3(0,-1,0).transformDirection(group.matrixWorld);
    const gaps=[-.7,0,.7].map(x=>{
     const ray=new T.Raycaster(at(x,13.1,1),down,0,2);
     const hit=ray.intersectObject(road,false)[0];
     return hit?Math.abs(hit.distance-1):999;
    });
    const hits=[];
    for(let i=0;i<=150;i++){
     const hit=probe.measure(at(0,13.2-i*.1,.02));
     if(hit)hits.push([i,hit.depth,hit.mesh]);
    }
    let pos=at(0,13.2,.02),maxDrift=0;
    for(const sign of [-1,1])for(let step=0;step<150;step++){
     const prev=pos.clone();
     const delta=new T.Vector3(0,0,sign).transformDirection(group.matrixWorld).multiplyScalar(.1);
     pos.add(delta);
     const surface=probe.groundProbe(pos,.4,.5);
     if(!surface?.radius)throw Error('缺少落脚面 '+step);
     pos.setLength(surface.radius);
     probe.resolve(prev,pos,delta.clone().multiplyScalar(20));
     const q=group.worldToLocal(pos.clone());
     maxDrift=Math.max(maxDrift,Math.abs(q.x),Math.abs(q.y));
    }
    const end=group.worldToLocal(pos.clone());
    return {pushes:probe.report.pushes,maxDrift,end:end.z,gaps,blocked:hits.length,example:hits[0],positive:!!probe.measure(at(1.5,2,.02)),near:probe.nearCount};
   });
   console.log('audit',style,audit);
   assert.ok(audit?.pushes===0&&audit.maxDrift<.15&&Math.abs(audit.end-13.2)<.15);
   assert.ok(audit?.positive&&Math.max(...audit.gaps)<.07&&audit.blocked===0);
   const trial=await snapshot();
   assert.equal(trial?.meta.style,style);
   assert.ok(trial.meta.checks>=200);
   const {meta:{parts,style:active,...fixed},...rest}=trial;
   if(!first){first={fixed,rest};view=await cam();}
   else{assert.deepEqual({fixed,rest},first);assert.deepEqual(await cam(),view);}
  }
  await page.locator('#shore-live').getByText('人眼过桥 · 12 秒').click();
  await page.waitForTimeout(2700);
  const path=await cam();
  assert.notDeepEqual(path[0],view[0]);
  await page.screenshot({path:evidence+'/portico-walk.png'});
  await page.waitForTimeout(10000);
  assert.notDeepEqual((await cam())[0],path[0]);
  await page.locator('#shore-live').getByText('返回环视').click();
  await page.waitForTimeout(500);
  assert.deepEqual(await cam(),view);
  await page.keyboard.press('Escape');
  await page.locator('#shore-live').waitFor({state:'detached'});
  assert.equal(await snapshot(),null);
  assert.deepEqual((await cam()).slice(1),old.slice(1));
  assert.equal(await encoded(),baseline);assert.deepEqual(await state(),before);
  assert.deepEqual(errors,[]);console.log('PASS');
}finally{await browser.close()}
