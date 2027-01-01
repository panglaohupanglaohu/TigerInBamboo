import assert from 'node:assert/strict';
import * as T from 'three';
import {seatCity} from '../src/world/apostleCity.js';
import {P} from '../src/core/params.js';
const water=new T.Vector3(0,160,0);
const {wm,rock,group}=seatCity({id:'bay-1',parent:new T.Group(),parentInv:new T.Matrix4(),frame:new T.Matrix4().setPosition(water),water,Y:water.clone().normalize(),Rw:160,blockedAt:()=>false,rockMat:new T.MeshStandardMaterial(),hoverMat:new T.MeshBasicMaterial()});
const {lanterns,pavilions}=wm.build.roofStats;
assert(pavilions.length&&lanterns.length);
assert.equal(group.getObjectByName('jiangnan-lanterns').geometry.attributes.position.count,lanterns.length);
const a=rock.geometry.attributes.aLantern.array;
assert(a.some(v=>v<0)&&a.some(v=>v>.1));
const shader={...T.ShaderLib.standard,uniforms:{}};
rock.material.onBeforeCompile(shader);
assert(shader.fragmentShader.includes('max(-vLantern'));
for(const phase of [.5,0]){
 P.timeOfDay=phase;rock.onBeforeRender();
 assert.equal(shader.uniforms.uLanternNight.value,phase===0?1:0);
}
console.log('game pavilions and lanterns',pavilions.length,lanterns.length);
