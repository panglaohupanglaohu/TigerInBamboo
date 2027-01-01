import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:1408,height:880}});p.on('pageerror',e=>console.log('error',e.message));
await p.route('**/apostlesReacode.js*',async r=>{const resp=await r.fetch();await r.fulfill({response:resp,body:(await resp.text()).replace('report.built=states.length;', 'window.railQA={states,nearest,waterAt,parent,railPoints,report};report.built=states.length;')})})
p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,215))})
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&tour=paris&timeOfDay=0.5',{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.railQA,null,{timeout:230000})
fs.writeFileSync('relaxed/moved.json',JSON.stringify(await p.evaluate(()=>{const {states,nearest:n}=railQA,y=n.curve.getPointAt(n.u).normalize(),z=y.clone().cross(n.curve.getTangentAt(n.u)).normalize(),x=z.clone().cross(y);
return states.map(s=>[s.id,s.S,s.L,s.world.cells.filter(c=>s.world.top(c)).map(c=>{const p=s.group.position.clone().set(c.cx,0,c.cz).applyMatrix4(s.group.matrixWorld);return [160/Math.sqrt(1.5)*p.dot(x)/p.dot(y),160/Math.sqrt(1.5)*p.dot(z)/p.dot(y),s.world.top(c)]})])})))

const check=await p.evaluate(()=>{
 const {states}=railQA;
 const data=states.map(s=>s.pack());
 const root=states.paris.root;
 const mesh=root.getObjectByName('apostles-wfc-land');
 const before=mesh.geometry;
 states[0].updateLand();
 return new Promise(resolve=>setTimeout(()=>resolve([mesh.geometry!==before,states.every((s,i)=>s.pack()===data[i]),mesh.geometry.attributes.position.array.every(Number.isFinite)]),450));
});
console.log('rebuild/unchanged/finite',check);
const info=await p.evaluate(()=>{
const {states,nearest:n,waterAt,railPoints,report}=railQA;
const rail=[];
for(let i=-84;i<=84;i+=2){
 const u=(1+n.u+i/n.length)%1,p=n.curve.getPointAt(u),w=waterAt(p.clone().normalize());
 rail.push([i,...p.toArray(),w?.length()])
}
return {name:n.name,rail,points:railPoints.map(v=>v.toArray()),masses:states.map(s=>[s.id,...s.center.toArray(),s.r,s.world.cells.filter(c=>s.world.top(c)).length]),city:report.paris}
})
fs.writeFileSync("relaxed/after.json",JSON.stringify(info));console.log(info.city.land,info.city.railVertexDistance,info.masses.map(m=>[m[0],m.at(-1)]))
await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:210000}).catch(()=>{})
console.log(await p.evaluate(()=>document.body.innerText.slice(-350)))
console.log(await p.evaluate(()=>[__tm.player?.position?.distanceTo(railQA.states.paris.landing),__tm.player?.groundR]));await p.screenshot({path:"relaxed/arrival.png"});
for(const [name,h,d] of [['paris',116,98],['bird',191,6],['rail',21,44],['chinatown',20,36],['palace',58,3],['spring',48,12]]){
const data=await p.evaluate(async([h,d,name])=>{
 const {renderer,scene}=__tm,T=await import('/TigerMessenger/vendor/three.module.js');
 const {nearest:n}=railQA;
 const up=n.curve.getPointAt(n.u).normalize(),across=up.clone().cross(n.curve.getTangentAt(n.u)).normalize(),along=across.clone().cross(up).normalize();
 const c=new T.PerspectiveCamera(44,1.6,.2,550);
 const center=up.clone().multiplyScalar(161).addScaledVector(along,-7);
 if(name==='spring')center.addScaledVector(across,-33);if(name==='palace')center.addScaledVector(along,39).addScaledVector(across,-39);if(name==='chinatown')center.addScaledVector(along,-17).addScaledVector(across,23);c.position.copy(center).addScaledVector(up,h).addScaledVector(h<30?along:across,d);c.up.copy(h<30?up:across.clone().negate());c.lookAt(center);c.updateMatrixWorld();
 const fog=scene.fog;scene.fog=null;renderer.render(scene,c);scene.fog=fog;return renderer.domElement.toDataURL()
},[h,d,name])
fs.writeFileSync("relaxed/"+name+'.png',Buffer.from(data.split(',')[1],'base64'))
}

console.log('menu',await p.evaluate(()=>{
 document.querySelector('#tm-ui-dock>button').click();
 const el=[...document.querySelectorAll('.scene-jump button')].find(b=>b.textContent.includes('巴黎全城'));
 el?.click();
 const s=document.querySelector('#morris-town-target'),btn=document.querySelector('#build-save-scene');
 if(el)btn.click();
 return [!!el,s?.value,s?.offsetWidth,btn?.offsetWidth,document.querySelector('#build-scene-status')?.textContent];
}))
}finally{await b.close()}
