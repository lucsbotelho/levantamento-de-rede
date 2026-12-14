import test from 'node:test';
import assert from 'node:assert/strict';
import {floorScenes, planSvg, isoSvg, sceneData, coverageRows, worstSignal, scene3dHtml} from '../src/floor-export.js';
import {buildReport} from '../src/report.js';

const m = metres => ({metres, method: 'trena'});
const FULL = {ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5), offset: m(0.5), door: m(0.9), height: m(2.6), doorHeight: m(2.1)};
const AP = {name: 'EAP615-Wall <b>', frequency: 5.18, eirp: 24, target: -67, loss: 0, x: 0.5, y: 0.5};
const project = (extra = {}) => ({
 version: 1,
 rooms: [{name: 'Quarto 1', measurements: FULL, ap: AP}, {name: 'Quarto 2', measurements: FULL}, {name: 'Sem posição', measurements: FULL}],
 corridors: [{name: 'Corredor A', width: 1.8, height: 2.4, rooms: [{room: 0, side: -1, at: 2}, {room: 1, side: 1, at: 2}, {room: 2, side: 1, at: null}]}],
 ...extra,
});

test('floorScenes monta a cena do corredor e avisa do que ficou de fora', () => {
 const [scene] = floorScenes(project());
 assert.equal(scene.name, 'Corredor A');
 assert.equal(scene.model.rooms.length, 2);
 assert.deepEqual(scene.skipped, ['Sem posição']);
});

test('sem corredor ou com o exemplo ignorado, não há cena', () => {
 assert.deepEqual(floorScenes({version: 1, rooms: [{name: 'A', measurements: FULL}]}), []);
 assert.deepEqual(floorScenes(project(), {ignoreRoomIndex: 0}).map(s => s.model.rooms.length), [1]);
 assert.equal(scene3dHtml({version: 1, rooms: []}), null);
});

test('a planta mostra ambientes, AP, cobertura e legenda; texto do usuário é escapado', () => {
 const svg = planSvg(floorScenes(project())[0]);
 assert.match(svg, /^<svg/);
 assert.ok(svg.includes('Quarto 1') && svg.includes('Corredor · 1,8 m'));
 assert.ok(svg.includes('clipPath') && svg.includes('Muito bom'));
 assert.ok(svg.includes('EAP615-Wall &lt;b&gt;') && !svg.includes('<b>'));
});

test('sinal no pior ponto: sala pequena com AP no centro é "Muito bom"; AP fraco vira faixa pior', () => {
 const [scene] = floorScenes(project());
 const room = scene.model.rooms[0];
 const near = worstSignal(room);
 assert.equal(near.label, 'Muito bom');
 assert.ok(near.far > 1 && near.far < 6);
 const weak = {...room, ap: {...room.ap, config: {...room.ap.config, eirp: -20}}};
 assert.notEqual(worstSignal(weak).label, 'Muito bom');
 assert.equal(worstSignal({...room, ap: null}), null);
 assert.deepEqual(coverageRows(scene).map(r => r[0]), ['Quarto 1']);
});

test('sceneData é JSON puro e a vista isométrica traz o AP', () => {
 const [scene] = floorScenes(project());
 const data = sceneData(scene);
 assert.doesNotThrow(() => JSON.parse(JSON.stringify(data)));
 assert.equal(data.rooms[0].ap.radii.length, 3);
 assert.ok(data.rooms[0].ap.radii[0] > data.rooms[0].ap.radii[1] && data.rooms[0].ap.radii[1] > data.rooms[0].ap.radii[2]);
 assert.ok(isoSvg(scene).includes('<circle'));
});

test('HTML 3D é autônomo: sem rede, dados embutidos, sem fechar o script antes da hora', () => {
 const html = scene3dHtml(project({rooms: [{name: '</script><img src=x>', measurements: FULL, ap: AP}, ...project().rooms.slice(1)]}));
 assert.match(html, /^<!DOCTYPE html>/);
 assert.ok(!/https?:\/\//.test(html.replace('http://www.w3.org/2000/svg', '')));
 assert.ok(!html.includes('</script><img'));
 assert.ok(html.includes('data-preset="iso"') && html.includes('id="stage"'));
 const json = html.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1];
 assert.equal(JSON.parse(json).scenes[0].rooms.length, 2);
});

test('o relatório ganha a planta com Wi-Fi e a vista 3D', () => {
 const html = buildReport(project());
 assert.ok(html.includes('Planta com os pontos Wi-Fi'));
 assert.ok(html.includes('Vista 3D'));
 assert.ok(html.includes('Cobertura de Corredor A'));
});
