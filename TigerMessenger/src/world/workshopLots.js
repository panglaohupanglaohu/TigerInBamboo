import {cityKey,unpackCity} from '../vendor/apostle-cities.js';

// Keep the inhabited city and its saves available independently of the workshop.
export const legacyCity=new URLSearchParams(globalThis.location?.search).get('legacyCity')==='1';
export const gameCityKey=id=>legacyCity?cityKey(id):'apostles-workshop-v1:'+id;

export function clearBuildings(w){
  for(const c of w.cells){
    if(!w.top(c))continue;
    // Level one on the flat waterfront is the quay, also used for picking.
    w.solid[c.id]=w.rock[c.id]||1;
    w.color[c.id]=-1;
  }
  w.finishes.clear();
  w.decks.clear();
  w.autoDecks?.clear();
  w.splicedHouses?.clear();
  w.houseInstances?.clear();
  w.touch();
}

export function loadDistrict(storage,id,world){
  const saved=storage.getItem(gameCityKey(id));
  if(saved!=null){unpackCity(id,world,saved);return true;}
  if(!legacyCity){
    const prior=storage.getItem(cityKey(id));
    if(prior)unpackCity(id,world,prior);
    clearBuildings(world);
  }
  return false;
}
