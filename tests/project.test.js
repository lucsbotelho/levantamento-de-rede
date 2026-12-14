import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { geometry, measurementError, parseProject, previewMeasurement, parseMeasure, measureInRange, serializeProject, validCorridor, validCorridors, layoutToCorridor, upgradeProject, withoutRoom, valid, reviewEntry, canSave, toleranceOf, DEFAULT_TOLERANCE } from '../src/project.ts';
import { fieldRows } from '../src/field.js';

const demos = new URL('../demos/', import.meta.url);
const measure = metres => ({metres, method: 'trena'});

test('all existing JSON files round-trip without losing fields', () => {
 for (const name of readdirSync(demos).filter(name => name.endsWith('.json'))) {
  const raw = readFileSync(new URL(name,demos),'utf8');
  const original = JSON.parse(raw);
  const project = parseProject(raw);
  assert.deepEqual(parseProject(serializeProject(project)),original,name);
 }
});

test('a corrected field measure persists through export', () => {
 const p = parseProject(readFileSync(new URL('Rede-Demo-Enlace.json',demos),'utf8'));
 const m = p.rooms[0].measurements;
 m.height = measure(2.75);
 assert.equal(measurementError(m,'height'),'');
 const copy=parseProject(serializeProject(p));
 assert.equal(copy.rooms[0].measurements.height.metres,2.75);
 assert.deepEqual(copy.rooms[0].ap,p.rooms[0].ap);
 for(const key of ['distances','layout','capacity'])assert.deepEqual(copy[key],p[key]);
});

test('decimal input and contradictory geometry are handled', () => {
 assert.equal(previewMeasurement('2,45','ab'),2.45);
 assert.equal(previewMeasurement('0','offset'),0);
 assert.equal(previewMeasurement('0','ab'),null);
 const m={ab:measure(2.45),bc:measure(3.45),cd:measure(1.3),da:measure(4.9),ac:measure(2.35)};
 assert.equal(geometry(m),false);
 assert.match(measurementError(m,'ac'),/3,6 m.*5,9 m/);
 assert.equal(geometry({}),null);
 assert.throws(()=>parseProject('{"version":2,"rooms":[]}'),/versão incompatível/);
});

test('o layout antigo vira um corredor com um ambiente de cada lado', () => {
 for (const name of readdirSync(demos).filter(name => name.endsWith('.json'))) {
  const p = parseProject(readFileSync(new URL(name,demos),'utf8'));
  if (!p.layout) continue;
  const corridor = layoutToCorridor(p.layout);
  assert.ok(validCorridor(corridor,p.rooms.length), name);
  assert.equal(corridor.width,p.layout.gap);
  assert.equal(corridor.rooms[0].side,-1);
 }
 const c = layoutToCorridor({first:1,second:2,gap:2.4,shift:1.2,height:2.7});
 assert.deepEqual(c,{width:2.4,height:2.7,rooms:[{room:1,side:-1,at:0},{room:2,side:1,at:1.2}]});
 assert.deepEqual(layoutToCorridor({first:0,second:1,gap:null,shift:null,height:null}).rooms,[{room:0,side:-1,at:0}]);
});

test('o corredor aceita ambientes lado a lado e recusa dados inválidos', () => {
 const room = (index,side,at) => ({room:index,side,at});
 assert.ok(validCorridor({width:2,height:2.7,rooms:[room(0,-1,0),room(1,-1,4),room(2,1,2)]},3));
 assert.ok(validCorridor({width:null,height:null,rooms:[room(0,-1,null)]},1));
 assert.ok(!validCorridor({width:2,height:2.7,rooms:[room(0,-1,0),room(0,1,2)]},2), 'ambiente repetido');
 assert.ok(!validCorridor({width:2,height:2.7,rooms:[room(5,-1,0)]},2), 'índice fora da lista');
 assert.ok(!validCorridor({width:2,height:2.7,rooms:[room(0,0,0)]},1), 'lado inválido');
 assert.ok(!validCorridor({width:-1,height:2.7,rooms:[]},1), 'largura negativa');
 assert.ok(!validCorridor({width:2,height:2.7,rooms:[{room:0,side:1}]},1), 'posição ausente');
});

