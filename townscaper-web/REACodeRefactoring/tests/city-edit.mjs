import assert from 'node:assert/strict';
import {district,districts,packCity,unpackCity} from '../src/build/archipelago.js';
import {encodeWorld} from '../src/world/save.js';
import {harbours} from '../src/build/harbourStyle.js';

for(const id in districts){
 const {world:w}=district(id),{world:copy}=district(id);
 const old=encodeWorld(w,'fusion');
 unpackCity(id,copy,old);
 assert.deepEqual(copy.solid,w.solid);
 const cell=w.cells.find(c=>w.top(c)===1);
 w.setSolid(cell,2,true);
 const key=cell.id+':2';
 w.finishes.set(key,{id:'style-123-1',palette:{...harbours.jiangnan,name:'新院'},color:3});
 w.decks.set(key,'terrace');
 const data=packCity(id,w);
 unpackCity(id,copy,data);
 assert.equal(copy.finishAt(cell,2).palette.name,'新院');
 assert.equal(copy.deckAt(cell,2),'terrace');
 assert.equal(packCity(id,copy),data);
 assert.throws(()=>unpackCity('other',copy,data));
 console.log(id,'ok');
}
