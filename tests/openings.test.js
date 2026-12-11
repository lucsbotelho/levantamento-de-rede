import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { valid, validOpening, openingError, parseProject, serializeProject, MAX_OPENINGS, DEFAULT_TOLERANCE } from '../src/project.ts';
import { classifyIncoming } from '../src/import-merge.js';

const m = metres => ({metres, method: 'trena'});
const MEAS = {ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1)};
const open = (wall, offset, width, height = 2.1) => ({wall, offset: m(offset), width: m(width), height: m(height)});
const err = (openings, index = 0, measurements = MEAS, tol) => openingError(measurements, openings, index, tol);

test('abertura válida: cabe na parede e no pé-direito', () => {
 assert.equal(err([open('bc', 0.5, 1)]), '');
 assert.ok(validOpening(open('da', 0, 0.8)));
});

test('forma inválida: parede desconhecida, largura zero, posição negativa, sem altura', () => {
 assert.ok(!validOpening({...open('bc', 1, 1), wall: 'xx'}));
 assert.ok(!validOpening(open('bc', 1, 0)));
 assert.ok(!validOpening(open('bc', -0.1, 1)));
 assert.ok(!validOpening({wall: 'bc', offset: m(1), width: m(1)}));
 assert.ok(!validOpening({...open('bc', 1, 1), width: {metres: 1, method: 'laser'}}));
 assert.ok(!validOpening(null));
 assert.ok(validOpening(open('bc', 0, 1)), 'posição zero é válida (encostada no canto)');
});

test('largura passando do fim da parede: dentro, no limite e fora da tolerância', () => {
 // parede B–C = 3 m
 assert.equal(err([open('bc', 2, 1)]), '', 'termina exatamente na parede');
 assert.equal(err([open('bc', 2, 1.02)]), '', '2 cm além: dentro da tolerância');
 assert.match(err([open('bc', 2, 1.03)]), /passa do fim da Parede B → C/);
 assert.equal(err([open('bc', 2, 1.05)], 0, MEAS, 0.05), '', 'tolerância maior aceita');
 assert.match(err([open('bc', 2, 1.2)]), /máximo para a largura aqui é 1 m/);
});

test('altura acima do pé-direito: mesma regra e mesma tolerância da porta do corredor', () => {
 assert.equal(err([open('bc', 0, 1, 2.6)]), '');
 assert.equal(err([open('bc', 0, 1, 2.62)]), '');
 assert.match(err([open('bc', 0, 1, 2.63)]), /pé-direito/);
});

test('sobreposição na mesma parede, com tolerância nas bordas que se encostam', () => {
 const a = open('cd', 0.5, 1), touching = open('cd', 1.5, 1), overlapping = open('cd', 1.4, 1);
 assert.equal(err([a, touching], 1), '', 'bordas coladas não são sobreposição');
 assert.equal(err([a, open('cd', 1.49, 1)], 1), '', '1 cm de invasão: dentro da tolerância');
 assert.match(err([a, overlapping], 1), /se sobrepõe a outra abertura na Parede C → D/);
 assert.match(err([a, overlapping], 0), /se sobrepõe/, 'a regra vale dos dois lados');
});

test('em paredes diferentes não há sobreposição', () => {
 assert.equal(err([open('bc', 0.5, 1), open('cd', 0.5, 1)], 1), '');
});

test('a porta do corredor (parede A–B) também conta na sobreposição', () => {
 // porta do corredor ocupa 0,5 a 1,4 m da parede A–B
 assert.match(err([open('ab', 1, 1)]), /se sobrepõe a a porta do corredor na Parede A → B/);
 assert.equal(err([open('ab', 1.4, 1)]), '', 'logo depois da porta');
 assert.equal(err([open('ab', 1, 1)], 0, {...MEAS, offset: undefined, door: undefined}), '', 'sem a porta medida não há com o que conflitar');
});

test('o que ainda não foi medido não gera erro; abertura incompleta gera', () => {
 assert.equal(err([open('bc', 2, 5)], 0, {height: MEAS.height}), '', 'parede B–C ainda não medida');
 assert.equal(err([open('bc', 0, 1, 9)], 0, {bc: MEAS.bc}), '', 'pé-direito ainda não medido');
 assert.match(err([{wall: 'bc'}]), /incompleta/);
});

