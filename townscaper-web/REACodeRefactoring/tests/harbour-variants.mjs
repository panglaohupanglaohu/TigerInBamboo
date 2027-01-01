import {buildQuadGrid} from '../src/core/grid.js';
import {decorateCells} from '../src/core/spatial.js';
import {allSignatures,buildPiece} from '../src/build/module-catalog-r56.js';
import {harbours} from '../src/build/harbourStyle.js';
import assert from 'node:assert/strict';
const grid=decorateCells(buildQuadGrid({radius:4})),specs=allSignatures(grid);
const variants=new Set();
for(const spec of specs)for(let k=0;k<9;k++){
 const piece=buildPiece(grid,spec,{palette:harbours.nyhavn,facadeVariant:k});
 assert.equal(piece.sigRebuilt,spec.sig);
 assert(piece.tris>0&&piece.pos.every(Number.isFinite));
 variants.add(JSON.stringify(piece.pos));
}
console.log({structures:specs.length,distinct:variants.size});
assert.equal(variants.size,specs.length*9);
