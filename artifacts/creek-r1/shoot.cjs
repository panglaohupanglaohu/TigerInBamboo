const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs');
process.chdir(__dirname);
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1100,height:630},deviceScaleFactor:1});
const id=process.argv[2]||'base';
await p.addInitScript(()=>{let v=42;Math.random=()=>((v=Math.imul(v,1664525)+1013904223>>>0)/4294967296)});
await p.route('**/*',async r=>{
 const url=r.request().url();
 if(!url.startsWith('http://localhost:8931/')||r.request().method()!=='GET')return r.abort();
 
 if(url.endsWith('/js/main.js')){
 const response=await r.fetch();
 const body=(await response.text()).replace('renderer.setAnimationLoop(() => {','window.testView={renderer,scene};window.step=(()=> {').replace('const frameDt = clock.getDelta();','const frameDt=1/30;clock.elapsedTime+=frameDt;').replace('renderer.render(scene, camera);','');
 return r.fulfill({response,body})}
 if(/(atmosphere|tigerSkinV3)\.js/.test(url)){console.log(url);return r.fulfill({response:await r.fetch()})}
 return r.continue()});
p.on('pageerror',e=>console.log(e.message));p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url().slice(-75))});
await p.goto('http://localhost:8931/'+(id==='base'?'':'frontend/evo/'+id+'/')+'tiger.html?evoCompare=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.step&&__dbg.tiger.group.userData.tigerV3&&__dbg.cub.group.userData.tigerV3,null,{timeout:40000});
console.log(await p.evaluate(()=>[__dbg.tiger,__dbg.cub].map(a=>{let nodes=0;a.group.traverse(o=>{if(o.userData.blenderSourceNode!=null)nodes++});return [nodes,a.group.position.toArray()]})));
const data=[];
for(const end of [90,105,120,135,150,165,180,195,210,225,240,255,270,285,300]){
const result=await p.evaluate(([start,end])=>{const {tiger:t,cub:c}=__dbg;let frames=[];for(let i=start+1;i<=end;i++){step();frames.push([i,...t.group.position.toArray(),...c.group.position.toArray(),c._gaitCyc,t.group.rotation.y,c.group.rotation.y]);}const {camera}=__dbg,{renderer,scene}=testView;
const imgs=[];
for(const [x,y,z,a,h,d] of [[4,3.8,-7,-2,.45,-8.7],[1,3.2,-7.3,-2,.32,-7.2],[-5,3.1,-1,-1.85,.45,-4.8]]){
camera.position.set(x,y,z);camera.lookAt(a,h,d);camera.updateProjectionMatrix();renderer.render(scene,camera);imgs.push(renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1])}
return {frames,imgs}},[data.length,end]);
data.push(...result.frames);result.imgs.forEach((s,i)=>fs.writeFileSync(id+end+'-'+i+'.jpg',Buffer.from(s,'base64')))}
fs.writeFileSync(id+'.json',JSON.stringify(data));console.log(data.filter((_,i)=>i%60===0).map(a=>a.map(n=>+n.toFixed(2))));
}finally{await b.close()}})()
