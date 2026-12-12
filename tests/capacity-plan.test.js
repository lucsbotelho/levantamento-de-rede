import test from 'node:test';
import assert from 'node:assert/strict';
import {capacityReport, apsNeeded, groupDemand, planOf, DEFAULT_PLAN} from '../src/capacity-plan.js';
import {mergeCapacity, capacityKey} from '../src/capacity.js';
import {valid, withoutRoom, validCapacityPlan} from '../src/project.ts';

const AP = {name: 'AP-01', frequency: 5.18, eirp: 23, target: -67, loss: 0, x: 0.5, y: 0.5};
const room = (name, extra = {}) => ({name, measurements: {}, ...extra});
const group = (name, count, extra = {}) => ({name, count, peak: 50, internet: 2, intranet: 1, ...extra});
const base = (rooms, capacity, extra = {}) => ({version: 1, rooms, capacity, ...extra});

test('demanda do grupo: dispositivos no pico arredondados para cima', () => {
 assert.deepEqual(groupDemand(group('A', 11)), {active: 6, wan: 12, lan: 6});
});

test('APs pedidos: vale o maior entre dispositivos e tráfego; nunca zero com demanda', () => {
 const plan = {clientsPerAp: 25, apMbps: 200, linkMbps: null};
 assert.equal(apsNeeded({active: 0, wan: 0, lan: 0}, plan), 0);
 assert.equal(apsNeeded({active: 1, wan: 2, lan: 1}, plan), 1);
 assert.equal(apsNeeded({active: 51, wan: 10, lan: 10}, plan), 3, 'por dispositivos');
 assert.equal(apsNeeded({active: 10, wan: 300, lan: 150}, plan), 3, 'por tráfego: 450 / 200');
});

test('"precisa de pelo menos 2 APs" e quantos faltam', () => {
 const p = base([room('Internação', {ap: AP})], [group('Pacientes', 100, {room: 0})]);
 const r = capacityReport(p, {labels: ['Internação']});
 assert.equal(r.rooms.length, 1);
 assert.equal(r.rooms[0].needed, 2);
 assert.equal(r.rooms[0].verdict, 'short');
 assert.match(r.rooms[0].text, /Internação precisa de pelo menos 2 APs para 50 dispositivos no pico\. Há 1 AP cadastrado: faltam 1 AP\./);
});

test('ambiente sem AP e ambiente em que o AP basta', () => {
 const r = capacityReport(base([room('A'), room('B', {ap: AP})], [group('G1', 10, {room: 0}), group('G2', 10, {room: 1})]));
 assert.equal(r.rooms[0].verdict, 'noap');
 assert.match(r.rooms[0].text, /Não há AP cadastrado/);
 assert.equal(r.rooms[1].verdict, 'ok');
 assert.match(r.rooms[1].text, /basta pela estimativa/);
 assert.equal(r.needed, 2);
 assert.equal(r.have, 1);
});

test('vários grupos no mesmo ambiente somam', () => {
 const r = capacityReport(base([room('A', {ap: AP})], [group('G1', 40, {room: 0}), group('G2', 40, {room: 0})]));
 assert.equal(r.rooms[0].groups, 2);
 assert.equal(r.rooms[0].active, 40);
});

test('grupo sem ambiente fica fora da conta por ambiente mas entra na do link', () => {
 const p = base([room('A', {ap: AP})], [group('Solto', 10), group('G', 10, {room: 0})], {capacityPlan: {linkMbps: 100}});
 const r = capacityReport(p);
 assert.equal(r.rooms.length, 1);
 assert.equal(r.unlinked.groups, 1);
 assert.equal(r.link.wanWithMargin, 20, 'dois grupos de 5 ativos × 2 Mb/s');
});

test('o ambiente de exemplo não entra', () => {
 const r = capacityReport(base([room('Real', {ap: AP}), room('Exemplo')], [group('G', 10, {room: 1})]), {ignoreRoomIndex: 1});
 assert.equal(r.rooms.length, 0);
 assert.equal(r.unlinked.groups, 1);
});

test('link: comporta, não comporta e desconhecido', () => {
 const groups = [group('G', 100)]; // 50 ativos × 2 = 100 Mb/s
 const at = linkMbps => capacityReport(base([room('A')], groups, {capacityPlan: {linkMbps}}), {margin: 25}).link;
 assert.equal(at(200).verdict, 'fits');
 assert.match(at(200).text, /comporta a demanda de 125 Mb\/s \(com margem de 25%\)/);
 assert.equal(at(100).verdict, 'exceeds');
 assert.match(at(100).text, /não comporta .* faltam 25 Mb\/s/);
 assert.equal(capacityReport(base([room('A')], groups)).link.verdict, 'unknown');
 assert.equal(capacityReport(base([room('A')], [])).link.verdict, 'unknown');
});

