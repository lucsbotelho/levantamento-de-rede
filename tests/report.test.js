import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildReport, esc, roomLabels, reportName} from '../src/report.js';

const m = metres => ({metres, method: 'trena'});
const FULL = {ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1)};
const AP = {name: 'AP-01', frequency: 5.18, eirp: 23, target: -67, loss: 0, x: 0.5, y: 0.5};
const project = (rooms, extra = {}) => ({version: 1, rooms, ...extra});

test('esc neutraliza HTML', () => {
 assert.equal(esc('<img src=x onerror="a">&\''), '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;');
});

test('texto do usuário nunca vira marcação', () => {
 const html = buildReport(project([{name: '<script>alert(1)</script>', measurements: FULL, notes: '<b>x</b>'}]));
 assert.ok(!html.includes('<script>alert'));
 assert.ok(html.includes('&lt;script&gt;'));
 assert.ok(!html.includes('<b>x</b>'));
});

test('nomes repetidos ganham número, como no app', () => {
 assert.deepEqual(roomLabels([{name: 'A'}, {name: 'B'}, {name: 'A'}]), ['A (1)', 'B', 'A (2)']);
});

test('projeto vazio: documento completo, sem inventar APs nem grupos', () => {
 const html = buildReport(project([{name: 'Ambiente 1', measurements: {}}]));
 assert.match(html, /^<!DOCTYPE html>/);
 assert.ok(html.includes('Nenhum ponto de acesso'));
 assert.ok(html.includes('Nenhum grupo de uso'));
 assert.ok(html.includes('Nenhum corredor montado'));
 assert.ok(html.includes('0 de 9 cotas registradas'));
});

test('ambiente medido traz croqui, cotas e estado em texto', () => {
 const html = buildReport(project([{name: 'Quarto 01', measurements: FULL}]));
 assert.ok(html.includes('<svg'));
 assert.ok(html.includes('Quarto 01'));
 assert.ok(html.includes('9 de 9 cotas registradas'));
 assert.ok(!/validad/i.test(html.replace('não que foi conferida', '')));
});

test('o ambiente de exemplo fica de fora', () => {
 const html = buildReport(project([{name: 'Real', measurements: FULL}, {name: 'Exemplo · sala', measurements: FULL}]), {ignoreRoomIndex: 1});
 assert.ok(html.includes('Real'));
 assert.ok(!html.includes('Exemplo'));
});

test('AP: alcance aparece como estimativa teórica', () => {
 const html = buildReport(project([{name: 'Sala', measurements: FULL, ap: AP}]));
 assert.ok(html.includes('AP-01'));
 assert.ok(html.includes('5,18 GHz'));
 assert.ok(html.includes('estimativa, não uma medição'));
});

test('capacidade: totais e margem só com margem válida', () => {
 const groups = [{name: 'Enfermagem', count: 10, peak: 50, internet: 2, intranet: 1}];
 const sem = buildReport(project([{name: 'S', measurements: {}}], {capacity: groups}));
 assert.ok(sem.includes('Internet no pico') && sem.includes('10 Mb/s'));
 assert.ok(!sem.includes('com margem'));
 const com = buildReport(project([{name: 'S', measurements: {}}], {capacity: groups}), {margin: 25});
 assert.ok(com.includes('Internet com margem de 25%') && com.includes('12,5 Mb/s'));
});

test('corredor e distâncias; ambiente sem posição diz "Não informada"', () => {
 const html = buildReport(project([{name: 'A', measurements: FULL}, {name: 'B', measurements: FULL}], {
  corridors: [{name: 'Ala norte', width: 2, height: 2.8, rooms: [{room: 0, side: -1, at: 1.5}, {room: 1, side: 1, at: null}]}],
  distances: [{from: 0, to: 1, start: 'porta', end: 'porta', kind: 'reta', metres: 3.2}],
 }));
 assert.ok(html.includes('Ala norte') && html.includes('Não informada') && html.includes('3,2 m'));
});

test('autônomo: sem recurso externo', () => {
 const html = buildReport(project([{name: 'S', measurements: FULL, ap: AP}]));
 assert.ok(!/(src|href)=["']?https?:/i.test(html));
 assert.ok(!/<script/i.test(html));
});

test('reportName usa a data local', () => {
 assert.equal(reportName(new Date(2026, 11, 5, 9, 3)), 'Rede-relatorio-2026-12-05.html');
});

test('o botão existe no menu do projeto', () => {
 assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('id="report"'));
});

test('capacidade em palavras: APs por ambiente e link no relatório', () => {
 const p = project([{name: 'Internação', measurements: FULL, ap: AP}], {
  capacity: [{name: 'Pacientes', count: 100, peak: 50, internet: 2, intranet: 1, room: 0}],
  capacityPlan: {linkMbps: 50},
 });
 const html = buildReport(p, {margin: 0});
 assert.ok(html.includes('Internação precisa de pelo menos 2 APs'));
 assert.ok(html.includes('não comporta'));
 assert.ok(html.includes('"Pelo menos" é um piso'));
});
