import assert from 'node:assert/strict';
import {World} from '../src/core/world.js';
import {GRIDS} from '../src/core/builderGrids.js';
import {decorateCells} from '../src/core/spatial.js';
import {sharedRelax} from '../src/core/sharedRelax.js';
import {mixStyles,stamp,encodeWorkshop,decodeWorkshop} from '../src/build/workshopFinishes.js';
import {harbours} from '../src/build/harbourStyle.js';
import {district,unpackCity,cityKey,packCity} from '../src/build/archipelago.js';
import {saveWorkshopCity} from '../../../TigerMessenger/src/world/saveWorkshopCity.js';
const grid=decorateCells(GRIDS.quad.build());
sharedRelax(grid)(.82);
const w=new World(grid);
w.palette=harbours.venice;
mixStyles(w);
const cells=w.cells.filter(c=>Math.hypot(c.cx,c.cz)<6);
for(const c of cells){w.fill(c,3);stamp(w,c,2,1);stamp(w,c,3,2);}
const old=w.snapshot();
w.styleChoice='jiangnan';
for(const c of cells)if(c.cx>0)stamp(w,c,3,4);
const code=encodeWorkshop(w,'fusion',{palette:true});
decodeWorkshop(code,w);
for(const c of cells){
 assert.equal(w.finishAt(c,2).id,'venice');
 assert.equal(w.finishAt(c,3).id,c.cx>0?'jiangnan':'venice');
}
w.restore(old);
assert.ok(cells.every(c=>w.finishAt(c,3).id==='venice'));
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
const id='paris-quays',key=cityKey(id),dest=district(id).world;
map.set(key,packCity(id,dest));
const slot='apostles-workshop-v1:'+id;
map.set(slot,map.get(key));
const prior=dest.snapshot(),raw=map.get(key);
const plan={v:1,code,gridKind:'quad',strength:.82,style:harbours.venice};
const result=saveWorkshopCity(storage,id,plan);
assert.ok(result.houses>0);
assert.equal(map.get(slot+':backup'),raw);
assert.equal(map.get(key),raw);
unpackCity(id,dest,map.get(slot));
for(const c of dest.cells)if(prior.solid[c.id]>1){
 assert.equal(dest.solid[c.id],prior.solid[c.id]);
 assert.equal(dest.color[c.id],prior.color[c.id]);
}
const names=new Set([...dest.finishes.values()].map(f=>f.palette.name));
assert.ok(names.has(harbours.jiangnan.name)&&names.has(harbours.venice.name));
console.log(result,names);
