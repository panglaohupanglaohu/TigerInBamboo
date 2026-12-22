import {resourceGraph} from '../pipeline-engine/resources.js';
import {columnAdapter} from '../procgen/landscape/column-adapter.js';
import {shoreSamples} from '../procgen/landscape/shore-growth.js';
import {auditPolarShore} from '../procgen/landscape/audit-polar-shore.js';
import {columnInput} from '../procgen/landscape/column-input.js';
import {WorkerSlot, Watchdog} from './agent/runtime.js';
import {validateEngineOutput, assertExecutionScope} from '../pipeline-engine/PipeLineEngine.js';

export async function runShore({town,...surface},depth=3,sceneId,rounds=null,offset=0){
  if(!town || !sceneId) throw Error('缺少真实地块或存档列');
  if(!Number.isInteger(depth)||depth<0||depth>4) throw Error('请选择 0 到 4 圈');
  const grow=rounds!==null;
  if(grow&&(!depth||!Number.isInteger(rounds)||rounds<0||rounds>4))throw Error('请选择岸带圈数与 0–4 轮演替');
  if(![0,-.4,.35].includes(offset))throw Error('水位试算超出范围');
  if(grow)surface.level+=offset;
  let samples,landscape;
  const {points,...audit}=auditPolarShore(surface,true,grow?(grid,h,level,water)=>{
    landscape={level,pos:surface.pos.slice(),ix:surface.ix.slice(),water:new Float32Array(water.positions),faces:new Uint32Array(water.indices)};
    samples=shoreSamples(grid,h,level,town);}:null);
  const site=columnInput(points,town);
  if(samples)site.samples=samples;
  const target=grow?'shore.fit':depth?'shore.neighbors':'shore.locate';
  const plan=resourceGraph(columnAdapter.catalog()).plan(target,['shore','columns',...(samples?['samples']:[])]);
  if(plan.missing.length)throw Error('缺少 '+plan.missing.join('、'));
  const steps=plan.steps.map(id=>({id,params:id==='shore.neighbors'?{depth}:id==='shore.grow'?{rounds}:{}}));
  const context={tier:'shore-columns',sceneId};
  const slot=new WorkerSlot(new URL('../procgen/landscape/column-worker.js',import.meta.url),
    '岸线核验',new Watchdog(()=>{}));
  try{
    const run=await slot.call({type:'run',steps,context,site},{idle:30000,total:60000});
    assertExecutionScope(await validateEngineOutput(run),context);
    return {...audit,...run,landscape};
  }finally{slot.w.terminate();}
}
