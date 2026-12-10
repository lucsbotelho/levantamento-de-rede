import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const nav = html.match(/<nav[^>]*app-nav[\s\S]*?<\/nav>/)[0];
const home = html.match(/<div id="home"[\s\S]*?\n<div id="room-toolbar"/)[0];

test('a navegação segue a ordem do trabalho e não tem Checklist', () => {
 assert.deepEqual([...nav.matchAll(/<button id="(show-[\w-]+)"/g)].map(x => x[1]),
  ['show-rooms', 'show-floor', 'show-wifi', 'show-capacity']);
 assert.doesNotMatch(html, /show-field/);
});

test('o checklist vive dentro do Início', () => {
 for (const id of ['tolerance', 'field-summary', 'field-list', 'field-complete', 'field-complete-list', 'field-export']) {
  assert.match(home, new RegExp('id="' + id + '"'), id);
 }
 assert.doesNotMatch(html, /<section id="field"/);
});
