import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseProject } from '../src/project.ts';
import { roomFrame, floorScene } from '../src/floor.js';
import { linkBudget, radiusFor } from '../src/wifi.js';
import { fieldCSV, fieldRows } from '../src/field.js';

const demo = name => parseProject(readFileSync(new URL('../demos/' + name, import.meta.url), 'utf8'));
const near = (a, b, tolerance = 0.01) => Math.abs(a - b) <= tolerance;
const xRange = frame => { const xs = frame.points.map(p => p[0]); return [Math.min(...xs), Math.max(...xs)]; };

// --- Pavimento: ambiente encaixado no corredor ---

test('roomFrame: a porta fica na face do corredor e o ambiente se afasta dela', () => {
 const room = demo('Rede-Demo-Enlace.json').rooms[1];
 const top = roomFrame(room, -1, 0, 0);
 assert.ok(top.door.every(p => near(p[1], 0, 1e-9)), 'porta do lado de cima em y=0');
 assert.ok(top.points.every(p => p[1] <= 1e-9), 'o ambiente de cima fica em y<=0');
 assert.ok(near((top.door[0][0] + top.door[1][0]) / 2, 0, 1e-9), 'o centro da porta fica na posição pedida');
 const bottom = roomFrame(room, 1, 3, 2.4);
 assert.ok(bottom.door.every(p => near(p[1], 2.4, 1e-9)), 'porta do lado de baixo na largura do corredor');
 assert.ok(bottom.points.every(p => p[1] >= 2.4 - 1e-9), 'o ambiente de baixo fica em y>=largura');
 assert.ok(near((bottom.door[0][0] + bottom.door[1][0]) / 2, 3, 1e-9));
});

test('roomFrame: dois quartos no mesmo lado ficam lado a lado, sem sobreposição', () => {
 const room = demo('Rede-Demo-Enlace.json').rooms[1];
 const [first, second] = [0, 5.4].map(at => roomFrame(room, -1, at, 0));
 assert.ok(xRange(first)[1] <= xRange(second)[0] + 1e-9, 'o segundo começa onde o primeiro termina');
 assert.ok(near(first.points[0][1], second.points[0][1], 1e-9), 'as portas estão alinhadas na mesma face');
});

test('roomFrame: recusa ambiente sem contorno ou sem porta', () => {
 assert.equal(roomFrame({ name: 'x', measurements: {} }, -1, 0, 0), null);
});

test('floorScene: desenha o corredor entre os ambientes e fecha as pontas', () => {
 const [a, b] = demo('Rede-Demo-Enlace.json').rooms;
 const frames = [{ ...roomFrame(a, -1, 0, 0), side: -1 }, { ...roomFrame(b, 1, 1.2, 2.4), side: 1 }];
 const scene = floorScene(frames, { width: 2.4, height: 2.7 });
 assert.equal(scene.rooms.length, 2);
 assert.ok(scene.marks.some(m => m.text === 'Corredor · 2,4 m'));
 const caps = scene.barriers.filter(w => w.a[0] === w.b[0] && !w.door);
 assert.ok(caps.length >= 2, 'duas paredes de ponta do corredor');
 const incomplete = floorScene(frames, { width: null, height: 2.7 });
 assert.ok(!incomplete.marks.some(m => m.text.startsWith('Corredor')), 'sem largura não há corredor');
});

// --- Wi-Fi ---

const ap = { frequency: 5.18, eirp: 15, target: -67, loss: 20 };
const settings = { gain: 0, wall: 8, door: 2 };

test('linkBudget: espaço livre a 10 m e perdas por parede e por porta', () => {
 const free = linkBudget([0, 0, 2.7], [10, 0, 2.7], [], ap, settings);
 assert.ok(near(free.distance, 10, 1e-9));
 assert.ok(near(free.rx, -71.74), 'EIRP 15 - FSPL 66,74 - perda adicional 20');
 const wall = { a: [5, -1], b: [5, 1], height: 3 };
 const blocked = linkBudget([0, 0, 2.7], [10, 0, 2.7], [wall], ap, settings);
 assert.equal(blocked.walls, 1);
 assert.ok(near(free.rx - blocked.rx, 8));
 const withDoor = { ...wall, door: [[5, -0.5], [5, 0.5]], top: 2.1 };
 const through = linkBudget([0, 0, 1.2], [10, 0, 1.2], [withDoor], ap, settings);
 assert.deepEqual([through.walls, through.doors], [0, 1]);
 assert.ok(near(through.rx, free.rx - 2), 'a porta custa 2 dB, não 8');
});

test('radiusFor e linkBudget concordam: na borda do alcance a margem é zero', () => {
 const radius = radiusFor(ap);
 assert.ok(radius >= 1);
 assert.ok(near(linkBudget([0, 0, 0], [radius, 0, 0], [], ap, settings).margin, 0));
});

// --- Checklist de campo ---

test('fieldCSV: BOM, vírgula decimal e proteção contra fórmulas', () => {
 const rooms = [{ name: '=HYPERLINK("x")', notes: 'obs', measurements: { ab: { metres: 2.5, method: 'trena' } } }];
 const csv = fieldCSV(rooms);
 assert.ok(csv.startsWith('﻿"Ambiente";"Cota"'));
 assert.ok(csv.includes('"\'=HYPERLINK(""x"")"'), 'nome iniciado por = recebe apóstrofo');
 assert.ok(csv.includes('"2,5"'));
 assert.equal(csv.trim().split('\r\n').length, 1 + 9, 'cabeçalho + 9 cotas');
});

test('fieldRows: pendente, registrada e a revisar', () => {
 const room = { name: 'x', measurements: { ab: { metres: 4, method: 'trena' }, bc: { metres: 3, method: 'trena' }, ac: { metres: 9, method: 'trena' } } };
 assert.equal(fieldRows(room)[0].status, 'Revisar', 'ab incompatível com a diagonal de 9 m');
 assert.equal(fieldRows(room)[3].status, 'Pendente');
 assert.equal(fieldRows({ name: 'y', measurements: { ab: { metres: 4, method: 'trena' } } })[0].status, 'Registrada');
});
