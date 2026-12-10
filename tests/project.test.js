import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { geometry, measurementError, parseProject, previewMeasurement, parseMeasure, serializeProject, validCorridor, validCorridors, layoutToCorridor, upgradeProject, withoutRoom, valid } from '../src/project.ts';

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
