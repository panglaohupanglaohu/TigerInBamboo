import {gameCityKey,loadDistrict} from './workshopLots.js';
import {district,districts,packCity,unpackCity,placePlan} from '../vendor/apostle-cities.js';

// The bridge has no renderer or game loop. Only instantiate the chosen district.
export function saveWorkshopCity(storage,id,plan){
  if(!Object.hasOwn(districts,id)||plan?.v!==1)throw Error('城区或方案无效');
  const key=gameCityKey(id),last=storage.getItem(key);
  const state=district(id),w=state.world;
  loadDistrict(storage,id,w);
  const before=packCity(id,w);
  state.maxLevelAt=c=>w.top(c)?12:0;
  const result=placePlan(state,plan,{preserveBuildings:true});
  const raw=packCity(id,w);
  if(raw===before)throw Error('没有可合并的变化，请换一个城区');
  unpackCity(id,w,raw);
  if(packCity(id,w)!==raw)throw Error('城区校验失败');
  if(storage.getItem(key)!==last)throw Error('游戏已更新，请重试');
  storage.setItem(key+':backup',last??before);
  storage.setItem(key,raw);
  if(storage.getItem(key)!==raw)throw Error('写入校验失败');
  return result;
}
