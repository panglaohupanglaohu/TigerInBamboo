import {readPlan} from '../vendor/apostle-cities.js';

export const sceneIds=['apostles','morris-lake','citadel','bookshop','moss','old-port','swamp','moon-lake','gate','crystal'];
export function sceneKey(id){
 if(!sceneIds.includes(id))throw Error('未知游戏场景');
 return 'tm.workshop.scene.v1:'+id;
}
export function validateScene(id,plan){
 sceneKey(id);
 if(plan?.v!==1||typeof plan.code!=='string'||JSON.stringify(plan).length>1500000)throw Error('方案格式或大小无效');
 const {world}=readPlan(plan);
 if(!world.solid.some(Boolean))throw Error('空方案');
 const cells=world.cells.filter(c=>world.top(c));
 return {lots:cells.length,land:cells.filter(c=>world.ground(c)).length,houses:cells.filter(c=>world.topIsBuilt(c)).length,plants:world.plants?.filter(Boolean).length??0};
}
export function saveScene(storage,id,plan){
 const key=sceneKey(id),counts=validateScene(id,plan);
 const text=JSON.stringify(plan),old=storage.getItem(key);
 if(old!==text){
   if(old)storage.setItem(key+':previous',old);
   storage.setItem(key,text);
 }
 if(storage.getItem(key)!==text)throw Error('写入校验失败');
 return counts;
}