test('margem inválida não é aplicada nem afirmada', () => {
 const link = capacityReport(base([room('A')], [group('G', 100)], {capacityPlan: {linkMbps: 100}}), {margin: NaN}).link;
 assert.equal(link.verdict, 'fits');
 assert.ok(!/margem/.test(link.text));
});

test('premissas: padrão e personalizadas', () => {
 assert.deepEqual(planOf({}), DEFAULT_PLAN);
 assert.equal(planOf({capacityPlan: {clientsPerAp: 10}}).apMbps, DEFAULT_PLAN.apMbps);
 const r = capacityReport(base([room('A', {ap: AP})], [group('G', 40, {room: 0})], {capacityPlan: {clientsPerAp: 10}}));
 assert.equal(r.rooms[0].needed, 2, '20 ativos / 10 por AP');
});

// --- modelo ---
test('projeto: room do grupo e capacityPlan são validados', () => {
 const ok = base([room('A'), room('B')], [group('G', 1, {room: 1})], {capacityPlan: {clientsPerAp: 30, apMbps: 300, linkMbps: null}});
 assert.equal(valid(ok), true);
 assert.equal(valid(base([room('A')], [group('G', 1, {room: 1})])), false, 'índice fora');
 assert.equal(valid(base([room('A')], [group('G', 1, {room: -1})])), false);
 assert.equal(valid(base([room('A')], [group('G', 1, {room: 0.5})])), false);
 assert.equal(valid(base([room('A')], [group('G', 1)], {capacityPlan: {clientsPerAp: 0}})), false);
 assert.equal(valid(base([room('A')], [group('G', 1)], {capacityPlan: {clientsPerAp: 2.5}})), false);
 assert.equal(valid(base([room('A')], [group('G', 1)], {capacityPlan: {linkMbps: -3}})), false);
 assert.equal(validCapacityPlan([]), false);
 assert.equal(validCapacityPlan({}), true);
});

test('formato antigo (sem room nem plano) segue válido e com version 1', () => {
 const old = base([room('A')], [group('G', 1)]);
 assert.equal(valid(old), true);
 assert.equal(old.version, 1);
});

test('excluir ambiente: o grupo fica, desvinculado ou com o índice deslocado', () => {
 const p = base([room('A'), room('B'), room('C')], [group('GA', 1, {room: 0}), group('GB', 1, {room: 1}), group('GC', 1, {room: 2}), group('Solto', 1)]);
 const next = withoutRoom(p, 1);
 assert.equal(next.capacity.length, 4);
 assert.equal(next.capacity[0].room, 0);
 assert.ok(!('room' in next.capacity[1]), 'GB perdeu o vínculo');
 assert.equal(next.capacity[2].room, 1, 'GC desloca');
 assert.ok(!('room' in next.capacity[3]));
 assert.equal(valid(next), true);
 assert.equal(p.capacity[1].room, 1, 'não muta o original');
});

test('importar: o vínculo segue o ambiente para o novo índice e não duplica', () => {
 const existing = [group('Já', 5, {room: 0})];
 const incoming = [group('Novo', 5, {room: 0}), group('Já', 5, {room: 2}), group('Sem', 5)];
 const out = mergeCapacity(existing, incoming, [3, 4, 0]);
 assert.equal(out.length, 3);
 assert.equal(out[1].name, 'Novo');
 assert.equal(out[1].room, 3);
 assert.equal(out[2].name, 'Sem');
 assert.equal(existing.length, 1);
 assert.equal(mergeCapacity(out, incoming, [3, 4, 0]).length, 3, 'idempotente');
});

test('importar: vínculo sem correspondência é descartado, grupo fica', () => {
 const out = mergeCapacity([], [group('G', 1, {room: 9})], [0]);
 assert.equal(out.length, 1);
 assert.ok(!('room' in out[0]));
});

test('chave do grupo distingue o mesmo perfil em ambientes diferentes', () => {
 assert.notEqual(capacityKey(group('G', 1, {room: 0})), capacityKey(group('G', 1, {room: 1})));
 assert.equal(capacityKey(group('G', 1)), capacityKey(group('G', 1)));
});

test('frase dos grupos soltos concorda em número', () => {
 const one = capacityReport(base([room('A')], [group('G', 1)])).unlinked.text;
 const two = capacityReport(base([room('A')], [group('G', 1), group('H', 1)])).unlinked.text;
 assert.match(one, /^1 grupo não está ligado .* fica fora .* entra na do link\.$/);
 assert.match(two, /^2 grupos não estão ligados .* ficam fora .* entram na do link\.$/);
 assert.ok(!/\(s\)/.test(one + two));
});
