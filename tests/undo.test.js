import test from 'node:test';
import assert from 'node:assert/strict';
import { createUndo } from '../src/undo.js';

function fakeTimers() {
 let next = 1; const jobs = new Map();
 return {
  setTimer: (fn) => {jobs.set(next, fn); return next++;},
  clearTimer: (id) => jobs.delete(id),
  fire: () => {for (const [id, fn] of [...jobs]) {jobs.delete(id); fn();}},
  count: () => jobs.size,
 };
}

test('take devolve a cópia guardada uma única vez', () => {
 const t = fakeTimers(), undo = createUndo(t);
 undo.offer({n: 1});
 assert.equal(undo.pending, true);
 assert.deepEqual(undo.take(), {n: 1});
 assert.equal(undo.pending, false);
 assert.equal(undo.take(), null);
 assert.equal(t.count(), 0);
});

test('uma nova oferta substitui a anterior e reinicia o prazo', () => {
 const t = fakeTimers(), undo = createUndo(t);
 undo.offer({n: 1}); undo.offer({n: 2});
 assert.equal(t.count(), 1);
 assert.deepEqual(undo.take(), {n: 2});
});

test('expirar descarta a cópia e avisa a interface', () => {
 const t = fakeTimers(), undo = createUndo(t); let expired = 0;
 undo.offer({n: 1}, () => expired++);
 t.fire();
 assert.equal(expired, 1);
 assert.equal(undo.pending, false);
 assert.equal(undo.take(), null);
});

test('clear cancela o prazo sem avisar', () => {
 const t = fakeTimers(), undo = createUndo(t); let expired = 0;
 undo.offer({n: 1}, () => expired++);
 undo.clear();
 t.fire();
 assert.equal(expired, 0);
 assert.equal(undo.pending, false);
});