test('um projeto com corredor passa pela exportação sem perder campos', () => {
 const p = parseProject(readFileSync(new URL('Rede-Demo-Enlace.json',demos),'utf8'));
 p.corridor = {width:2.4,height:2.7,rooms:[{room:0,side:-1,at:0},{room:1,side:-1,at:4.5}]};
 assert.deepEqual(parseProject(serializeProject(p)).corridor,p.corridor);
 p.corridor.rooms.push({room:0,side:1,at:1});
 assert.throws(()=>parseProject(serializeProject(p)),/inválido/);
});

test('upgradeProject leva layout e corredor único para a lista de corredores', () => {
 const old = parseProject(readFileSync(new URL('Rede-Demo-Enlace.json',demos),'utf8'));
 assert.ok(old.layout, 'a demo ainda usa o modelo mais antigo');
 const up = upgradeProject(old);
 assert.equal(up.layout, undefined);
 assert.equal(up.corridor, undefined);
 assert.equal(up.corridors.length, 1);
 assert.equal(up.corridors[0].name, 'Corredor 1');
 assert.equal(up.corridors[0].rooms.length, 2);
 assert.deepEqual(upgradeProject(structuredClone(up)), up, 'idempotente');
 const single = parseProject(readFileSync(new URL('Rede-Demo-Corredor.json',demos),'utf8'));
 assert.equal(upgradeProject(single).corridors[0].rooms.length, 3);
 assert.equal(single.corridor, undefined);
});

test('vários corredores: cada ambiente em no máximo um', () => {
 const room = (index,at) => ({room:index,side:-1,at});
 const a = {name:'Ala norte',width:2.4,height:2.7,rooms:[room(0,0),room(1,5)]};
 const b = {name:'Ala sul',width:null,height:null,rooms:[room(2,0)]};
 assert.ok(validCorridors([a,b],3));
 assert.ok(validCorridors([],3));
 assert.ok(!validCorridors([a,{...b,rooms:[room(1,0)]}],3), 'ambiente 1 já está na ala norte');
 assert.ok(!validCorridors([{...a,name:'x'.repeat(121)}],3), 'nome longo demais');
 assert.ok(!validCorridors({},3));
 const p = parseProject(readFileSync(new URL('Rede-Demo-Corredor.json',demos),'utf8'));
 delete p.corridor;
 p.corridors = [a,b];
 assert.deepEqual(parseProject(serializeProject(p)).corridors,[a,b]);
 p.corridors = [a,{...b,rooms:[room(1,0)]}];
 assert.throws(()=>parseProject(serializeProject(p)),/inválido/);
});

test('withoutRoom remove um ambiente e reindexa ligações e corredores sem alterar o original', () => {
 const p = upgradeProject(parseProject(readFileSync(new URL('Rede-Demo-Corredor.json',demos),'utf8')));
 const before = JSON.stringify(p);
 // ambientes: 0 Quarto 01, 1 Quarto 02, 2 Posto. Ligações: 0↔1 e 2→0. Corredor: 0 (cima, 0), 1 (cima, 5,4), 2 (baixo, 3).
 const noFirst = withoutRoom(p, 0);
 assert.equal(JSON.stringify(p), before, 'o original não muda');
 assert.deepEqual(noFirst.rooms.map(r => r.name), ['Quarto 02 · demo', 'Posto de enfermagem · demo']);
 assert.deepEqual(noFirst.distances, [], 'as duas ligações envolviam o ambiente 0');
 assert.deepEqual(noFirst.corridors[0].rooms, [{room:0,side:-1,at:5.4},{room:1,side:1,at:3}]);
 assert.ok(valid(noFirst));
 const noLast = withoutRoom(p, 2);
 assert.equal(noLast.rooms.length, 2);
 assert.deepEqual(noLast.distances.map(d => [d.from, d.to]), [[0, 1]], 'a ligação 2→0 sai e a 0↔1 fica');
 assert.deepEqual(noLast.corridors[0].rooms.map(e => e.room), [0, 1]);
 assert.ok(valid(noLast));
});

test('parseMeasure lê a medida como o usuário fala e nunca adivinha a unidade', () => {
 const cases = {
  '2,40': 2.4, '2.40': 2.4, '3': 3, ' 2,4 m ': 2.4, '2 metros': 2, '240 cm': 2.4, '240cm': 2.4,
  '35 cm': 0.35, '2m40': 2.4, '2 m 40': 2.4, '2m05': 2.05, '2m40cm': 2.4, '12,5CM': 0.125,
 };
 for (const [raw, metres] of Object.entries(cases)) assert.equal(parseMeasure(raw), metres, raw);
 for (const raw of ['', 'abc', '2m4', '2,4,1', '-2', '2 cm m', '1e3', '2m400'])
  assert.equal(parseMeasure(raw), null, 'recusa ' + JSON.stringify(raw));
});

