import test from 'node:test';
import assert from 'node:assert/strict';
import {orient, planShape, fitPlan, scalePlan, cotaRows, cotaSummary, wallInfos, planSvg, legendItems, describePlan, applyDraft, formatMetres} from '../src/prancheta.js';

const m = metres => ({metres, method: 'trena'});
const dist = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
const RECT = {ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(5)};

test('orient: A na origem, B sobre +x, C e D abaixo, comprimentos preservados', () => {
 const original = planShape({...RECT}).points;
 const raw = [[0, 0], [1.6, 2.4], [5, 0], [1.6, -1.8]];
 const out = orient(raw);
 assert.ok(Math.abs(out[0][0]) < 1e-9 && Math.abs(out[0][1]) < 1e-9);
 assert.ok(Math.abs(out[1][1]) < 1e-9 && out[1][0] > 0);
 assert.ok(out[2][1] + out[3][1] >= 0);
 for (let i = 0; i < 4; i++) assert.ok(Math.abs(dist(raw[i], raw[(i + 1) % 4]) - dist(out[i], out[(i + 1) % 4])) < 1e-9);
 assert.equal(original.length, 4);
});

test('planShape: com diagonal, contorno calculado; sem ela, retângulo provisório; incompatível é sinalizado', () => {
 const calc = planShape(RECT);
 assert.equal(calc.kind, 'calculated');
 assert.ok(Math.abs(dist(calc.points[0], calc.points[1]) - 4) < 1e-9);
 assert.ok(Math.abs(dist(calc.points[0], calc.points[2]) - 5) < 1e-9);
 const prov = planShape({ab: m(5), bc: m(4)});
 assert.equal(prov.kind, 'provisional');
 assert.deepEqual(prov.points, [[0, 0], [5, 0], [5, 4], [0, 4]]);
 assert.equal(planShape({...RECT, ac: m(9)}).kind, 'incompatible');
 assert.equal(planShape({}).kind, 'provisional');
});

test('fitPlan: o desenho cabe na área e a escala é única nos dois eixos', () => {
 const pts = [[0, 0], [5, 0], [5, 4], [0, 4]];
 const margin = {l: 100, r: 100, t: 50, b: 80};
 const fit = fitPlan(pts, 800, 600, margin);
 const [x0, y0] = fit.toPx([0, 0]), [x1, y1] = fit.toPx([5, 4]);
 assert.ok(x0 >= margin.l - 1e-9 && x1 <= 800 - margin.r + 1e-9 && y0 >= margin.t - 1e-9 && y1 <= 600 - margin.b + 1e-9);
 assert.ok(Math.abs((x1 - x0) / 5 - fit.k) < 1e-9 && Math.abs((y1 - y0) / 4 - fit.k) < 1e-9);
 assert.ok(fitPlan(pts, 8000, 6000, margin).k <= 140);
});

test('scalePlan: grade de 1 m e barra de 1 ou 2 m para ambientes comuns', () => {
 assert.deepEqual(scalePlan(2.5), {grid: 1, bar: 1});
 assert.deepEqual(scalePlan(5), {grid: 1, bar: 2});
 assert.deepEqual(scalePlan(12), {grid: 1, bar: 2});
 assert.equal(scalePlan(20).grid, 2);
 assert.equal(scalePlan(50).grid, 5);
});

test('cotaRows: estados e valores; a etapa atual vence os demais', () => {
 const room = {name: 'S', measurements: {ab: m(4), bc: m(3), cd: m(4), da: m(3), ac: m(9)}};
 const rows = cotaRows(room, 0.02, 5);
 assert.equal(rows.length, 9);
 assert.deepEqual(rows.slice(0, 5).map(r => r.state), ['rev', 'rev', 'rev', 'rev', 'rev']);
 assert.equal(rows[0].text, 'Salva · revisar');
 assert.equal(rows[0].value, '4,00 m');
 assert.equal(rows[5].state, 'cur');
 assert.equal(rows[5].value, '—');
 assert.equal(rows[6].state, 'pen');
 const ok = cotaRows({name: 'S', measurements: RECT}, 0.02, 0);
 assert.equal(ok[0].state, 'cur');
 assert.deepEqual(ok.slice(1, 5).map(r => r.state), ['ok', 'ok', 'ok', 'ok']);
 assert.deepEqual(cotaSummary(ok), {saved: 5, review: 0, total: 8});
 assert.equal(ok[5].state, 'opt');
 assert.equal(ok[5].text, 'Opcional');
});

