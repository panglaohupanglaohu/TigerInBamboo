import test from 'node:test';
import assert from 'node:assert/strict';

test('guided trail starts in play mode without modifying the workshop preference',async t=>{
 const pref=JSON.stringify({group:'build',monitor:false});
 const saved=['location','localStorage'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
 t.after(()=>{for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];});
 const writes=[];
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>key==='tm-ui-layers-v1'?pref:null,
  setItem:(...args)=>writes.push(args)
 }});
 for(const [search,group] of [['?tour=mountain-song',null],['?tour=mountain-song&editor=story','story'],['?tour=other',null],['',null],['?dev=1','build']]){
  Object.defineProperty(globalThis,'location',{configurable:true,value:{search}});
  const ui=await import('../src/ui/uiLayers.js?test='+encodeURIComponent(search));
  assert.equal(ui.uiLayersState().group,group,search);
 }
 assert.deepEqual(writes,[]);
});
