import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});
p.on('pageerror',e=>console.error(e.message));
await p.route('**/parisCity.js*',async r=>{
 const response=await r.fetch();
 await r.fulfill({response,body:(await response.text()).replace('return {point,chart,R,districts,bridges,middle,root,report,districtNames:', 'window.parisChart={streamX,streamWidth,districts,point,chart,road,tile,rail,river,bridges,middle,grade,creek,get land(){return land},R,top,roads};return {point,chart,R,districts,bridges,middle,root,report,districtNames:')});
});
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&originalScene=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.parisChart?.land,null,{timeout:280000});
const data=await p.evaluate(()=>{
 const {districts,road,tile,rail,river,bridges,middle,grade,creek,land,R,top,roads}=parisChart;
 const rows=[];
 for(let z=-75;z<=75;z++){
 const row=[];for(let x=-98;x<=88;x++){
 const h=tile(x,z)?top+grade(x,z):(land.support(x,z)??R)-R;
 row.push(h<=0||river(x,z)&&!tile(x,z)?0:Math.max(1,Math.round(h*10)));
 }rows.push(row);
 }
 const spring=Array.from({length:45},(_,i)=>[parisChart.streamX(i-50),i-50,parisChart.streamWidth(i-50)]);
 return {spring,districts,bridges,roads,rail:rail.map(q=>q.map(n=>+n.toFixed(3))),banks:rows[0].map((_,i)=>+middle(i-98).toFixed(3)),rows,R};
});
console.log(data.districts,data.rail.length,data.R,data.banks.filter((v,i)=>i%10===0));
fs.writeFileSync('../townscaper-web/REACodeRefactoring/src/terrain/parisChart.js','// Sampled from main parisCity and parisLand at one chart unit, heights in tenths.\nexport default '+JSON.stringify(data)+';\n');
}finally{await b.close()}
