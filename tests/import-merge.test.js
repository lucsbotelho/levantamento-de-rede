import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyIncoming, mergeRooms, conflictCount } from '../src/import-merge.js';

const m = metres => ({metres, method: 'trena'});
const room = (name, ab = 3) => ({name, measurements: {ab: m(ab)}});
const mine = [room('Quarto 1'), room('Quarto 2', 4)];

test('classifica iguais, conflitos e novos', () => {
 const kinds = classifyIncoming(mine, [room('Quarto 1'), room('Quarto 2', 5), room('Quarto 3')]).map(i => i.kind);
 assert.deepEqual(kinds, ['same', 'conflict', 'new']);
});

test('o nome é comparado sem diferença de maiúsculas ou espaços nas pontas', () => {
 assert.equal(conflictCount(mine, [room('  quarto 1 ', 9)]), 1);
});

test('arquivo idêntico não muda nada e não pergunta', () => {
 const r = mergeRooms(mine, [room('Quarto 1'), room('Quarto 2', 4)], 'merge');
 assert.equal(conflictCount(mine, [room('Quarto 1'), room('Quarto 2', 4)]), 0);
 assert.equal(r.rooms.length, 2);
 assert.deepEqual(r.map, [0, 1]);
 assert.equal(r.added, 0);
});

test('ignorar mantém o existente e acrescenta só o novo', () => {
 const r = mergeRooms(mine, [room('Quarto 2', 5), room('Quarto 3')], 'ignore');
 assert.equal(r.rooms[1].measurements.ab.metres, 4);
 assert.equal(r.rooms.length, 3);
 assert.deepEqual(r.map, [1, 2]);
 assert.equal(r.kept, 1);
});

test('substituir troca os dados na mesma posição', () => {
 const r = mergeRooms(mine, [room('Quarto 2', 5)], 'replace');
 assert.equal(r.rooms.length, 2);
 assert.equal(r.rooms[1].measurements.ab.metres, 5);
 assert.deepEqual(r.map, [1]);
 assert.equal(r.replaced, 1);
});

test('mesclar mantém os dois, renomeando o do arquivo sem repetir nome', () => {
 const r = mergeRooms([...mine, room('Quarto 2 (importado)')], [room('Quarto 2', 5)], 'merge');
 assert.equal(r.rooms.length, 4);
 assert.equal(r.rooms[3].name, 'Quarto 2 (importado 2)');
 assert.equal(r.renamed, 1);
 assert.deepEqual(r.map, [3]);
});

test('não altera os ambientes de entrada', () => {
 const before = JSON.stringify(mine);
 mergeRooms(mine, [room('Quarto 2', 5)], 'replace');
 mergeRooms(mine, [room('Quarto 2', 5)], 'merge');
 assert.equal(JSON.stringify(mine), before);
});
