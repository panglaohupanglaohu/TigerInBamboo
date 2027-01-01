import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceRescue,canReachRescueTarget,restoreRescueState,RESCUE_CHAPTERS} from '../src/story/rescueState.js';

for (const riding of [false,true]) {
  test('Rescue range, saved progress and completion, riding='+riding,()=>{
    const limit=riding?60:9;
    let state=restoreRescueState(null);
    for(const {target} of RESCUE_CHAPTERS){
      for(const distance of [NaN,Infinity,-1,limit+.01]){
        assert.equal(canReachRescueTarget(distance,riding),false);
        assert.equal(advanceRescue(state,{target,distance,riding}),false);
      }
      assert.equal(canReachRescueTarget(limit,riding),true);
      assert(advanceRescue(state,{target,distance:limit,riding}));
      state=restoreRescueState(JSON.parse(JSON.stringify(state)));
    }
    assert.equal(state.chapter,6);
    assert(state.rescuedTiger && state.rescuedFox);
    assert(!advanceRescue(state,{target:'citadel',distance:0,riding}));
  });
}

import { routeHint } from '../src/story/rescueState.js';
test('Story directions respect actual boarding and interaction ranges', () => {
  const [shop, gate, garden, fox] = RESCUE_CHAPTERS;
  for (const [ch, distance, riding, pattern] of [
    [shop, 5.8, false, /按 R/], [gate, 300, false, /Q.*F/],
    [gate, 60, true, /按 R/], [garden, 60.1, true, /罗盘/],
    [fox, 9, false, /按 E/], [fox, 9.1, false, /罗盘/],
    [fox, Infinity, false, /^$/],
  ]) assert.match(routeHint(ch,distance,riding,canReachRescueTarget(distance,riding),'跟随罗盘'),pattern);
});
