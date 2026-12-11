import test from 'node:test';
import assert from 'node:assert/strict';
import {linkBudget} from '../src/wifi.js';
import {roomFrame, floorScene} from '../src/floor.js';

const ap = {frequency: 5.18, eirp: 15, target: -67, loss: 20};
const settings = {gain: 0, wall: 8, door: 2};
const budget = (barriers, y = 0.5) => linkBudget([0, y, 1], [10, y, 1], barriers, ap, settings);
// Parede vertical em x = 5 (y de −1 a 1). A porta do corredor ocupa y de −0,9 a −0,1; a extra, de 0,1 a 0,9.
const wall = extra => ({a: [5, -1], b: [5, 1], height: 3, door: [[5, -0.9], [5, -0.1]], top: 2.1, ...(extra ? {extra} : {})});
const extra = [{door: [[5, 0.1], [5, 0.9]], top: 2.0}];

test('raio pela abertura extra paga porta, não parede', () => {
 const hit = budget([wall(extra)]);
 assert.equal(hit.doors, 1);
 assert.equal(hit.walls, 0);
});

test('o mesmo raio sem a abertura extra paga parede', () => {
 const hit = budget([wall()]);
 assert.equal(hit.walls, 1);
 assert.equal(hit.doors, 0);
});

test('acima da altura da abertura extra o raio paga parede', () => {
 const high = linkBudget([0, 0.5, 2.05], [10, 0.5, 2.05], [wall(extra)], ap, settings);
 assert.equal(high.walls, 1, 'a abertura vai até 2,0 m e o raio passa a 2,05 m');
 const low = linkBudget([0, 0.5, 1.9], [10, 0.5, 1.9], [wall(extra)], ap, settings);
 assert.equal(low.doors, 1);
});

test('entre as aberturas (parede cheia) paga parede', () => {
 const between = linkBudget([0, 0, 1], [10, 0, 1], [wall(extra)], ap, settings);
 assert.equal(between.walls, 1, 'y = 0 fica entre as duas aberturas');
});

test('a porta do corredor continua valendo com extras na mesma parede', () => {
 const hit = linkBudget([0, -0.5, 1], [10, -0.5, 1], [wall(extra)], ap, settings);
 assert.equal(hit.doors, 1);
});

test('ponta a ponta: ambiente com abertura extra na parede B–C vira barreira com extra', () => {
 const m = metres => ({metres, method: 'trena'});
 const meas = {ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1)};
 const room = {name: 'S', measurements: meas, openings: [{wall: 'bc', offset: m(1), width: m(1), height: m(2.1)}]};
 const scene = floorScene([{...roomFrame(room, -1, 0, 0), side: -1, entry: 0}], {width: 2, height: 2.6});
 assert.equal(scene.barriers.filter(b => b.extra).length, 1);
 const wallB = scene.barriers.find(b => b.extra);
 const [p, q] = wallB.extra[0].door, mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
 const outward = [mid[0] + 3 * (wallB.b[1] - wallB.a[1]), mid[1] - 3 * (wallB.b[0] - wallB.a[0])];
 const inside = [mid[0] - 0.01 * (wallB.b[1] - wallB.a[1]), mid[1] + 0.01 * (wallB.b[0] - wallB.a[0])];
 const withOpening = linkBudget([...inside, 1], [...outward, 1], scene.barriers, ap, settings);
 assert.ok(withOpening.doors >= 1, 'o raio pelo meio da abertura conta como porta');
});
