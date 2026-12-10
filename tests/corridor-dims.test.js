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
 assert.deepEqual(s.gaps, [{from: 0, to: 1, metres: 0, kind: 'adjacent', xa: 4, xb: 4}]);
});

test('ambientes separados: intervalo geométrico não caracterizado', () => {
 const d = corridorDimensions([{room: 0, side: -1, at: 1}, {room: 1, side: -1, at: 8}], rooms);
 const g = d.sides['-1'].gaps[0];
 assert.equal(g.kind, 'interval');
 assert.equal(g.metres, 3);
 assert.equal(d.sides['-1'].chain[0].metres, 7);
});

test('ambientes sobrepostos: sobreposição em overlaps, sem intervalo', () => {
 const d = corridorDimensions([{room: 0, side: -1, at: 1}, {room: 1, side: -1, at: 3.5}], rooms);
 const s = d.sides['-1'];
 assert.deepEqual(s.overlaps, [{from: 0, to: 1, metres: 1.5, xa: 2.5, xb: 4}]);
 assert.deepEqual(s.gaps, []);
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
 assert.deepEqual(s.gaps.map(g => [g.kind, g.metres]), [['interval', 1]]);
 assert.deepEqual(s.overlaps.map(o => [o.from, o.to, o.metres]), [[2, 1, 1]]);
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

// Ambiente de largura `ab` com início em x0 (lado −1: porta a x0 + offset + door/2 = x0 + 1).
const at = x0 => x0 + 1;
const wide = [room(10, 4), room(2, 4), room(2, 4), room(6, 4), room(4, 4)];

test('ambiente inteiramente contido em outro: sem intervalo espúrio, sobreposição com a própria largura', () => {
 // A[0,10], B[3,5], C[12,14]
 const d = corridorDimensions([{room: 0, side: -1, at: at(0)}, {room: 1, side: -1, at: at(3)}, {room: 2, side: -1, at: at(12)}], wide);
 const s = d.sides['-1'];
 assert.deepEqual(s.gaps.map(g => [g.from, g.to, g.metres, g.kind]), [[0, 2, 2, 'interval']]);
 assert.deepEqual(s.overlaps.map(o => [o.from, o.to, o.metres]), [[0, 1, 2]]);
 assert.deepEqual([s.gaps[0].xa, s.gaps[0].xb], [10, 12]);
});

test('sobreposições múltiplas: todos os pares, cada um com sua faixa', () => {
 // A[0,6], B[4,8], C[5,9]
 const r = [room(6, 4), room(4, 4), room(4, 4)];
 const d = corridorDimensions([{room: 0, side: -1, at: at(0)}, {room: 1, side: -1, at: at(4)}, {room: 2, side: -1, at: at(5)}], r);
 const s = d.sides['-1'];
 assert.deepEqual(s.overlaps.map(o => [o.from, o.to, o.metres, o.xa, o.xb]), [[0, 1, 2, 4, 6], [0, 2, 1, 5, 6], [1, 2, 3, 5, 8]]);
 assert.deepEqual(s.gaps, []);
});

test('um contido em outro não encurta a cobertura: o intervalo parte do limite mais distante', () => {
 // A[0,10], B[3,5], C[11,13]: o intervalo é A→C (1 m), nunca B→C (6 m)
 const d = corridorDimensions([{room: 0, side: -1, at: at(0)}, {room: 1, side: -1, at: at(3)}, {room: 2, side: -1, at: at(11)}], wide);
 assert.deepEqual(d.sides['-1'].gaps.map(g => [g.from, g.to, g.metres]), [[0, 2, 1]]);
});

test('portas em ordem diferente da dos limites: encadeada segue a ordem das portas', () => {
 // A[0,10] com porta em at=9 (perto do fim); B[3,5] com porta em at=4 (antes da de A).
 const r = [room(10, 4, 8.5, 1), room(2, 4, 0.5, 1)];
 const d = corridorDimensions([{room: 0, side: -1, at: 9}, {room: 1, side: -1, at: 4}], r);
 const s = d.sides['-1'];
 assert.deepEqual(s.items.map(i => i.room), [0, 1]); // por limites: A, B
 assert.deepEqual(s.chain, [{from: 1, to: 0, metres: 5}]); // por portas: B (4) → A (9)
 assert.ok(s.chain.every(c => c.metres >= 0));
 assert.deepEqual(s.overlaps.map(o => [o.from, o.to, o.metres]), [[0, 1, 2]]);
});

test('encadeada não depende do tamanho dos ambientes nem do intervalo', () => {
 const d = corridorDimensions([{room: 0, side: -1, at: at(0)}, {room: 3, side: -1, at: at(11)}], wide);
 assert.equal(d.sides['-1'].chain[0].metres, 11); // só a diferença entre portas
 assert.equal(d.sides['-1'].gaps[0].metres, 1); // grandeza distinta: espaço livre
});
