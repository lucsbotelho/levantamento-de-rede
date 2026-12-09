import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { geometry, measurementError, parseProject, previewMeasurement, serializeProject } from '../src/project.ts';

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
