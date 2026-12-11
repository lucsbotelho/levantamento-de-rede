import test from 'node:test';
import assert from 'node:assert/strict';
import { completedNames, newlyCompleted, backupName } from '../src/backup.js';

const m = metres => ({metres, method: 'trena'});
const FULL = {ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1)};
const {doorHeight, ...ALMOST} = FULL;
const project = (...rooms) => ({version: 1, rooms});

test('só conta o ambiente com todas as cotas registradas', () => {
 const p = project({name: 'A', measurements: FULL}, {name: 'B', measurements: ALMOST}, {name: 'C', measurements: {}});
 assert.deepEqual(completedNames(p), ['A']);
});

test('detecta apenas o ambiente que acabou de ficar completo', () => {
 const before = new Set(['A']);
 const p = project({name: 'A', measurements: FULL}, {name: 'B', measurements: FULL});
 assert.deepEqual(newlyCompleted(before, p), ['B']);
 assert.deepEqual(newlyCompleted(new Set(['A', 'B']), p), []);
});

test('cota registrada mas a revisar já conta como completa (a revisão é do Checklist)', () => {
 const p = project({name: 'A', measurements: {...FULL, door: {metres: 9, method: 'trena', review: true}}});
 assert.deepEqual(completedNames(p), ['A']);
});

test('nome do arquivo tem data e hora locais com zeros à esquerda', () => {
 assert.equal(backupName(new Date(2026, 0, 5, 9, 7)), 'Rede-projeto-2026-01-05-0907.json');
 assert.equal(backupName(new Date(2026, 11, 10, 14, 30)), 'Rede-projeto-2026-12-10-1430.json');
});
