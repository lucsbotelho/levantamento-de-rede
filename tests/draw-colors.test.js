// As cores dos desenhos SVG (src/draw-colors.js) são um espelho literal dos tokens do Design System.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DRAW} from '../src/draw-colors.js';

const css = fs.readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const tokens = Object.fromEntries([...css.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));
const valueOf = name => {
 let v = tokens[name];
 while (v && v.startsWith('var(')) v = tokens[v.slice(6, -1)];
 return v;
};

const PAIRS = {wall: 'draw-wall', dim: 'draw-dim', guide: 'draw-guide', grid: 'draw-grid', door: 'draw-door', doorTint: 'ok-tint',
 ap: 'draw-ap', select: 'draw-select', band: 'accent-band', warn: 'warn', warnMark: 'warn-mark', ink3: 'ink-3', canvas: 'bg-canvas', floor: 'bg-panel'};

test('cada cor de desenho é igual ao token do Design System', () => {
 for (const [key, token] of Object.entries(PAIRS)) assert.equal(DRAW[key], valueOf(token), `${key} ≠ --${token}`);
 assert.deepEqual(Object.keys(DRAW).sort(), Object.keys(PAIRS).sort(), 'toda cor de DRAW tem um token');
});
