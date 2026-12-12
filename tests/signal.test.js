import test from 'node:test';
import assert from 'node:assert/strict';
import {signalLabel, ringLabel, SIGNAL_BANDS} from '../src/signal.js';

test('as faixas seguem o limiar: abaixo dele é "Sem sinal"', () => {
 assert.equal(signalLabel(-0.1), 'Sem sinal');
 assert.equal(signalLabel(-30), 'Sem sinal');
 assert.equal(signalLabel(0), 'Fraco');
 assert.equal(signalLabel(5.99), 'Fraco');
 assert.equal(signalLabel(6), 'Bom');
 assert.equal(signalLabel(11.99), 'Bom');
 assert.equal(signalLabel(12), 'Muito bom');
 assert.equal(signalLabel(40), 'Muito bom');
});

test('margem inválida não vira rótulo', () => {
 for (const bad of [NaN, undefined, null, Infinity, '6']) assert.equal(signalLabel(bad), null);
});

test('os anéis da cobertura (0, +6, +12 dB) têm um rótulo cada, distintos', () => {
 assert.deepEqual([0, 6, 12].map(ringLabel), ['Fraco', 'Bom', 'Muito bom']);
});

test('faixas em ordem decrescente e cobrindo todo o eixo', () => {
 const mins = SIGNAL_BANDS.map(b => b.min);
 assert.deepEqual(mins, [...mins].sort((a, b) => b - a));
 assert.equal(mins.at(-1), -Infinity);
});
