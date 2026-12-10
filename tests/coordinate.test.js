import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coordinateInRange, measureInRange, previewMeasurement} from '../src/project.ts';

const at = raw => coordinateInRange(raw, -200, 200);

test('coordenada aceita vírgula, ponto, cm e metros', () => {
  assert.equal(at('3,5'), 3.5);
  assert.equal(at('3.5'), 3.5);
  assert.equal(at('350 cm'), 3.5);
  assert.equal(at('2m70'), 2.7);
  assert.equal(at('0'), 0);
});

test('coordenada preserva negativos, com hífen ou sinal de menos', () => {
  assert.equal(at('-1,2'), -1.2);
  assert.equal(at('−1,2'), -1.2);
  assert.equal(at('- 1,2'), -1.2);
  assert.equal(at('-120cm'), -1.2);
  assert.equal(at('+1,2'), 1.2);
});

test('menos zero vira zero, sem -0', () => {
  assert.ok(Object.is(at('-0'), 0));
  assert.ok(Object.is(at('-0,0'), 0));
});

test('estado pendente e entradas inválidas viram null', () => {
  for (const raw of ['', ' ', '-', '−', '+', ',', '--1', '-+1', '1,2,3', 'abc', '-abc', '1e2', '- -1'])
    assert.equal(at(raw), null, JSON.stringify(raw));
});

test('limites de -200 a 200 m são inclusivos', () => {
  assert.equal(at('200'), 200);
  assert.equal(at('-200'), -200);
  assert.equal(at('200,01'), null);
  assert.equal(at('-200,01'), null);
});

test('digitação progressiva chega ao valor sem estados falsos', () => {
  const steps = ['-', '-1', '-1,', '-1,5'];
  assert.deepEqual(steps.map(at), [null, -1, -1, -1.5]);
});

test('dimensões físicas continuam sem aceitar negativos', () => {
  assert.equal(measureInRange('-2,8', 0, 200), null);
  assert.equal(previewMeasurement('-2,8', 'ab'), null);
  assert.equal(previewMeasurement('-0,5', 'offset'), null);
});

import {parseDecimal} from '../src/project.ts';

test('parseDecimal: vírgula, ponto, sinal e separador final; sem unidades', () => {
  assert.equal(parseDecimal('5,18'), 5.18);
  assert.equal(parseDecimal('5.18'), 5.18);
  assert.equal(parseDecimal('-67,5'), -67.5);
  assert.equal(parseDecimal('−3,5'), -3.5);
  assert.equal(parseDecimal('+2'), 2);
  assert.equal(parseDecimal(',5'), 0.5);
  assert.equal(parseDecimal('12,'), 12);
  assert.ok(Object.is(parseDecimal('-0'), 0));
  for (const raw of ['', ' ', '-', '+', ',', '1,2,3', 'abc', '1e2', '3 cm', '2 m', '--1', '1 2'])
    assert.equal(parseDecimal(raw), null, JSON.stringify(raw));
});

test('parseDecimal: limites inclusivos do campo', () => {
  assert.equal(parseDecimal('100', 0, 100), 100);
  assert.equal(parseDecimal('100,01', 0, 100), null);
  assert.equal(parseDecimal('-1', 0, 100), null);
  assert.equal(parseDecimal('-110', -110, -20), -110);
  assert.equal(parseDecimal('-19,9', -110, -20), null);
  assert.equal(parseDecimal('5.18', 2.4, 7.125), 5.18);
});
