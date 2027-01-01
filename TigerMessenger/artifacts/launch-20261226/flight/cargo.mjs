import {createCargoRide} from '../../../src/player/cargoRide.js';
import assert from 'node:assert/strict';
let press;
globalThis.window={addEventListener:(type,handler)=>{if(type==='keydown')press=handler}};
const ride=createCargoRide({player:{riding:false},cargo:null,isMustering:()=>true});
press({code:'KeyF'});
assert.equal(ride.state,'idle');
console.log('PASS no cargo');
