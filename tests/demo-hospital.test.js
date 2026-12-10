import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {valid, upgradeProject, geometry} from '../src/project.ts';
import {roomFrame} from '../src/floor.js';

// Demo fictícia de referência visual (docs/demos): compatível com o formato atual, geometria válida e sem sobreposições.
const project = upgradeProject(JSON.parse(fs.readFileSync(new URL('../docs/demos/Rede-Demo-Hospital-Completo.json', import.meta.url), 'utf8')));

test('a demo hospitalar é um projeto válido, version 1, com tudo preenchido', () => {
 assert.equal(project.version, 1);
 assert.ok(valid(project));
 assert.equal(project.rooms.length, 10);
 assert.equal(project.corridors.length, 2);
 assert.ok(project.rooms.filter(r => r.ap).length >= 4);
 assert.ok(project.capacity.length >= 5);
 for (const room of project.rooms) assert.ok(geometry(room.measurements), room.name);
});

test('ambientes posicionados renderizam e não se sobrepõem em cada corredor', () => {
 for (const c of project.corridors) {
  const boxes = c.rooms.map(e => {
   const f = roomFrame(project.rooms[e.room], e.side, e.at, e.side * c.width / 2);
   assert.ok(f, project.rooms[e.room].name);
   const xs = f.points.map(p => p[0]), ys = f.points.map(p => p[1]);
   return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  });
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b =>
   assert.ok(!(a[0] < b[1] - 1e-6 && b[0] < a[1] - 1e-6 && a[2] < b[3] - 1e-6 && b[2] < a[3] - 1e-6), 'sobreposição em ' + c.name)));
 }
});