test('previewMeasurement mantém os limites com as novas formas', () => {
 assert.equal(previewMeasurement('240 cm', 'ab'), 2.4);
 assert.equal(previewMeasurement('0', 'ab'), null, 'zero não é medida');
 assert.equal(previewMeasurement('0', 'offset'), 0, 'deslocamento zero vale');
 assert.equal(previewMeasurement('1001', 'ab'), null, 'acima de 1000 m');
 assert.equal(previewMeasurement('99999 cm', 'ab'), previewMeasurement('999,99', 'ab'));
});

// --- RF-07: tolerância das cotas de encaixe ---

const metresOf = obj => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, { metres: v, method: 'trena' }]));

test('tolerância: porta na parede aceita dentro e no limite, recusa fora', () => {
 const wall = { ab: 3, offset: 1 };
 const door = v => measurementError(metresOf({ ...wall, door: v }), 'door');
 assert.equal(DEFAULT_TOLERANCE, 0.02, 'padrão de 2 cm');
 assert.equal(door(2), '', 'cabe exato');
 assert.equal(door(2.01), '', 'dentro da tolerância (1 cm)');
 assert.equal(door(2.02), '', 'no limite (2 cm)');
 assert.notEqual(door(2.03), '', 'fora da tolerância (3 cm)');
 assert.notEqual(measurementError(metresOf({ ...wall, door: 2.01 }), 'door', 0), '', 'tolerância 0 volta à regra estrita');
 assert.equal(measurementError(metresOf({ ...wall, door: 2.05 }), 'door', 0.05), '', 'tolerância maior vale');
});

test('tolerância: altura da porta no pé-direito', () => {
 const ceiling = { height: 2.7 };
 const top = v => measurementError(metresOf({ ...ceiling, doorHeight: v }), 'doorHeight');
 assert.equal(top(2.72), '', 'no limite');
 assert.notEqual(top(2.73), '', 'fora');
 assert.equal(measurementError(metresOf({ height: 2.7, doorHeight: 2.71 }), 'height'), '', 'vale também ao editar o pé-direito');
});

test('tolerância nunca torna válido um triângulo impossível', () => {
 const triangle = ac => measurementError(metresOf({ ab: 3, bc: 4, ac }), 'ac', 0.1);
 assert.notEqual(triangle(7), '', 'exatamente a soma dos lados: degenerado');
 assert.notEqual(triangle(7.01), '', 'um pouco além da soma, mesmo com 10 cm de tolerância');
 assert.notEqual(triangle(1), '', 'igual à diferença dos lados');
 assert.equal(triangle(5), '', 'triângulo real');
});

test('toleranceOf e validação do projeto', () => {
 const base = upgradeProject(parseProject(readFileSync(new URL('Rede-Demo-Corredor.json', demos), 'utf8')));
 assert.equal(toleranceOf(base), 0.02);
 assert.equal(toleranceOf({ tolerance: 0.05 }), 0.05);
 assert.ok(valid({ ...base, tolerance: 0 }));
 assert.ok(valid({ ...base, tolerance: 0.1 }));
 assert.ok(!valid({ ...base, tolerance: 0.11 }), 'acima de 10 cm');
 assert.ok(!valid({ ...base, tolerance: -0.01 }));
 assert.equal(parseProject(serializeProject({ ...base, tolerance: 0.05 })).tolerance, 0.05, 'sobrevive ao salvar e abrir');
});

test('fieldRows respeita a tolerância do projeto', () => {
 const room = { name: 'x', measurements: metresOf({ ab: 3, offset: 1, door: 2.03 }) };
 assert.equal(fieldRows(room).find(r => r.label.includes('orta') && r.value?.metres === 2.03)?.status, 'Revisar');
 assert.ok(fieldRows(room, 0.05).every(r => r.status !== 'Revisar'), 'com 5 cm de folga nada a revisar');
});

