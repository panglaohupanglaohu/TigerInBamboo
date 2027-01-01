import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {mapPlan,briefFor} from "../frontend/js/evolution/scene-plan.mjs";

const plan=JSON.parse(readFileSync(new URL("../evolution-lab/plan.json",import.meta.url)));
const assets=Object.entries(plan.assets).map(([id,a])=>({...a,id}));
const {rows,unassigned}=mapPlan(assets);
assert.deepEqual(unassigned,[]);
const ids=new Set();
for(const row of rows){
  assert.ok(row.entries.length,row.title);
  for(const {asset,issue} of row.entries){
    assert.ok(!asset.id.startsWith("tiger-"));
    assert.ok(!ids.has(issue.id),issue.id);
    ids.add(issue.id);
    const brief=briefFor(asset,issue.id);
    assert.ok(brief && issue.view && brief.includes(issue.view),issue.id);
    const source=readFileSync(new URL("../"+issue.change.file,import.meta.url),"utf8");
    assert.ok(source.includes(issue.change.function),issue.change.function);
  }
}
console.log(rows.length,"groups",ids.size,"tasks");
