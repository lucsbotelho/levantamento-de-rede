import test from 'node:test';
import assert from 'node:assert/strict';
import {createCamera, basis, fit, orbit, panPixels, zoomBy, project, occluded, setPreset, zoomLevel, unproject, pick} from '../src/scene/camera.js';

const bounds = {min: [0, 0, 0], max: [10, 6, 2.7]};
const view = {w: 800, h: 500};
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);

test('base ortonormal em qualquer ângulo', () => {
 for (const az of [-180, -35, 0, 90, 135]) for (const el of [0, 35, 90]) {
  const c = {azimuth: az, elevation: el}, {toward, right, up} = basis(c);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  near(dot(toward, toward), 1); near(dot(right, right), 1); near(dot(up, up), 1);
  near(dot(toward, right), 0); near(dot(toward, up), 0); near(dot(right, up), 0);
  assert.ok(up[2] >= -1e-9, 'o "para cima" da tela nunca aponta para baixo');
 }
});

test('vista superior mantém x para a direita e y para baixo, como a planta', () => {
 const c = fit(createCamera('top'), bounds, view);
 const o = project(c, [5, 3, 0], view), px = project(c, [6, 3, 0], view), py = project(c, [5, 4, 0], view);
 assert.ok(px[0] > o[0] && Math.abs(px[1] - o[1]) < 1e-6);
 assert.ok(py[1] > o[1] && Math.abs(py[0] - o[0]) < 1e-6);
});

test('vista frontal: z para cima na tela; lateral: o eixo do corredor aponta para fora da tela', () => {
 const f = fit(createCamera('front'), bounds, view);
 assert.ok(project(f, [5, 3, 2], view)[1] < project(f, [5, 3, 0], view)[1]);
 const s = fit(createCamera('side'), bounds, view);
 near(project(s, [0, 3, 0], view)[0] - project(s, [10, 3, 0], view)[0] < 1e-6 ? 0 : 1, 0); // x vira profundidade
});

test('enquadramento: a caixa cabe na janela com margem e fica centralizada', () => {
 for (const name of ['iso', 'top', 'front', 'side']) {
  const c = setPreset(createCamera(), name, bounds, view);
  const pts = [0, 1].flatMap(i => [0, 1].flatMap(j => [0, 1].map(k => project(c, [i ? 10 : 0, j ? 6 : 0, k ? 2.7 : 0], view))));
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= view.w && Math.min(...ys) >= 0 && Math.max(...ys) <= view.h, name);
  near((Math.min(...xs) + Math.max(...xs)) / 2, view.w / 2, 1e-6);
  near((Math.min(...ys) + Math.max(...ys)) / 2, view.h / 2, 1e-6);
  const fillW = (Math.max(...xs) - Math.min(...xs)) / view.w, fillH = (Math.max(...ys) - Math.min(...ys)) / view.h;
  assert.ok(Math.max(fillW, fillH) > .89, name + ' aproveita a área');
 }
});

test('órbita: elevação limitada, azimute dá a volta, deixa de ser preset', () => {
 const c = createCamera();
 orbit(c, 400, 200);
 assert.equal(c.elevation, 90); assert.ok(c.azimuth >= -180 && c.azimuth <= 180); assert.equal(c.preset, null);
 orbit(c, 0, -500); assert.equal(c.elevation, 0);
});

test('deslocamento acompanha o dedo; zoom é limitado e preserva o alvo', () => {
 const c = fit(createCamera('top'), bounds, view);
 const before = project(c, [5, 3, 0], view);
 panPixels(c, 40, -20);
 const after = project(c, [5, 3, 0], view);
 near(after[0] - before[0], 40); near(after[1] - before[1], -20); assert.equal(c.auto, false);
 for (let i = 0; i < 100; i++) zoomBy(c, 2);
 near(zoomLevel(c), 24); for (let i = 0; i < 100; i++) zoomBy(c, .5); near(zoomLevel(c), .25);
});

test('oclusão: parede entre o ponto e a câmera esconde; parede mais baixa que o raio não', () => {
 const wall = {a: [0, 0], b: [10, 0], low: 0, high: 2.7};
 const c = {azimuth: 0, elevation: 10, target: [5, 0, 0]}; // câmera baixa, do lado +y
 assert.equal(occluded(c, [5, -3, 1], [wall]), true); // ponto atrás da parede
 assert.equal(occluded({...c, elevation: 35}, [5, -3, 1], [wall]), false); // mais alto, o raio passa por cima (1 + 3·tan35° > 2,7)
 assert.equal(occluded(c, [5, 3, 1], [wall]), false); // ponto na frente
 assert.equal(occluded(c, [5, -0.2, 2.7], [wall]), false); // no topo da parede: o raio sobe e passa por cima
 assert.equal(occluded({...c, elevation: 90}, [5, -3, 1], [wall]), false); // de cima nada atrapalha
});

test('unproject desfaz project no plano do piso (e recusa vista horizontal)', () => {
 const c = fit(createCamera('iso'), bounds, view);
 for (const p of [[1, 1, 0], [9, 5, 0], [5, 3, 0]]) {
  const [x, y] = project(c, p, view), q = unproject(c, [x, y], view, 0);
  near(q[0], p[0], 1e-6); near(q[1], p[1], 1e-6);
 }
 assert.equal(unproject(fit(createCamera('front'), bounds, view), [10, 10], view), null);
});

test('seleção por raio: de cima vale o piso; de lado vale a parede mais próxima', () => {
 const floors = [{room: 0, points: [[0, 0], [4, 0], [4, 4], [0, 4]]}, {room: 1, points: [[5, 0], [9, 0], [9, 4], [5, 4]]}];
 const walls = [{room: 1, a: [5, 0], b: [5, 4], low: 0, high: 2.7}, {room: 0, a: [4, 0], b: [4, 4], low: 0, high: 2.7}];
 const top = fit(createCamera('top'), {min: [0, 0, 0], max: [9, 4, 2.7]}, view);
 const at = p => project(top, p, view).slice(0, 2);
 assert.equal(pick(top, at([2, 2, 0]), view, {floors, walls}).room, 0);
 assert.equal(pick(top, at([7, 2, 0]), view, {floors, walls}).room, 1);
 assert.equal(pick(top, at([4.5, 2, 0]), view, {floors, walls}), null); // vão entre ambientes
 const side = fit(createCamera('side'), {min: [0, 0, 0], max: [9, 4, 2.7]}, view); // câmera em +x: vê primeiro a parede de x = 5 (sala 1)
 const hit = pick(side, project(side, [5, 2, 1.5], view).slice(0, 2), view, {floors, walls: walls});
 assert.equal(hit.room, 1); assert.equal(hit.kind, 'wall');
});