test('fluxo de salvar: reviewEntry e canSave decidem o que o botão e o Enter podem gravar', () => {
 const m = metresOf({ ab: 3, bc: 4 });
 const ok = reviewEntry('5', 'ac', m);
 assert.deepEqual([ok.metres, ok.conflict, ok.problem], [5, '', '']);
 assert.ok(canSave(ok, false) && canSave(ok, true));
 const conflict = reviewEntry('10 cm', 'ac', m);
 assert.equal(conflict.metres, 0.1);
 assert.ok(conflict.conflict, 'diagonal de 10 cm contra paredes de 3 e 4 m');
 assert.ok(!canSave(conflict, false), 'Enter não grava conflito');
 assert.ok(canSave(conflict, true), '"Salvar mesmo assim" grava');
 for (const raw of ['', 'abc', '0']) {
  const bad = reviewEntry(raw, 'ac', m);
  assert.equal(bad.metres, null, raw);
  assert.ok(!canSave(bad, false) && !canSave(bad, true), 'texto que não é medida nunca grava: ' + JSON.stringify(raw));
 }
 assert.equal(reviewEntry('', 'ac', m).problem, '', 'campo em branco não é erro');
 assert.ok(reviewEntry('abc', 'ac', m).problem);
});

test('measureInRange reaproveita parseMeasure e aplica os limites de cada campo', () => {
 // Altura do corredor: 0,01 a 30 m. Largura: 0 a 200 m.
 for (const raw of ['2,8', '2.8', ' 2,80 ', '280cm', '2m80']) assert.equal(measureInRange(raw, 0.01, 30), 2.8, raw);
 assert.equal(measureInRange('2,', 0.01, 30), null, 'estado intermediário da digitação');
 assert.equal(measureInRange('', 0.01, 30), null, 'vazio');
 assert.equal(measureInRange('31', 0.01, 30), null, 'acima do limite da altura');
 assert.equal(measureInRange('31', 0, 200), 31, 'o mesmo valor cabe na largura');
 assert.equal(measureInRange('0', 0.01, 30), null, 'zero não é altura');
 assert.equal(measureInRange('0', 0, 200), 0, 'zero é aceito na largura');
 assert.equal(measureInRange('280', 0.01, 30), null, '"2,80" sem a vírgula (o defeito do campo numérico) não vira 2,8');
});

// --- unidade esquecida: 414 digitado sem "cm" vira 414 m (caso real de campo) ---
import {sizeWarning, explainInvalid, PLAUSIBLE_MAX} from '../src/project.ts';

test('414 sem unidade numa parede: avisa, sugere "414 cm" e ainda deixa salvar mesmo assim', () => {
 const review = reviewEntry('414', 'ab', {});
 assert.equal(review.metres, 414);
 assert.match(review.conflict, /414 m é muito para parede a → b/i);
 assert.match(review.conflict, /Número sem unidade vale metros/);
 assert.match(review.conflict, /escreva 414 cm/);
 assert.equal(canSave(review, false), false);
 assert.equal(canSave(review, true), true);
});

test('414 cm e 4,14 são lidos certo e não geram aviso', () => {
 for (const text of ['414 cm', '4,14', '4m14']) {
  const review = reviewEntry(text, 'ab', {});
  assert.equal(review.metres, 4.14);
  assert.equal(review.conflict, '');
 }
});

test('limites por cota: parede grande demais, porta grande demais, pé-direito', () => {
 assert.equal(sizeWarning('60', 'ab', 60), '');
 assert.notEqual(sizeWarning('61', 'ab', 61), '');
 assert.notEqual(sizeWarning('110', 'door', 110), '');
 assert.notEqual(sizeWarning('300', 'height', 300), '');
 assert.equal(sizeWarning('2,7', 'height', 2.7), '');
 assert.equal(sizeWarning('1', 'doorHeight', 1), '');
 assert.ok(Object.keys(PLAUSIBLE_MAX).length >= 9);
});

test('valor com unidade escrita não repete a dica de "sem unidade"', () => {
 assert.ok(!/sem unidade/.test(sizeWarning('414 m', 'ab', 414)));
});

test('explainInvalid diz o motivo em vez de "versão incompatível"', () => {
 assert.match(explainInvalid('{'), /não é um JSON/);
 assert.match(explainInvalid('{"version":2,"rooms":[]}'), /versão do arquivo é 2/);
 assert.match(explainInvalid('{"version":1,"rooms":[]}'), /não tem ambientes/);
 const cm = {version: 1, rooms: [{name: 'Quarto 204', measurements: {ab: {metres: 414, method: 'trena'}}}], corridors: [{width: 190, height: null, rooms: []}]};
 assert.match(explainInvalid(JSON.stringify(cm)), /centímetros gravados como metros/);
 assert.match(explainInvalid(JSON.stringify(cm)), /Quarto 204/);
});
