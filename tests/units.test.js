import test from 'node:test';
import assert from 'node:assert/strict';
import {loadUnit, saveUnit, unitExample, unitHelp, unitLabel, readAs, UNIT_KEY, UNITS} from '../src/units.js';
import {parseMeasure, previewMeasurement, measureInRange, coordinateInRange, reviewEntry, sizeWarning, diagonalOf, doorOffset, diagonalNeeded, geometry, nextMeasurementStep, steps} from '../src/project.ts';
import {fieldRows} from '../src/field.js';

const m = metres => ({metres, method: 'trena'});
const box = {ab: m(4.14), bc: m(3.4), cd: m(4.14), da: m(3.4)};
const memory = () => { const data = new Map(); return {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v)}; };

test('número sem unidade vale a unidade escolhida; com unidade escrita, vale o que foi escrito', () => {
 assert.equal(parseMeasure('414', 'cm'), 4.14);
 assert.equal(parseMeasure('414'), 414, 'metros por padrão, como sempre');
 assert.equal(parseMeasure('4,14', 'cm'), 0.0414);
 assert.equal(parseMeasure('414 cm', 'm'), 4.14);
 assert.equal(parseMeasure('4,14 m', 'cm'), 4.14);
 assert.equal(parseMeasure('4m14', 'cm'), 4.14);
 assert.equal(parseMeasure('2,5', 'm'), 2.5);
 assert.equal(parseMeasure('abc', 'cm'), null);
 assert.equal(parseMeasure('', 'cm'), null);
});

test('a unidade vale em todas as leituras de comprimento', () => {
 assert.equal(previewMeasurement('240', 'height', 'cm'), 2.4);
 assert.equal(previewMeasurement('0', 'offset', 'cm'), 0);
 assert.equal(measureInRange('190', 0, 200, 'cm'), 1.9);
 assert.equal(measureInRange('190', 0, 200, 'm'), 190);
 assert.equal(coordinateInRange('-331,8', -200, 200, 'cm'), -3.318);
 assert.equal(coordinateInRange('1570', -200, 200, 'cm'), 15.7);
});

test('revisão: 414 em centímetros é 4,14 m e não gera aviso; em metros, avisa e cita a unidade escolhida', () => {
 const cm = reviewEntry('414', 'ab', {}, 0.02, 'cm');
 assert.equal(cm.metres, 4.14);
 assert.equal(cm.conflict, '');
 const metres = reviewEntry('414', 'ab', {}, 0.02, 'm');
 assert.match(metres.conflict, /unidade escolhida/);
 assert.match(metres.conflict, /mude a unidade para centímetros/);
 assert.match(reviewEntry('abc', 'ab', {}, 0.02, 'cm').problem, /325 ou 3,25 m/);
 assert.match(reviewEntry('abc', 'ab', {}, 0.02, 'm').problem, /3,25 ou 325 cm/);
 assert.match(sizeWarning('414 m', 'ab', 414, 'cm'), /414 m é muito/);
});

test('diagonal: calculada quando as paredes opostas são iguais; medida vale mais; irregular exige medir', () => {
 const d = diagonalOf(box);
 assert.equal(d.derived, true);
 assert.ok(Math.abs(d.metres - Math.hypot(4.14, 3.4)) < 1e-3);
 assert.deepEqual(diagonalOf({...box, ac: m(5.4)}), {metres: 5.4, derived: false});
 assert.equal(diagonalOf({...box, cd: m(4.3)}), null, 'diferença de 16 cm: não é retângulo');
 assert.ok(diagonalOf({...box, cd: m(4.17)}), 'até 5 cm de diferença ainda conta como retângulo');
 assert.equal(diagonalOf({ab: m(4), bc: m(3)}), null, 'faltam paredes');
 assert.equal(diagonalNeeded({...box, cd: m(4.3)}), true);
 assert.equal(diagonalNeeded(box), false);
 assert.equal(diagonalNeeded({ab: m(4)}), false, 'ainda faltam paredes: não é hora de pedir');
});

test('a geometria usa a diagonal calculada e fecha o contorno', () => {
 const points = geometry(box);
 assert.equal(points.length, 4);
 const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
 assert.ok(Math.abs(dist(points[0], points[1]) - 4.14) < 1e-6);
 assert.ok(Math.abs(dist(points[1], points[2]) - 3.4) < 1e-6);
 assert.equal(geometry({...box, cd: m(4.3)}), null, 'irregular sem diagonal: forma indefinida');
});

test('posição da porta: medida vale; sem ela, a porta fica no meio e isso é dito', () => {
 assert.deepEqual(doorOffset({...box, door: m(1.1), offset: m(0)}), {metres: 0, presumed: false});
 assert.deepEqual(doorOffset({...box, door: m(1.1)}), {metres: 1.52, presumed: true});
 assert.equal(doorOffset({...box}), null, 'sem largura da porta não há o que centralizar');
});

test('linhas do checklist: diagonal calculada e posição opcional não contam como pendentes', () => {
 const rows = fieldRows({name: 'Q', measurements: {...box, door: m(1.1), height: m(3), doorHeight: m(2.1)}}, 0.02);
 const by = key => rows[steps.findIndex(([k]) => k === key)];
 assert.equal(by('ac').status, 'Calculada');
 assert.equal(by('ac').counted, false);
 assert.equal(by('offset').status, 'Opcional');
 assert.equal(rows.filter(r => r.status === 'Pendente').length, 0);
 assert.equal(rows.filter(r => r.counted).length, 7);
 const irregular = fieldRows({name: 'Q', measurements: {...box, cd: m(4.5)}}, 0.02);
 assert.equal(irregular[steps.findIndex(([k]) => k === 'ac')].status, 'Pendente');
});

test('próxima cota pula o que é opcional ou calculado', () => {
 assert.equal(steps[nextMeasurementStep(box)][0], 'door');
 assert.equal(steps[nextMeasurementStep({...box, cd: m(4.5)})][0], 'ac');
});

test('unidade salva neste aparelho: padrão metros; valor inválido ou armazenamento quebrado não derrubam', () => {
 const s = memory();
 assert.equal(loadUnit(s), 'm');
 assert.equal(saveUnit(s, 'cm'), true);
 assert.equal(loadUnit(s), 'cm');
 assert.equal(saveUnit(s, 'km'), false);
 s.setItem(UNIT_KEY, 'lixo');
 assert.equal(loadUnit(s), 'm');
 assert.equal(loadUnit({getItem() { throw new Error('bloqueado'); }}), 'm');
 assert.equal(saveUnit({setItem() { throw new Error('cheio'); }}, 'cm'), false);
 assert.equal(loadUnit(undefined), 'm');
 assert.deepEqual(UNITS.map(u => u[0]), ['m', 'cm']);
});

test('textos de ajuda acompanham a unidade', () => {
 assert.match(unitExample('cm'), /^Ex\. 325/);
 assert.match(unitExample('m'), /^Ex\. 3,25/);
 assert.match(unitHelp('cm'), /vale centímetros/);
 assert.match(unitHelp('m'), /vale metros/);
 assert.equal(unitLabel('cm'), 'Medida em centímetros');
 assert.equal(readAs(4.14), '4,14 m (414 cm)');
});

test('armazenamento indisponível (null): carregar dá metros e salvar avisa em vez de quebrar', () => {
 assert.equal(loadUnit(null), 'm');
 assert.equal(saveUnit(null, 'cm'), false);
});