test('wallInfos e legenda: só o que existe; parede sem medida não ganha valor', () => {
 const walls = wallInfos({ab: m(5), bc: m(4)}, 'cd', 0.02);
 assert.deepEqual(walls.map(w => w.state), ['ok', 'ok', 'cur', 'pen']);
 assert.equal(walls[3].valueText, '— m');
 assert.equal(walls[2].sub, 'em edição');
 assert.deepEqual(legendItems(walls, {diagonal: false, door: false}).map(i => i.id), ['ok', 'cur', 'pen']);
 assert.ok(legendItems(walls, {diagonal: true, door: true}).some(i => i.id === 'door'));
 assert.match(describePlan('Sala', walls, 'provisional'), /parede D–A sem medida/);
});

test('applyDraft não altera as cotas salvas', () => {
 const saved = {ab: m(4)};
 assert.deepEqual(applyDraft(saved, 'bc', 3).bc, {metres: 3});
 assert.deepEqual(saved, {ab: m(4)});
 assert.equal(applyDraft(saved, 'bc', null), saved);
 assert.equal(formatMetres(5), '5,00 m');
});

function parse(svg) {
 const num = re => Number(svg.match(re)[1]);
 return {cell: num(/<pattern id="wk-grid"[^>]* width="([\d.]+)"/), bar: num(/id="wk-bar"[^>]* width="([\d.]+)"/),
  sizes: [...svg.matchAll(/<text[^>]* font-size="(\d+)"/g)].map(x => Number(x[1]))};
}

test('planSvg: a barra de escala corresponde à grade em qualquer tamanho e o texto tem 12 px ou mais', () => {
 for (const [width, height] of [[860, 784], [600, 584], [375, 378], [375, 150], [1020, 884]]) {
  const {svg, k, grid, bar} = planSvg({measurements: RECT, tolerance: 0.02, active: 'door', width, height, name: 'Sala'});
  const p = parse(svg);
  assert.ok(Math.abs(p.cell - grid * k) < .01, 'grade ' + width);
  assert.ok(Math.abs(p.bar - bar * k) < .01, 'barra ' + width);
  assert.ok(Math.abs(p.bar / p.cell - bar / grid) < .01);
  assert.ok(!/Grade de/.test(svg), 'a grade é dita só no cabeçalho da prancheta');
  assert.ok(p.sizes.length > 0 && Math.min(...p.sizes) >= 12, 'texto ' + width + ': ' + p.sizes);
  assert.ok(!/NaN|undefined/.test(svg));
 }
});

test('planSvg: cotas só onde há medida; provisório avisa o esquadro; escapa o nome', () => {
 const r = planSvg({measurements: {ab: m(5), bc: m(4), cd: m(5)}, tolerance: 0.02, active: 'da', width: 860, height: 784, name: '<b>Sala</b>'});
 assert.match(r.svg, /5,00 m/);
 assert.match(r.svg, /— m/);
 assert.match(r.svg, /em edição/);
 assert.match(r.svg, /esquadro presumido/);
 assert.ok(!r.svg.includes('<b>Sala</b>'));
 assert.ok(!r.svg.includes('stroke-dasharray="5 5"'), 'sem diagonal medida, sem diagonal desenhada');
 assert.equal(r.kind, 'provisional');
 const withDraft = planSvg({measurements: {ab: m(5), bc: m(4)}, tolerance: 0.02, active: 'cd', draft: 5, width: 860, height: 784});
 assert.match(withDraft.svg, /5,00 m · em edição/);
});
