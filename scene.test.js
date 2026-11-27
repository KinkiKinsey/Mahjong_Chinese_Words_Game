import test from 'node:test';
import assert from 'node:assert/strict';
import {transition} from './scene.js';
import {makeRoute, settleGuess, settleDoubt, play} from './islands.js';

test('ranked route opens at the harbor then visits each remaining island for a pair of rounds', () => {
  const r = makeRoute('tour');
  assert.equal(r.length, 10);
  assert.equal(r[0], 'plain');
  assert.deepEqual([...new Set(r)].sort(), ['lie', 'night', 'plain', 'swap', 'volcano']);
  for (let i = 0; i < 10; i += 2) assert.equal(r[i], r[i + 1]);
});

for (const hits of [0, 1, 2, 3]) test('night author scoring with ' + hits + ' matching ballots', () => {
  const r = {people: Array.from({length: 4}, () => ({score: 0})), active: 0, proposal: {guesses: {1: hits >= 1 ? 0 : 2, 2: hits >= 2 ? 0 : 1, 3: hits >= 3 ? 0 : 2}}};
  let ends = 0;
  settleGuess(r, () => ends++);
  assert.equal(ends, 1);
  assert.deepEqual(r.people.map(p => p.score), hits >= 2 ? [-3, 1, 1, 1] : [3, -1, -1, -1]);
  assert.equal(r.verdict.mark, hits >= 2 ? 'cross' : 'check');
});

for (const fake of [true, false]) test('lie scoring on unchallenged hand, phantom=' + fake, () => {
  const r = {people: Array.from({length: 4}, () => ({score: 0, name: '甲'})), active: 0, proposal: {ids: [9], votes: {}}, phantom: new Set(fake ? [9] : []), tiles: ['真'], masks: {}};
  let ends = 0;
  settleDoubt(r, () => assert.fail(), () => ends++);
  assert.equal(ends, 1);
  assert.deepEqual(r.people.map(p => p.score), [fake ? 1 : 3, 0, 0, 0]);
  assert.equal(r.verdict.mark, 'check');
});

test('recast rejects duplicate tile IDs and preserves the entire room on rejection', () => {
  const r = {phase: 'aim', active: 0, ability: 'recast', deck: [3, 4], hands: [[1, 2]], ashes: []};
  const old = structuredClone(r);
  assert.throws(() => play(r, 0, {op: 'recast', ids: [1, 1]}, () => {}));
  assert.deepEqual(r, old);
});

test('burn plays once on confirmation and never replays on polling or reconnect', () => {
  const pre = {code: 'r', island: 'volcano', round: 1, match: 1, ashes: 0, river: []};
  const post = {...pre, ashes: 4, burn: [1], river: ['火']};
  assert.equal(transition(pre, post), 'ember');
  assert.equal(transition(post, post), '');
  assert.equal(transition(null, post), '');
});

import {buildIsland} from './island-stage.js';
import {Raycaster,Vector3,Matrix4} from './three.module.js';
for(const island of ['plain','volcano','lie','night','swap']){
 test('3D scenery '+island+' is batched, disposable and leaves the hand and discard area clear',()=>{
   const stage=buildIsland(island), scene=stage.group;
   scene.updateMatrixWorld(true);
   let batches=0,instances=0;
   scene.traverse(mesh=>{
     if(!mesh.isInstancedMesh)return;
     batches++;instances+=mesh.count;
     const matrix=new Matrix4();for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,matrix);assert.ok(matrix.elements.every(Number.isFinite));
     }
   });
   assert.ok(batches<26 && instances>75);
   const ray=new Raycaster();
   for(const z of [0,3.05])for(const x of [-1.89,0,1.89]){
     ray.set(new Vector3(x,5,z),new Vector3(0,-1,0));assert.ok(ray.intersectObject(scene,true).every(hit=>hit.point.y<0));
   }
   assert.equal(stage.update(1),true);assert.equal(stage.update(1.001),false);
   stage.dispose();assert.equal(scene.parent,null);
 });
}
test('classic table has no island scenery layer',()=>assert.equal(buildIsland(''),null));
