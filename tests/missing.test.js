import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { roomBlocker, floorBlockers, MODEL_KEYS } from '../src/missing.js';

const m = metres => ({ metres, method: 'trena' });
const FULL = { ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1) };
const first = n => Object.fromEntries(Object.entries(FULL).slice(0, n));
const room = (name, measurements = {}) => ({ name, measurements });
const done = name => room(name, { ...FULL });
const corridor = (rooms, extra = {}) => ({ width: 2.4, height: 2.7, rooms, ...extra });
const entry = (r, at = 1, side = -1) => ({ room: r, side, at });
const kinds = list => list.map(item => item.kind);

test('ambiente vazio: a primeira cota que falta é a parede A → B', () => {
 const b = roomBlocker(room('Sala'));
 assert.equal(b.kind, 'missing');
 assert.equal(b.key, 'ab');
 assert.equal(b.index, 0);
 assert.equal(b.action, 'Medir: Parede A → B');
 assert.match(b.text, /Falta medir/);
});

test('contorno completo sem porta: falta a largura da porta (a posição é opcional)', () => {
 const b = roomBlocker(room('Sala', first(5)));
 assert.deepEqual([b.kind, b.key, b.index], ['missing', 'door', 6]);
});

test('sem a posição da porta e sem a diagonal: nada impede (porta no meio, diagonal calculada)', () => {
 const { offset, ac, ...rest } = FULL;
 assert.equal(roomBlocker(room('Sala', rest)), null);
});

test('paredes opostas diferentes sem diagonal: falta a diagonal', () => {
 const { ac, ...rest } = FULL;
 const b = roomBlocker(room('Sala', { ...rest, cd: m(4.5) }));
 assert.deepEqual([b.kind, b.key], ['missing', 'ac']);
});

test('sem altura do forro: aponta a altura do forro', () => {
 const { height, ...rest } = FULL;
 const b = roomBlocker(room('Sala', rest));
 assert.deepEqual([b.kind, b.key], ['missing', 'height']);
});

test('tudo completo e consistente: nada impede', () => {
 assert.equal(roomBlocker(done('Sala')), null);
});

test('porta além da parede: revisar a largura da porta', () => {
 const b = roomBlocker(room('Sala', { ...FULL, door: m(4) }));
 assert.deepEqual([b.kind, b.key], ['review', 'door']);
 assert.equal(b.action, 'Revisar: Largura da porta');
 assert.match(b.text, /passa da parede/);
});

test('porta mais alta que o forro: revisar', () => {
 const b = roomBlocker(room('Sala', { ...FULL, doorHeight: m(3) }));
 assert.equal(b.kind, 'review');
 assert.equal(b.key, 'doorHeight');
});

test('a tolerância do projeto decide o que é revisão', () => {
 const near = room('Sala', { ...FULL, door: m(3.55) }); // 0,5 + 3,55 = 4,05 m numa parede de 4 m
 assert.equal(roomBlocker(near, 0.02).kind, 'review');
 // dentro da tolerância o aviso de cota some, mas o desenho (que é estrito) ainda não encaixa: continua revisão
 const inside = room('Sala', { ...FULL, door: m(3.51) });
 assert.equal(roomBlocker(inside, 0.1).key, 'door');
});

test('geometria impossível: revisar o contorno', () => {
 const b = roomBlocker(room('Sala', { ...FULL, ac: m(9) }));
 assert.equal(b.kind, 'review');
 assert.ok(['ab', 'bc', 'cd', 'da', 'ac'].includes(b.key));
});

test('modelo 3D só exige contorno e forro', () => {
 const { door, offset, doorHeight, ...rest } = FULL;
 assert.equal(roomBlocker(room('Sala', rest), 0.02, MODEL_KEYS), null);
 const { height, ...noHeight } = rest;
 assert.equal(roomBlocker(room('Sala', noHeight), 0.02, MODEL_KEYS).key, 'height');
});

