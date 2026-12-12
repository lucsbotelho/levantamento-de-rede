import test from 'node:test';
import assert from 'node:assert/strict';
import {apInventoryCSV, standalonePlanSvg, planName, inventoryName} from '../src/inventory.js';
import {radiusFor} from '../src/wifi.js';

const AP = {name: 'AP-01', frequency: 5.18, eirp: 23, target: -67, loss: 0, x: 0.5, y: 0.25};
const room = (name, extra = {}) => ({name, measurements: {}, ...extra});
const lines = csv => csv.replace('﻿', '').trim().split('\r\n');

test('inventário: cabeçalho, BOM, ponto e vírgula e uma linha por AP', () => {
 const csv = apInventoryCSV({version: 1, rooms: [room('A', {ap: AP}), room('B'), room('C', {ap: {...AP, name: 'AP-02'}})]});
 assert.ok(csv.startsWith('﻿"Ambiente";"AP";'));
 const rows = lines(csv);
 assert.equal(rows.length, 3, 'cabeçalho + 2 APs; ambiente sem AP não entra');
 assert.ok(rows[1].startsWith('"A";"AP-01";"5,18";"23";"0";"-67";'));
 assert.ok(rows[1].includes('"' + String(Math.round(radiusFor(AP, 0) * 10) / 10).replace('.', ',') + '"'));
 assert.ok(rows[1].includes('"50";"25"'));
});

test('inventário: ignora o exemplo e AP inválido; nada de fórmula injetada', () => {
 const csv = apInventoryCSV({version: 1, rooms: [room('=cmd', {ap: {...AP, name: '=1+1'}}), room('Exemplo', {ap: AP}), room('X', {ap: {name: 'ruim'}})]}, {ignoreRoomIndex: 1});
 const rows = lines(csv);
 assert.equal(rows.length, 2);
 assert.ok(rows[1].startsWith('"\'=cmd";"\'=1+1"'));
});

test('inventário traz quantos APs a capacidade pede para o ambiente', () => {
 const project = {version: 1, rooms: [room('Internação', {ap: AP})], capacity: [{name: 'P', count: 100, peak: 50, internet: 2, intranet: 1, room: 0}]};
 assert.ok(lines(apInventoryCSV(project))[1].endsWith('"2"'));
});

const SAMPLE = '<svg viewBox="0 0 640 360" role="img" aria-label="Vista" data-x0="1.5" data-grid="1"><defs></defs>' +
 '<g data-n="0" data-sel="" style="cursor:grab"><title>Quarto</title><polygon points="0,0 1,1"/>' +
 '<text class="fl-mono" data-label="porta" pointer-events="none">1,20 m</text></g></svg>';

test('planta SVG: namespace, tamanho e fonte; sem atributos de interação', () => {
 const out = standalonePlanSvg(SAMPLE);
 assert.ok(out.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg '));
 assert.match(out, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
 assert.match(out, /width="640" height="360"/);
 assert.match(out, /font-family="system-ui/);
 assert.match(out, /<style>\.fl-mono\{/);
 assert.ok(!/data-|cursor:grab|pointer-events/.test(out));
 assert.ok(out.includes('<title>Quarto</title>') && out.includes('1,20 m'), 'conteúdo preservado');
});

test('planta SVG: não duplica namespace e recusa o que não é SVG', () => {
 const once = standalonePlanSvg(SAMPLE);
 assert.equal((standalonePlanSvg(once.replace(/^<\?xml[^>]*>\n/, '')).match(/xmlns=/g) ?? []).length, 1);
 assert.throws(() => standalonePlanSvg('<div>oi</div>'));
});

test('nomes de arquivo com a data local', () => {
 const d = new Date(2026, 11, 5);
 assert.equal(planName(d), 'Rede-pavimento-2026-12-05.svg');
 assert.equal(inventoryName(d), 'Rede-aps-2026-12-05.csv');
});
