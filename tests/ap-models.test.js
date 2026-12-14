import test from 'node:test';
import assert from 'node:assert/strict';
import { GENERIC_MODELS, CATALOG_MODELS, validModel, parseModels, upsertModel, removeModel, modelOf } from '../src/ap-models.js';
import { validAP } from '../src/project.ts';

const own = {name: 'AP-sala 5 GHz', eirp: 24, frequency: 5.2};

test('as referências genéricas produzem um AP válido', () => {
 for (const m of GENERIC_MODELS) {
  assert.ok(validModel(m), m.name);
  assert.ok(validAP({name: m.name, eirp: m.eirp, frequency: m.frequency, target: -67, loss: 0, x: 0.5, y: 0.5}), m.name);
 }
});

test('limites de EIRP e frequência seguem os de validAP', () => {
 assert.ok(validModel({...own, eirp: 60}) && validModel({...own, eirp: -30}));
 assert.ok(!validModel({...own, eirp: 61}) && !validModel({...own, eirp: -31}));
 assert.ok(validModel({...own, frequency: 2.4}) && validModel({...own, frequency: 7.125}));
 assert.ok(!validModel({...own, frequency: 2.39}) && !validModel({...own, frequency: 7.2}));
 assert.ok(!validModel({...own, name: '  '}) && !validModel({...own, eirp: NaN}) && !validModel(null));
});

test('parseModels descarta lixo, inválidos e nomes repetidos', () => {
 const raw = JSON.stringify([own, {...own, eirp: 30}, {name: 'x', eirp: 'a', frequency: 5}, 7]);
 assert.deepEqual(parseModels(raw), [own]);
 assert.deepEqual(parseModels('não é json'), []);
 assert.deepEqual(parseModels('{"a":1}'), []);
});

test('upsertModel acrescenta, atualiza pelo nome e não muda a lista original', () => {
 const base = [own];
 const added = upsertModel(base, {name: 'Outro', eirp: 20, frequency: 2.437});
 assert.equal(added.length, 2);
 assert.equal(base.length, 1);
 const updated = upsertModel(added, {name: ' ap-sala 5 ghz ', eirp: 26, frequency: 5.2});
 assert.equal(updated.length, 2);
 assert.equal(updated[0].eirp, 26);
});

test('upsertModel recusa inválido e nome de referência genérica', () => {
 assert.deepEqual(upsertModel([], {name: 'x', eirp: 99, frequency: 5}), []);
 assert.deepEqual(upsertModel([], {...GENERIC_MODELS[0]}), []);
});

test('removeModel tira pelo nome', () => {
 assert.deepEqual(removeModel([own], 'AP-SALA 5 GHZ'), []);
});

test('modelOf pré-seleciona pelos dados do equipamento e prefere o mesmo nome', () => {
 assert.equal(modelOf([own], {name: own.name, eirp: 24, frequency: 5.2}).name, own.name);
 assert.equal(modelOf([own], {name: 'AP-07 do corredor', eirp: 24, frequency: 5.2}).name, own.name);
 assert.equal(modelOf([own], {name: 'AP-07', eirp: 23, frequency: 5.18}).name, GENERIC_MODELS[1].name);
 const twin = {name: 'Gêmeo', eirp: 24, frequency: 5.2};
 assert.equal(modelOf([own, twin], {name: 'gêmeo', eirp: 24, frequency: 5.2}).name, 'Gêmeo');
 assert.equal(modelOf([own], {name: own.name, eirp: 25, frequency: 5.2}), null);
 assert.equal(modelOf([own], null), null);
});

test('o catálogo (EAP615-Wall) é válido, tem fonte e vira um AP válido', () => {
 assert.ok(CATALOG_MODELS.some(m => m.name.includes('EAP615-Wall')));
 for (const m of CATALOG_MODELS) {
  assert.ok(validModel(m) && m.source, m.name);
  assert.ok(validAP({name: m.name, eirp: m.eirp, frequency: m.frequency, target: -67, loss: 0, x: 0.5, y: 0.5}), m.name);
  assert.deepEqual(upsertModel([], m), []);
 }
 assert.equal(modelOf([], {name: 'AP-01', eirp: 24, frequency: 5.18}).name, CATALOG_MODELS[1].name);
});
