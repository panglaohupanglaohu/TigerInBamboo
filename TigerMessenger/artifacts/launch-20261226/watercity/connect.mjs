import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
const info=await p.evaluate(async()=>{
 const v=testView,w=v.town,ids=[...v.worldMesh.build.covers.keys()];
 const {editTarget}=await import('./src/world/editFace.js');
 const sites=[];
 for(const c of w.cells)if(w.top(c)>=3)for(let edge=0;edge<c.n;edge++){
 const t=editTarget(w,{cell:c,level:3,edge},'build');
 if(t?.span&&t.span.path.length>=2)sites.push([c.id,edge,t.span.path.map(p=>p.id),t.span.end.id]);
 }
 return [ids,sites.length,sites.find(([id,edge,path])=>{const c=w.cells[id],a=c.pts[edge],b=c.pts[(edge+1)%c.n],m=w.cells[path[0]]; v.target.set((a.x+b.x)/2,1.25,(a.z+b.z)/2);v.distance=6;v.pitch=.46;v.yaw=Math.atan2(m.cx-c.cx,m.cz-c.cz)+1.05;v.updateCamera();const h=v.pick(0,0);return h?.cell.id===id&&h.edge===edge&&h.level===3;})];
});console.log(info);
const [ids,n,site]=info;
await p.evaluate(ids=>{
 const v=testView,c=v.town.cells[ids[0]];
 v.target.set(c.cx,.5,c.cz);v.distance=3;v.pitch=1.15;v.updateCamera();
},ids);
await p.waitForTimeout(350);await p.screenshot({path:'cover.png',clip:{x:330,y:150,width:300,height:250}});
await p.evaluate(([id,edge,path])=>{
 const v=testView,w=v.town,c=w.cells[id],a=c.pts[edge],b=c.pts[(edge+1)%c.n],m=w.cells[path[0]];
 const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
 v.target.set(x,1.25,z);v.distance=6;v.pitch=.46;v.yaw=Math.atan2(m.cx-c.cx,m.cz-c.cz)+1.05;v.updateCamera();
},site);
await p.mouse.move(480,300);await p.waitForTimeout(350);console.log('preview',await p.evaluate(()=>testView.spanGhost.visible));
await p.screenshot({path:'span.png'});await p.mouse.click(480,300);await p.waitForTimeout(450);
console.log(await p.locator('#edit output').innerText());
const filled=()=>p.evaluate(path=>path.map(i=>testView.town.solid[i]),site[2]);
console.log(await filled());await p.screenshot({path:'spanDone.png'});await p.click('#undo');console.log('undo',await filled());
}finally{await b.close()}
