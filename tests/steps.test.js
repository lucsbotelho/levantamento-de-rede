import test from 'node:test';
import assert from 'node:assert/strict';
import { stepStatus } from '../src/steps.js';

const m = metres => ({ metres, method: 'trena' });
const FULL = { ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1) };
const room = (name, measurements = {}, extra = {}) => ({ name, measurements, ...extra });
const project = (rooms, extra = {}) => ({ version: 1, rooms, ...extra });
const by = (list, area) => list.find(s => s.area === area);

test('projeto vazio: as quatro etapas, na ordem, todas pendentes', () => {
 const list = stepStatus(project([room('Ambiente 1')]));
 assert.deepEqual(list.map(s => s.area), ['rooms', 'floor', 'wifi', 'capacity']);
 assert.deepEqual(list.map(s => s.label), ['Medir', 'Pavimento', 'Wi-Fi', 'Capacidade']);
 assert.ok(list.every(s => s.state === 'pending'));
 assert.equal(by(list, 'rooms').detail, '0 de 1 ambientes');
});

test('tudo medido, sem corredor: Medir concluída e Pavimento pendente', () => {
 const list = stepStatus(project([room('A', FULL), room('B', FULL)]));
 assert.equal(by(list, 'rooms').state, 'done');
 assert.equal(by(list, 'floor').state, 'pending');
});

test('tudo medido e posicionado: Pavimento concluído', () => {
 const corridors = [{ width: 1.2, height: 2.6, rooms: [{ room: 0, side: -1, at: 1 }, { room: 1, side: 1, at: 2 }] }];
 assert.equal(by(stepStatus(project([room('A', FULL), room('B', FULL)], { corridors })), 'floor').state, 'done');
});

test('ambiente no corredor sem posição (at null) não conta', () => {
 const corridors = [{ width: 1.2, height: 2.6, rooms: [{ room: 0, side: -1, at: 1 }, { room: 1, side: 1, at: null }] }];
 const floor = by(stepStatus(project([room('A', FULL), room('B', FULL)], { corridors })), 'floor');
 assert.equal(floor.state, 'pending');
 assert.equal(floor.detail, '1 de 2 no corredor');
});

test('cota a revisar: Medir pede revisão, mesmo com cota pendente', () => {
 const bad = { ...FULL, door: m(9) }; // porta maior que a parede
 const s = by(stepStatus(project([room('A', bad)])), 'rooms');
 assert.equal(s.state, 'review');
 assert.match(s.detail, /a revisar/);
 assert.equal(by(stepStatus(project([room('A', { ...bad, bc: null })])), 'rooms').state, 'review');
});

test('Medir com parte dos ambientes: pendente com "x de y ambientes"', () => {
 const s = by(stepStatus(project([room('A', FULL), room('B', { ab: m(4) }), room('C')])), 'rooms');
 assert.equal(s.state, 'pending');
 assert.equal(s.detail, '1 de 3 ambientes');
});

test('AP em algum ambiente: Wi-Fi concluída', () => {
 const ap = { x: 1, y: 1 };
 assert.equal(by(stepStatus(project([room('A'), room('B', {}, { ap })])), 'wifi').state, 'done');
 assert.equal(by(stepStatus(project([room('A')])), 'wifi').state, 'pending');
});

test('capacidade presente: Capacidade concluída; lista vazia não conta', () => {
 const item = { name: 'G', count: 1, peak: 50, internet: 1, intranet: 1 };
 assert.equal(by(stepStatus(project([room('A')], { capacity: [item] })), 'capacity').state, 'done');
 assert.equal(by(stepStatus(project([room('A')], { capacity: [] })), 'capacity').state, 'pending');
});

test('o ambiente de exemplo é ignorado em todas as etapas', () => {
 const corridors = [{ width: 1.2, height: 2.6, rooms: [{ room: 0, side: -1, at: 1 }] }];
 const ap = { x: 1, y: 1 };
 const p = project([room('A', FULL), room('Exemplo', FULL, { ap })], { corridors });
 const list = stepStatus(p, 1);
 assert.equal(by(list, 'rooms').detail, '1 de 1 ambientes');
 assert.equal(by(list, 'floor').state, 'done');
 assert.equal(by(list, 'wifi').state, 'pending');
 assert.equal(by(stepStatus(p), 'floor').state, 'pending');
});
