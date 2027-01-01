import test from 'node:test';
import assert from 'node:assert/strict';
let serial=0;
async function load(store,search=''){
 globalThis.location={search};
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 globalThis.document={documentElement:{dataset:{},classList:{toggle(){}}}};
 return import('../src/ui/uiLayers.js?town-reward='+serial++);
}
test('first delivery unlock persists independently of journal and never auto-opens build',async()=>{
 const store=new Map([['tm-ui-layers-v1','{"group":"build"}']]);
 const ui=await load(store);
 assert.equal(ui.uiLayersState().group,null);
 ui.setGroup('build');
 assert.equal(ui.isGroupOpen('build'),false);
 assert.equal(ui.unlockTownReward(),true);
 assert.equal(ui.unlockTownReward(),false);
 ui.setGroup('build');
 assert.equal(document.documentElement.dataset.editGroup,'build');
 const next=await load(store,'?release=1');
 assert.equal(next.townRewardEarned(),true);
 assert.equal(next.uiLayersState().group,null);
 next.setGroup('build');
 assert.equal(next.isGroupOpen('build'),true);
 next.setGroup(null);
 assert.equal(document.documentElement.dataset.editGroup,undefined);
});
test('existing town owners retain access, empty save lists do not count',async()=>{
 const key='morris-townscaper-refactor-saves-v1';
 for(const [rows,ready] of [['[]',false],['[{"data":"prior"}]',true],['bad',false]]){
  const store=new Map([[key,rows]]);
  const ui=await load(store);
  assert.equal(ui.townRewardEarned(),ready);
  assert.equal(store.get(key),rows);
 }
});
test('explicit editor review can still build without a player reward',async()=>{
 const ui=await load(new Map(),'?editor=build');
 assert.equal(ui.isGroupOpen('build'),true);
 assert.equal(ui.townRewardEarned(),false);
});
