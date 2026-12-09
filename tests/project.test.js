import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { geometry, measurementError, parseProject, previewMeasurement, serializeProject, validCorridor, layoutToCorridor } from '../src/project.ts';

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
