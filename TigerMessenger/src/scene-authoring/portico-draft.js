import {schemes} from '../procgen/landscape/song-plan.js';
import {deckPlots} from '../procgen/landscape/bays.js';
import {finishes} from '../procgen/landscape/pavilion.js';
import {yingzao} from '../procgen/landscape/yingzao.js';

export const porticoSites=['morris-lake','moon-lake','moss','apostles','apostles-mountain'];
export function porticoDraftKey(siteId){
 return 'tm.morris.portico.draft.v3'+(siteId==='morris-lake'?'':'.'+siteId);
}
// Returns null when the browser has no stored draft for this site. Throws on
// corrupt data so callers can report instead of silently dropping user work.
export function readPorticoDraft(siteId,storage=globalThis.localStorage){
 const suffix=siteId==='morris-lake'?'':'.'+siteId;
 const raw=storage?.getItem(porticoDraftKey(siteId))??storage?.getItem('tm.morris.portico.draft.v2'+suffix);
 if(raw){
  const stored=JSON.parse(raw);
  if(!Object.hasOwn(finishes,stored.finish))throw Error('草稿配色未知');
  const draft={plots:deckPlots(stored.plots??stored.heights),finish:stored.finish,
   upperRed:stored.upperRed===true,upperGold:stored.upperGold===true};
  if(typeof stored.anchor==='string')draft.anchor=stored.anchor;
  const l=stored.layout;
  if(l&&(l.scheme==='grow'||Object.hasOwn(schemes,l.scheme))&&Number.isSafeInteger(l.seed)&&Array.isArray(l.locks)){
   draft.layout={...l,locks:l.locks.filter(p=>Array.isArray(p)&&draft.plots.some(q=>q.join()===p.join()))};
  }
  if(stored.method){yingzao(stored.method);draft.method=stored.method;}
  return draft;
 }
 if(siteId==='morris-lake'){
  const old=storage?.getItem('tm.morris.portico.draft.v1');
  if(/^[0-7]$/.test(old))return {plots:deckPlots(Number(old)),finish:'auto',upperRed:false,upperGold:false};
 }
 return null;
}
