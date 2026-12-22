import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TERRAIN,PALETTES} from '../../townscaper-web/REACodeRefactoring/src/core/palette.js';
import {coastPalette} from '../src/world/apostlesCoast.js';

test('coast palette isolates REA colours and preserves wall indices',()=>{
  const terrain=Object.freeze({...TERRAIN});
  const town=Object.freeze({...PALETTES.town,colors:Object.freeze([...PALETTES.town.colors])});
  const result=coastPalette(terrain,town);
  assert.notEqual(result.terrain,terrain);
  assert.notEqual(result.town.colors,town.colors);
  assert.equal(result.town.colors.length,town.colors.length);
  const chosen={1:'#d69c49',2:'#70915b',3:'#417994',7:'#e8d9b8',9:'#b24939',12:'#47816b'};
  town.colors.forEach((hex,i)=>assert.equal(result.town.colors[i],chosen[i]??hex));
  assert.deepEqual(Object.keys(result.terrain).sort(),Object.keys(terrain).sort());
  assert.equal(result.terrain.river,terrain.river);
  assert.equal(result.terrain.riverBank,terrain.riverBank);
  assert.notEqual(result.terrain.grass,terrain.grass);
  for(const hex of [...result.grove,...result.scrub,result.road,...Object.values(result.terrain)]) assert.match(hex,/^#[0-9a-f]{6}$/i);
});
