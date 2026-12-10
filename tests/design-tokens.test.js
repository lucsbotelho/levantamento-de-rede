import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dir = new URL('../src/styles/', import.meta.url);
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const read = name => strip(readFileSync(new URL(name, dir), 'utf8'));
const files = Object.fromEntries(['tokens', 'base', 'components', 'layout'].map(n => [n, read(`${n}.css`)]));
const tokens = Object.fromEntries([...files.tokens.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));

const value = name => {
 let v = tokens[`--${name}`];
 assert.ok(v, `token --${name} não declarado`);
 const alias = v.match(/^var\((--[\w-]+)\)$/);
 return alias ? value(alias[1].slice(2)) : v;
};
const lum = hex => {
 assert.match(hex, /^#[0-9a-f]{6}$/i, `não é #rrggbb: ${hex}`);
 const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
 return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(value(a)), lum(value(b))]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// [primeiro plano, fundo, mínimo, uso]
const surfaces = ['bg-canvas', 'bg-panel', 'bg-hover', 'bg-press'];
const pairs = [
 ...surfaces.map(s => ['ink', s, 4.5, 'texto']),
 ...surfaces.map(s => ['ink-2', s, 4.5, 'texto secundário']),
 ...surfaces.map(s => ['ink-3', s, 4.5, 'ajuda, placeholder']),
 ['ink', 'accent-tint', 4.5, 'texto selecionado'], ['ink', 'accent-band', 4.5, 'texto selecionado + hover'], ['ink-2', 'accent-tint', 4.5, 'texto'],
 ['ink', 'line-strong', 4.5, 'botão pressionado'],
 ...['bg-canvas', 'bg-panel', 'bg-hover', 'accent-tint', 'accent-band'].map(s => ['accent', s, 4.5, 'texto de acento']),
 ['on-accent', 'accent', 4.5, 'texto sobre acento'], ['on-accent', 'accent-hover', 4.5, 'texto sobre acento (hover)'], ['on-accent', 'accent-press', 4.5, 'texto sobre acento (ativo)'],
 ['on-accent', 'ok', 4.5, 'texto sobre ok'], ['on-accent', 'warn', 4.5, 'texto sobre aviso'], ['on-accent', 'err', 4.5, 'texto sobre erro'],
 ['on-accent', 'pend', 4.5, 'texto sobre pendência'], ['on-accent', 'info', 4.5, 'texto sobre info'],
 ...['ok', 'warn', 'err', 'pend'].flatMap(k => [[k, 'bg-canvas', 4.5, `texto ${k}`], [k, 'bg-panel', 4.5, `texto ${k} no painel`], [k, `${k}-tint`, 4.5, `texto ${k} sobre tint`], ['ink', `${k}-tint`, 4.5, `texto sobre tint ${k}`]]),
 ['info', 'info-tint', 4.5, 'texto info sobre tint'], ['ink', 'info-tint', 4.5, 'texto sobre tint info'],
 ['err', 'err-tint-hover', 4.5, 'botão destrutivo hover'],
 ['draw-dim', 'bg-canvas', 4.5, 'cota (texto)'], ['draw-guide', 'bg-canvas', 4.5, 'rótulo de guia'],
 // Componentes de interface, bordas de campo, foco e desenho: 3:1
 ['line-ui', 'bg-canvas', 3, 'borda de campo'], ['line-ui', 'bg-panel', 3, 'borda de campo no painel'], ['line-ui', 'accent-tint', 3, 'borda de controle sobre selecionado'],
 ['accent', 'bg-canvas', 3, 'foco'], ['accent', 'bg-panel', 3, 'foco no painel'], ['accent', 'bg-hover', 3, 'foco sobre hover'], ['accent', 'accent-tint', 3, 'foco sobre selecionado'],
 ['err', 'bg-canvas', 3, 'borda de erro'], ['draw-wall', 'bg-canvas', 3, 'parede'], ['draw-door', 'bg-canvas', 3, 'porta'], ['draw-ap', 'bg-canvas', 3, 'ponto de acesso'],
 ['warn-mark', 'bg-canvas', 3, 'traço de aviso'], ['ok', 'bg-press', 3, 'segmento concluído'], ['warn-mark', 'bg-press', 3, 'segmento a revisar'], ['accent', 'bg-press', 3, 'segmento atual / progresso'],
];

test('contraste WCAG dos pares declarados', () => {
 const rows = pairs.map(([fg, bg, min, use]) => ({ fg, bg, min, use, r: ratio(fg, bg) }));
 if (process.env.DS_PRINT) for (const x of rows) console.log(`${x.fg} | ${x.bg} | ${x.r.toFixed(2)} | ${x.min} | ${x.use}`);
 const bad = rows.filter(x => x.r < x.min).map(x => `${x.fg} sobre ${x.bg} (${x.use}): ${x.r.toFixed(2)} < ${x.min}`);
 assert.deepEqual(bad, []);
});

test('escalas: espaçamento em grade de 4 px, raios até 8 px, texto nunca abaixo de 12 px', () => {
 for (const [k, v] of Object.entries(tokens).filter(([k]) => k.startsWith('--sp-'))) assert.equal(parseInt(v) % 4, 0, `${k}: ${v}`);
 for (const [k, v] of Object.entries(tokens).filter(([k]) => /^--r-\d$/.test(k))) assert.ok(parseInt(v) <= 8, `${k}: ${v}`);
 assert.ok(parseInt(tokens['--control-h-touch']) >= 44);
 for (const [k, v] of Object.entries(tokens).filter(([k]) => /^--(fs|draw-fs)/.test(k)).filter(([, v]) => /px$/.test(v))) assert.ok(parseInt(v) >= 12, `${k}: ${v}`);
 assert.ok(parseInt(tokens['--fs-md']) >= 14);
 for (const [n, css] of Object.entries(files)) for (const m of css.matchAll(/font-size\s*:\s*([\d.]+)(px|rem|em)/g)) assert.ok(m[2] === 'em' || (m[2] === 'px' && +m[1] >= 12), `${n}: font-size ${m[0]}`);
});

test('sem sombra, gradiente, fonte ou recurso externo', () => {
 for (const [n, css] of Object.entries(files)) {
  assert.doesNotMatch(css, /box-shadow|text-shadow|drop-shadow|filter\s*:/i, `${n}: sombra`);
  assert.doesNotMatch(css, /gradient/i, `${n}: gradiente`);
  assert.doesNotMatch(css, /@import|@font-face|url\(|https?:|\/\//i, `${n}: recurso externo`);
 }
});

test('nenhum seletor de SVG em base, components e layout', () => {
 const el = /(^|[\s,>+~(])(svg|text|tspan|line|path|circle|rect|ellipse|polygon|polyline|g|use|defs|marker)(?![\w-])/;
 for (const n of ['base', 'components', 'layout']) {
  for (const m of files[n].matchAll(/([^{}]+)\{/g)) {
   const sel = m[1].trim();
   if (sel.startsWith('@')) continue;
   assert.doesNotMatch(sel, el, `${n}: seletor "${sel}"`);
  }
 }
});

test('todo token usado em base, components e layout está declarado em tokens.css', () => {
 const local = /^--(b|a)-/;           // variáveis internas de variante de componente
 const withFallback = ['--value', '--shell-h']; // definidas inline pelo uso, sempre com valor padrão
 for (const n of ['base', 'components', 'layout']) {
  for (const m of files[n].matchAll(/var\((--[\w-]+)(,)?/g)) {
   const [, name, fb] = m;
   if (name in tokens || local.test(name) || (fb && withFallback.includes(name))) continue;
   assert.fail(`${n}: ${name} não está em tokens.css`);
  }
 }
});

test('breakpoints usados são os documentados', () => {
 const allowed = new Set(['899px', '900px', '1280px', '559px']);
 for (const n of ['base', 'components', 'layout']) {
  for (const m of files[n].matchAll(/\((?:min|max)-(?:width|height):\s*([\d.]+px)\)/g)) assert.ok(allowed.has(m[1]), `${n}: ${m[0]}`);
 }
});
