import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildHills} from '../../src/world/hills.js';
import {MOON_LAKE_GARDEN_SITES} from '../../src/world/moonLakeGarden.js';
import {installMoonLakeSceneGarden} from '../../src/world/moonLakeSceneGarden.js';

import {createMoonLakeShore} from '../../src/world/moonLakeShore.js';

function fixture(){const scene=new T.Scene(),hills=buildHills(scene,160),group=new T.Group();group.position.set(16.0495436633,159.9266122553,-4.0123859158);group.quaternion.set(-.01249446688,0,-.04997786752,.99867216896);scene.add(group);const ancientPine=new T.Group();ancientPine.position.set(9.3,-.4565,1.5);group.add(ancientPine);const shore=createMoonLakeShore();group.add(shore);const lake={group,ancientPine,shore,surfaceR:160.6},colliders=[];return{scene,hills,lake,colliders};}
test('actual hill triangles support all four additions; unchanged original and stable world colliders',()=>{const f=fixture(),before=f.lake.ancientPine.position.clone();const g=installMoonLakeSceneGarden(f);assert.deepEqual(g.report.sites.map(s=>s.id),[2,4,5,6]);assert.equal(g.report.rejected.length,0);assert.equal(f.colliders.length,4);assert.ok(g.report.groundBinding.samples>15);assert.ok(f.lake.ancientPine.position.equals(before));for(const p of g.plantings){const world=p.object.getWorldPosition(new T.Vector3());assert.ok(Number.isFinite(world.length()));assert.ok(g.colliders.find(c=>c.id===p.id).position.distanceTo(world)<2);}assert.equal(installMoonLakeSceneGarden(f),g);g.dispose();g.dispose();assert.equal(f.colliders.length,0);assert.deepEqual(f.lake.group.children,[f.lake.ancientPine,f.lake.shore]);});
test('actual nearby railway rejects only unsafe new planting; no false collision from opposite hemisphere',()=>{const f=fixture();f.lake.group.updateWorldMatrix(true,true);const site=MOON_LAKE_GARDEN_SITES[0],rail=new T.LineCurve3(f.lake.group.localToWorld(new T.Vector3(site.x-2,0,site.z)),f.lake.group.localToWorld(new T.Vector3(site.x+2,0,site.z)));const g=installMoonLakeSceneGarden({...f,trackCurves:[rail]});assert.ok(g.report.groundBinding.trackRejected>0);assert.notDeepEqual(g.report.placement.find(s=>s.id===site.id).placed,[site.x,site.z]);assert.ok(g.report.sites.some(s=>s.id===4));g.dispose();const far=rail.clone();far.v1.negate();far.v2.negate();const h=installMoonLakeSceneGarden({...f,trackCurves:[far]});assert.deepEqual(h.report.sites.map(s=>s.id),[2,4,5,6]);h.dispose();});
test('existing props/colliders remain untouched while only new roots relocate',()=>{const f=fixture();f.lake.group.updateWorldMatrix(true,true);const site=MOON_LAKE_GARDEN_SITES[0],blocker={position:f.lake.group.localToWorld(new T.Vector3(site.x,-.6,site.z)),radius:1.1,kind:'existing-tree'};f.colliders.push(blocker);const saved=blocker.position.clone(),g=installMoonLakeSceneGarden(f);assert.equal(g.trees.length,4);assert.ok(blocker.position.equals(saved));assert.equal(f.colliders[0],blocker);const row=g.report.placement.find(s=>s.id===2);assert.notDeepEqual(row.placed,[site.x,site.z]);g.dispose();assert.deepEqual(f.colliders,[blocker]);});

test('creek pine doubles about the root, faces 60 degrees CCW and clears the ring',()=>{
 const g=installMoonLakeSceneGarden(fixture());
 const pine=g.plantings.find(p=>p.id===5);
 assert.deepEqual(pine.object.scale.toArray(),[2,2,2]);
 assert.equal(pine.object.rotation.y,Math.PI/3);
 assert.ok(Math.abs(g.colliders.find(c=>c.id===5).radius-3.1)<1e-8);
 assert.ok(Math.hypot(pine.x,pine.z)-pine.radius>=5.4);
 assert.ok(Math.hypot(pine.x,pine.z)<Math.hypot(-9,7.5));
 g.dispose();
});