test('projeto com aberturas é válido; formas ruins e excesso são recusados', () => {
 const project = extra => ({version: 1, rooms: [{name: 'A', measurements: MEAS, ...extra}]});
 assert.ok(valid(project({openings: [open('bc', 0.5, 1)]})));
 assert.ok(valid(project({openings: []})));
 assert.ok(valid(project({})), 'sem o campo continua válido');
 assert.ok(!valid(project({openings: [{...open('bc', 0.5, 1), wall: 'zz'}]})));
 assert.ok(!valid(project({openings: 'x'})));
 assert.ok(valid(project({openings: Array.from({length: MAX_OPENINGS}, (_, i) => open('bc', 0, 0.1 + i * 0.01))})));
 assert.ok(!valid(project({openings: Array.from({length: MAX_OPENINGS + 1}, () => open('bc', 0, 1))})));
});

test('exportar e importar preserva as aberturas, e o formato segue version 1', () => {
 const original = {version: 1, rooms: [{name: 'A', measurements: MEAS, openings: [open('bc', 0.5, 1), open('da', 1, 0.9, 2)]}]};
 const text = serializeProject(original);
 assert.equal(JSON.parse(text).version, 1);
 assert.deepEqual(parseProject(text).rooms[0].openings, original.rooms[0].openings);
});

test('todos os demos continuam válidos (sem o campo novo)', () => {
 for (const dir of ['demos', 'docs/demos']) {
  for (const file of readdirSync(dir).filter(f => f.endsWith('.json'))) {
   const parsed = JSON.parse(readFileSync(dir + '/' + file, 'utf8'));
   if (parsed.version === 1 && Array.isArray(parsed.rooms)) assert.ok(valid(parsed), dir + '/' + file);
  }
 }
});

test('importação: aberturas diferentes tornam o ambiente diferente (não é "igual" em silêncio)', () => {
 const base = {name: 'A', measurements: MEAS};
 const withOpening = {...base, openings: [open('bc', 0.5, 1)]};
 assert.equal(classifyIncoming([base], [withOpening])[0].kind, 'conflict');
 assert.equal(classifyIncoming([withOpening], [{...withOpening}])[0].kind, 'same');
 assert.equal(classifyIncoming([base], [{...base, openings: []}])[0].kind, 'same', 'lista vazia equivale a sem aberturas');
});

test('a tolerância padrão é a de 2 cm usada acima', () => {
 assert.equal(DEFAULT_TOLERANCE, 0.02);
});

import { openingRows, buildOpening, withOpenings, canAddOpening, wallLabel } from '../src/openings.js';
import { fieldCSV } from '../src/field.js';

test('openingRows: nome, estado e problema de cada abertura', () => {
 const room = {name: 'A', measurements: MEAS, openings: [open('bc', 0.5, 1), open('bc', 1, 1)]};
 const rows = openingRows(room);
 assert.equal(rows[0].label, 'Abertura 1 · Parede B → C');
 assert.equal(rows[0].status, 'Revisar', 'a primeira também sobrepõe a segunda');
 assert.match(rows[1].issue, /se sobrepõe/);
 assert.deepEqual(openingRows({name: 'A', measurements: MEAS}), []);
 assert.equal(wallLabel('da'), 'Parede D → A');
});

test('buildOpening: converte, recusa texto não lido e valores impossíveis', () => {
 assert.equal(buildOpening({wall: 'bc', offset: 0.5, width: 1, height: 2.1}).opening.width.metres, 1);
 assert.match(buildOpening({wall: 'bc', offset: null, width: 1, height: 2}).problem, /Informe/);
 assert.match(buildOpening({wall: 'bc', offset: 0, width: 0, height: 2}).problem, /maiores que zero/);
});

test('withOpenings não altera o original e apaga o campo quando a lista fica vazia', () => {
 const room = {name: 'A', measurements: MEAS};
 const next = withOpenings(room, [open('bc', 0, 1)]);
 assert.equal(room.openings, undefined);
 assert.equal(next.openings.length, 1);
 assert.equal('openings' in withOpenings(next, []), false);
 assert.ok(canAddOpening(room));
 assert.ok(!canAddOpening({openings: Array.from({length: MAX_OPENINGS}, () => open('bc', 0, 1))}));
});

test('CSV do checklist: sem aberturas fica igual; com aberturas ganha 3 linhas por abertura', () => {
 const plain = {name: 'A', measurements: MEAS};
 const base = fieldCSV([plain]).split('\r\n').length;
 const csv = fieldCSV([{...plain, openings: [open('cd', 0.5, 1)]}]);
 assert.equal(csv.split('\r\n').length, base + 3);
 assert.match(csv, /Abertura 1 · Parede C → D · largura";1;|Abertura 1 · Parede C → D · largura";"1"/);
 assert.match(csv, /"Registrada"/);
});