test('floorBlockers: corredor vazio ou ausente', () => {
 const p = { version: 1, rooms: [done('A')] };
 assert.deepEqual(kinds(floorBlockers(p, corridor([]))), ['corridor-empty']);
 assert.deepEqual(kinds(floorBlockers(p, undefined)), ['corridor-empty']);
});

test('floorBlockers: posição da porta nula, com o nome do ambiente', () => {
 const p = { version: 1, rooms: [done('Sala 1')] };
 const list = floorBlockers(p, corridor([entry(0, null)]));
 assert.deepEqual(kinds(list), ['door-position']);
 assert.equal(list[0].entry, 0);
 assert.match(list[0].text, /^Sala 1: /);
});

test('floorBlockers: ambiente sem medidas', () => {
 const p = { version: 1, rooms: [done('A'), room('Laboratório')] };
 const list = floorBlockers(p, corridor([entry(0, 1), entry(1, 5)]));
 assert.deepEqual(kinds(list), ['room-measure']);
 assert.equal(list[0].room, 1);
 assert.equal(list[0].key, 'ab');
 assert.match(list[0].text, /Laboratório/);
});

test('floorBlockers: largura e altura do corredor ausentes', () => {
 const p = { version: 1, rooms: [done('A')] };
 const list = floorBlockers(p, corridor([entry(0)], { width: null, height: null }));
 assert.deepEqual(kinds(list), ['corridor-width', 'corridor-height']);
});

test('floorBlockers: tudo certo devolve lista vazia', () => {
 const p = { version: 1, rooms: [done('A')] };
 assert.deepEqual(floorBlockers(p, corridor([entry(0)])), []);
});

test('floorBlockers: sobreposição não é pendência', () => {
 const p = { version: 1, rooms: [done('A'), done('B')] };
 assert.deepEqual(floorBlockers(p, corridor([entry(0, 1), entry(1, 1.1)])), []);
});

test('floorBlockers: o ambiente de exemplo é ignorado', () => {
 const p = { version: 1, rooms: [done('A'), room('Exemplo')] };
 const c = corridor([entry(0), entry(1, null)]);
 assert.equal(floorBlockers(p, c).length, 2);
 assert.deepEqual(floorBlockers(p, c, 1), []);
});

test('nomes repetidos são distinguidos', () => {
 const p = { version: 1, rooms: [done('Sala'), room('Sala')] };
 const list = floorBlockers(p, corridor([entry(0), entry(1, 5)]));
 assert.match(list[0].text, /^Sala \(2\): /);
});

test('as funções não alteram o projeto', () => {
 const p = { version: 1, tolerance: 0.05, rooms: [done('A'), room('B', first(3))] };
 const c = corridor([entry(0, null), entry(1)], { width: null });
 const before = JSON.stringify([p, c]);
 roomBlocker(p.rooms[1], 0.05);
 roomBlocker(p.rooms[0], 0.05, MODEL_KEYS);
 floorBlockers(p, c, 0);
 assert.equal(JSON.stringify([p, c]), before);
});

test('o aviso do pavimento existe no HTML', () => {
 const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
 assert.match(html, /id="floor-note"/);
 assert.match(html, /id="corridor-add"/);
});

// O app.js não tem teste de DOM. Este guarda um defeito real do RF-13: roomModel tinha um auxiliar local
// chamado `project`, que escondia o projeto global; usar o global antes dele dava ReferenceError
// (zona morta temporal) e quebrava render() justamente quando faltava uma cota.
test('roomModel não declara variável local com o nome do projeto global', () => {
 const source = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
 const start = source.indexOf('function roomModel(');
 assert.ok(start >= 0, 'roomModel existe');
 const end = source.indexOf('\n}\n', start);
 const body = source.slice(start, end);
 assert.ok(body.includes('toleranceOf(project)'), 'usa o projeto global');
 assert.ok(!/\b(const|let|var|function)\s+project\b/.test(body), 'sem declaração local que esconda o projeto global');
});
