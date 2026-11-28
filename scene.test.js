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

test('swap abilities move the chosen tiles and leave every hand at seven', () => {
  const phase = (room, name) => { room.phase = name; };
  const people = [{name: '甲'}, {name: '乙'}, {name: '丙'}, {name: '丁'}];
  const trade = {phase: 'aim', active: 0, ability: 'trade', hands: [[1, 2], [3, 4], [5], [6]], people};
  play(trade, 0, {op: 'swap', to: 1}, phase);
  assert.equal(trade.phase, 'take');
  assert.equal(trade.ability, '');
  assert.equal(trade.hands[0].length, 2);
  assert.equal(trade.hands[1].length, 2);
  assert.equal([...trade.hands[0], ...trade.hands[1]].sort().join(), '1,2,3,4');
  const recast = {phase: 'aim', active: 0, ability: 'recast', hands: [[1, 2, 3]], deck: [8, 7], ashes: [], people};
  play(recast, 0, {op: 'recast', ids: [1, 2]}, phase);
  assert.equal(recast.phase, 'take');
  assert.deepEqual(recast.hands[0].slice().sort(), [3, 7, 8]);
  assert.deepEqual(recast.ashes, [1, 2]);
  const blind = {phase: 'aim', active: 0, ability: 'blind', hands: [[1, 2], [3, 4], [5, 6], [7, 8]], people};
  play(blind, 0, {op: 'blind', id: 1}, phase);
  assert.equal(blind.phase, 'cover');
  assert.equal(blind.covers[0], 1);
  play(blind, 1, {op: 'cover', id: 3}, phase);
  play(blind, 2, {op: 'cover', id: 5}, phase);
  play(blind, 3, {op: 'cover', id: 7}, phase);
  assert.equal(blind.phase, 'take');
  assert.equal(blind.ability, '');
  assert.deepEqual(blind.hands.map(hand => hand.length), [2, 2, 2, 2]);
  assert.equal(blind.hands.flat().sort().join(), '1,2,3,4,5,6,7,8');
  assert.equal([1, 2, 3].filter(seat => blind.hands[seat].includes(1)).length, 1);
  assert.equal(blind.hands[0].includes(1), false);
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
