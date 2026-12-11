import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, FIELD_HELP, profileById } from '../src/capacity-profiles.js';
import { validCapacity } from '../src/project.ts';

test('os cinco perfis pedidos existem, com ids únicos', () => {
 assert.deepEqual(PROFILES.map(p => p.label), ['Paciente', 'Enfermagem', 'Médico', 'Administrativo', 'Visitante']);
 assert.equal(new Set(PROFILES.map(p => p.id)).size, PROFILES.length);
});

test('cada perfil, com uma quantidade, vira um grupo válido para o projeto', () => {
 for (const p of PROFILES) {
  const group = {name: p.label, count: 10, peak: p.peak, internet: p.internet, intranet: p.intranet};
  assert.ok(validCapacity(group), p.label);
  assert.ok(p.note.length > 10, 'cada perfil diz para que serve');
 }
});

test('há uma frase para cada campo numérico do grupo', () => {
 assert.deepEqual(Object.keys(FIELD_HELP).sort(), ['count', 'internet', 'intranet', 'peak']);
 for (const text of Object.values(FIELD_HELP)) assert.ok(text.endsWith('.') && text.length > 20);
});

test('profileById acha pelo id e devolve null para desconhecido', () => {
 assert.equal(profileById('medico').label, 'Médico');
 assert.equal(profileById('x'), null);
});
