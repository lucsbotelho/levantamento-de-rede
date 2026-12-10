import test from 'node:test';
import assert from 'node:assert/strict';
import { roomSummary, summaryText, nextRoomToMeasure } from '../src/room-done.js';

const m = metres => ({ metres, method: 'trena' });
const FULL = { ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1) };
const first = n => Object.fromEntries(Object.entries(FULL).slice(0, n));
const room = (name, measurements = {}) => ({ name, measurements });
const project = (...rooms) => ({ version: 1, rooms });

test('resumo: tudo registrado', () => {
 const s = roomSummary(room('A', FULL));
 assert.deepEqual(s, { registered: 9, total: 9, pending: 0, review: 0 });
 assert.equal(summaryText(s), '9 de 9 cotas registradas.');
});

test('resumo: cota a revisar conta em review e o texto avisa', () => {
 const s = roomSummary(room('A', { ...FULL, ac: m(9) }));
 assert.equal(s.registered, 9);
 assert.ok(s.review >= 1);
 assert.equal(s.pending, 0);
 assert.match(summaryText(s), /a revisar.*Checklist do Início/);
 assert.doesNotMatch(summaryText(s), /valid|sucesso/i);
});

test('resumo: cotas pendentes', () => {
 const s = roomSummary(room('A', first(7)));
 assert.deepEqual(s, { registered: 7, total: 9, pending: 2, review: 0 });
 assert.match(summaryText(s), /7 de 9.*2 cotas pendentes.*Checklist/);
});

test('próximo: outro ambiente pendente depois do atual, na primeira cota pendente', () => {
 const p = project(room('A', FULL), room('B', first(3)), room('C', { ...FULL, bc: null }));
 assert.deepEqual(nextRoomToMeasure(p, 0), { kind: 'existing', room: 1, step: 3 });
 assert.deepEqual(nextRoomToMeasure(p, 1), { kind: 'existing', room: 2, step: 1 });
});

test('próximo: só existe pendente antes do atual', () => {
 const p = project(room('A', first(2)), room('B', FULL));
 assert.deepEqual(nextRoomToMeasure(p, 1), { kind: 'existing', room: 0, step: 2 });
});

test('próximo: nenhum pendente cria um novo; o atual nunca volta', () => {
 assert.deepEqual(nextRoomToMeasure(project(room('A', FULL), room('B', FULL)), 0), { kind: 'new' });
 assert.deepEqual(nextRoomToMeasure(project(room('A', first(2))), 0), { kind: 'new' });
});

test('próximo: ambiente de exemplo é ignorado', () => {
 const p = project(room('A', FULL), room('Exemplo', {}));
 assert.deepEqual(nextRoomToMeasure(p, 0, 1), { kind: 'new' });
 assert.deepEqual(nextRoomToMeasure(p, 0), { kind: 'existing', room: 1, step: 0 });
});
