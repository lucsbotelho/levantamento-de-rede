import test from 'node:test';
import assert from 'node:assert/strict';
import { nextAction } from '../src/home.js';
import { steps } from '../src/project.ts';

const m = metres => ({ metres, method: 'trena' });
const FULL = { ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1) };
const first = n => Object.fromEntries(Object.entries(FULL).slice(0, n));
const room = (name, measurements = {}) => ({ name, measurements });
const project = (...rooms) => ({ version: 1, rooms });

test('projeto sem nenhuma cota: começar a medir o primeiro ambiente', () => {
 const a = nextAction(project(room('Ambiente 1')));
 assert.equal(a.kind, 'start');
 assert.equal(a.room, 0);
 assert.match(a.label, /Ambiente 1/);
 assert.deepEqual(a.progress, { registered: 0, total: 9, roomsDone: 0, roomsTotal: 1 });
});

test('ambiente com 4 de 9 cotas: continuar na cota 5', () => {
 const a = nextAction(project(room('Quarto 02', first(4))));
 assert.equal(a.kind, 'measure');
 assert.equal(a.step, 4);
 assert.equal(a.label, 'Continuar: medir Quarto 02, cota 5 de 9');
 assert.match(a.description, /Diagonal A → C/);
 assert.equal(a.progress.registered, 4);
});

test('cota pendente fora de ordem: aponta a primeira pendente', () => {
 const a = nextAction(project(room('Sala', { ...first(9), bc: null })));
 assert.equal(a.step, 1);
 assert.match(a.label, /cota 2 de 9/);
});

test('cota a revisar, sem pendências: pede revisão e diz o motivo', () => {
 const a = nextAction(project(room('Sala', { ...FULL, ac: m(10) })));
 assert.equal(a.kind, 'review');
 assert.equal(a.room, 0);
 assert.match(a.label, /Revisar: Sala/);
 assert.ok(a.description.length > 0);
 assert.equal(a.progress.roomsDone, 0);
});

test('tudo medido: ir para o pavimento', () => {
 const a = nextAction(project(room('A', FULL), room('B', FULL)));
 assert.equal(a.kind, 'floor');
 assert.equal(a.area, 'floor');
 assert.deepEqual(a.progress, { registered: 18, total: 18, roomsDone: 2, roomsTotal: 2 });
});

test('vários ambientes: escolhe o mais adiantado, não o primeiro', () => {
 const a = nextAction(project(room('A'), room('B', first(2)), room('C', first(6)), room('D', FULL)));
 assert.equal(a.room, 2);
 assert.equal(a.step, 6);
 assert.equal(a.progress.registered, 17);
 assert.equal(a.progress.roomsDone, 1);
});

test('ambiente da medição pausada tem prioridade', () => {
 const p = project(room('A', first(6)), room('B', first(2)));
 assert.equal(nextAction(p, { room: 1, step: 2 }).room, 1);
 assert.equal(nextAction(p, { room: 0, step: 6 }).room, 0);
});

test('pendência vem antes de revisão, mesmo em outro ambiente', () => {
 const a = nextAction(project(room('A', { ...FULL, ac: m(10) }), room('B', first(1))));
 assert.equal(a.kind, 'measure');
 assert.equal(a.room, 1);
});

test('ambiente ignorado (exemplo) não conta no progresso nem é escolhido', () => {
 const a = nextAction(project(room('A', first(3)), room('Exemplo', FULL)), null, 1);
 assert.equal(a.room, 0);
 assert.deepEqual(a.progress, { registered: 3, total: 9, roomsDone: 0, roomsTotal: 1 });
});

test('a ação sempre aponta para uma cota existente', () => {
 for (const a of [nextAction(project(room('A'))), nextAction(project(room('A', first(4)))), nextAction(project(room('A', { ...FULL, ac: m(10) })))]) {
  assert.ok(a.step >= 0 && a.step < steps.length);
 }
});
