import test from 'node:test';
import assert from 'node:assert/strict';
import { apCenter } from '../src/wifi.js';
import { containsPoint } from '../src/geometry.js';

test('retângulo: o centro é o meio da planta', () => {
 const [x, y] = apCenter([[0, 0], [10, 0], [10, 6], [0, 6]]);
 assert.equal(x, 5);
 assert.equal(y, 3);
});

test('quadrilátero qualquer (paralelogramo): média dos vértices', () => {
 const [x, y] = apCenter([[0, 0], [8, 0], [10, 5], [2, 5]]);
 assert.equal(x, 5);
 assert.equal(y, 2.5);
});

test('ambiente côncavo: a sugestão nunca cai fora do ambiente', () => {
 const dart = [[0, 0], [10, 0], [2, 2], [0, 10]];
 assert.equal(containsPoint(dart, [3.0, 3.0]), false, 'a média dos vértices cai fora, então o caso é válido');
 const p = apCenter(dart);
 assert.ok(p && containsPoint(dart, p), 'ponto ' + p);
});

test('polígono em qualquer sentido (horário ou anti-horário) dá o mesmo ponto', () => {
 const a = [[0, 0], [10, 0], [10, 6], [0, 6]];
 assert.deepEqual(apCenter(a), apCenter([...a].reverse()));
});

test('entrada degenerada devolve null', () => {
 assert.equal(apCenter(null), null);
 assert.equal(apCenter([[0, 0], [1, 1]]), null);
 assert.equal(apCenter([[0, 0], [5, 5], [10, 10]]), null);
});
