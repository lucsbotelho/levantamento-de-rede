import test from 'node:test';
import assert from 'node:assert/strict';
import {roomFrame, roomPreviewFrame, openingSegments} from '../src/floor.js';
import {buildSceneModel, doorOutlines} from '../src/scene/model.js';
import {croqui} from '../src/room-drawings.js';

const m = metres => ({metres, method: 'trena'});
const MEAS = {ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1)};
const open = (wall, offset, width, height = 2.1) => ({wall, offset: m(offset), width: m(width), height: m(height)});
const room = openings => ({name: 'Sala', measurements: MEAS, ...(openings ? {openings} : {})});
const build = openings => buildSceneModel([{...roomFrame(room(openings), -1, 0, 0), side: -1, entry: 0}], {width: 2, height: 2.6});
const total = (walls, test) => walls.filter(test).reduce((sum, w) => sum + Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), 0);

test('sem aberturas extras a cena é a mesma de antes', () => {
 const plain = build(undefined), empty = build([]);
 assert.deepEqual(empty.walls, plain.walls);
 assert.deepEqual(empty.barriers, plain.barriers);
 assert.equal(doorOutlines(plain).length, 1);
 assert.equal(plain.rooms[0].openings.length, 0);
});

test('uma abertura em outra parede divide a parede em trecho cheio, vão e verga', () => {
 const base = build(undefined), model = build([open('bc', 1, 1)]);
 assert.equal(model.walls.length, base.walls.length + 2, 'parede B–C vira 3 peças: antes, verga e depois');
 const lintel = model.walls.filter(w => w.lintel);
 assert.equal(lintel.length, 2, 'a verga da porta do corredor mais a da nova abertura');
 const extra = lintel.find(w => Math.abs(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) - 1) < 1e-9);
 assert.equal(extra.low, 2.1);
 assert.equal(extra.high, 2.6);
 assert.equal(doorOutlines(model).length, 2);
 assert.equal(model.barriers.filter(b => b.extra).length, 1, 'a barreira guarda a abertura para o Wi-Fi (C4)');
});

test('o comprimento total das paredes cheias desconta a largura da abertura', () => {
 const before = total(build(undefined).walls, w => w.kind === 'wall' && !w.lintel);
 const after = total(build([open('cd', 0.5, 1.2)]).walls, w => w.kind === 'wall' && !w.lintel);
 assert.ok(Math.abs(before - after - 1.2) < 1e-9);
});

test('abertura na parede A–B convive com a porta do corredor', () => {
 const model = build([open('ab', 2, 1)]);
 const ab = model.walls.filter(w => w.lintel);
 assert.equal(ab.length, 2);
 assert.equal(doorOutlines(model).length, 2);
});

test('sobreposição (cota para revisar) não gera trecho negativo', () => {
 const model = build([open('ab', 1, 1)]); // sobrepõe a porta do corredor (0,5 a 1,4)
 for (const w of model.walls) assert.ok(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) >= 0);
 const solid = total(model.walls, w => w.kind === 'wall' && !w.lintel);
 const plain = total(build(undefined).walls, w => w.kind === 'wall' && !w.lintel);
 assert.ok(plain - solid < 0.9 + 1e-9, 'a abertura sobreposta é ignorada, não abre mais parede');
});

test('abertura que passa do fim é cortada no canto; sem parede medida não há desenho', () => {
 const points = [[0, 0], [4, 0], [4, 3], [0, 3]];
 const cut = openingSegments(points, MEAS, [open('bc', 2.5, 1)], 2.6);
 assert.equal(cut.length, 1);
 assert.deepEqual(cut[0].end, [4, 3]);
 assert.deepEqual(openingSegments(points, {...MEAS, bc: undefined}, [open('bc', 1, 1)], 2.6), []);
 assert.equal(openingSegments(points, MEAS, [open('bc', 1, 1, 9)], 2.6)[0].top, 2.6, 'altura limitada ao pé-direito');
});

test('a pré-visualização de ambiente isolado também recebe as aberturas', () => {
 const frame = roomPreviewFrame(MEAS, 'Sala', undefined, [open('da', 0.5, 1)]);
 assert.equal(frame.openings.length, 1);
 assert.equal(roomPreviewFrame(MEAS, 'Sala').openings.length, 0);
});

test('croqui: aberturas extras viram traços; sem elas o desenho é idêntico', () => {
 const plain = croqui(MEAS, null);
 assert.equal(croqui(MEAS, null, null, false, []), plain);
 const withOne = croqui(MEAS, null, null, false, [open('cd', 0.5, 1)]);
 assert.notEqual(withOne, plain);
 assert.equal((withOne.match(/stroke-width="6"/g) ?? []).length, (plain.match(/stroke-width="6"/g) ?? []).length + 1);
});
