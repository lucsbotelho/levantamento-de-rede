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
 ap: 'draw-ap', select: 'draw-select', band: 'accent-band', warn: 'warn', warnMark: 'warn-mark', ink3: 'ink-3', canvas: 'bg-canvas', floor: 'bg-panel',
 heat0: 'heat-0', heat6: 'heat-6', heat12: 'heat-12'};

test('cada cor de desenho é igual ao token do Design System', () => {
 for (const [key, token] of Object.entries(PAIRS)) assert.equal(DRAW[key], valueOf(token), `${key} ≠ --${token}`);
 assert.deepEqual(Object.keys(DRAW).sort(), Object.keys(PAIRS).sort(), 'toda cor de DRAW tem um token');
});

// A camada de calor (src/wifi.js, heatLayer) escreve os literais dentro do SVG: eles precisam ser os mesmos dos tokens.
test('os anéis de cobertura de wifi.js usam as cores heat-0, heat-6 e heat-12', () => {
 const src = fs.readFileSync(new URL('../src/wifi.js', import.meta.url), 'utf8');
 const rings = [...src.matchAll(/ring\((\d+),'(#[0-9a-f]{6})'\)/g)].map(m => [Number(m[1]), m[2]]);
 assert.deepEqual(rings, [[0, DRAW.heat0], [6, DRAW.heat6], [12, DRAW.heat12]]);
});
