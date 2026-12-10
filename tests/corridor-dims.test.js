import test from 'node:test';
import assert from 'node:assert/strict';
import {corridorDimensions} from '../src/corridor-dims.js';

// Ambiente retangular ab × bc, porta a `offset` do canto A com largura `door`. `ab` fica ao longo do corredor.
const room = (ab, bc, offset = 0.5, door = 1) => ({name: 'r', measurements: {
 ab: {metres: ab}, bc: {metres: bc}, cd: {metres: ab}, da: {metres: bc}, ac: {metres: Math.hypot(ab, bc)},
 offset: {metres: offset}, door: {metres: door}, height: {metres: 2.7}, doorHeight: {metres: 2.1}}});
const rooms = [room(4, 4), room(4, 4), room(4, 4), room(4, 4)];
test('ambientes adjacentes: cota encadeada entre portas e intervalo zero', () => {
 const d = corridorDimensions([{room: 0, side: -1, at: 1}, {room: 1, side: -1, at: 5}], rooms);
 const s = d.sides['-1'];
 assert.deepEqual(s.chain, [{from: 0, to: 1, metres: 4}]);
 assert.deepEqual(s.gaps, [{from: 0, to: 1, metres: 0, kind: 'adjacent'}]);
});

test('ambientes separados: intervalo geométrico não caracterizado', () => {
 const d = corridorDimensions([{room: 0, side: -1, at: 1}, {room: 1, side: -1, at: 8}], rooms);
 const g = d.sides['-1'].gaps[0];
 assert.equal(g.kind, 'interval');
 assert.equal(g.metres, 3);
 assert.equal(d.sides['-1'].chain[0].metres, 7);
});

test('ambientes sobrepostos: sobreposição positiva, kind overlap', () => {
 const d = corridorDimensions([{room: 0, side: -1, at: 1}, {room: 1, side: -1, at: 3.5}], rooms);
 assert.deepEqual(d.sides['-1'].gaps[0], {from: 0, to: 1, metres: 1.5, kind: 'overlap'});
});

test('lados opostos não se relacionam entre si', () => {
 const d = corridorDimensions([{room: 0, side: -1, at: 1}, {room: 1, side: 1, at: 5}, {room: 2, side: 1, at: 9}], rooms);
 assert.equal(d.sides['-1'].chain.length, 0);
 assert.equal(d.sides['1'].chain.length, 1);
 assert.equal(d.sides['1'].chain[0].metres, 4);
});

test('coordenadas negativas e ordem das entradas não importam', () => {
 const d = corridorDimensions([{room: 1, side: -1, at: 2}, {room: 0, side: -1, at: -6}, {room: 2, side: -1, at: -1}], rooms);
 const s = d.sides['-1'];
 assert.deepEqual(s.items.map(i => i.room), [0, 2, 1]);
 assert.deepEqual(s.chain.map(c => c.metres), [5, 3]);
 assert.deepEqual(s.gaps.map(g => [g.kind, g.metres]), [['interval', 1], ['overlap', 1]]);
});

test('sem posição ou sem contorno: ignorado e listado, nunca inventado', () => {
 const broken = {name: 'x', measurements: {}};
 const d = corridorDimensions([{room: 0, side: -1, at: null}, {room: 1, side: -1, at: 3}, {room: 2, side: 1, at: 3}], [rooms[0], rooms[1], broken]);
 assert.deepEqual(d.skipped.sort(), [0, 2]);
 assert.equal(d.sides['-1'].chain.length, 0);
});

test('uma folga de até 5 mm conta como encostado', () => {
 const d = corridorDimensions([{room: 0, side: -1, at: 1}, {room: 1, side: -1, at: 5.004}], rooms);
 assert.equal(d.sides['-1'].gaps[0].kind, 'adjacent');
 const e = corridorDimensions([{room: 0, side: -1, at: 1}, {room: 1, side: -1, at: 5.02}], rooms);
 assert.equal(e.sides['-1'].gaps[0].kind, 'interval');
});
